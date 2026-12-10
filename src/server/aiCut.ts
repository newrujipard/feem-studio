import { randomUUID } from 'node:crypto';
import type { Clip, Project } from '../shared/types';
import { autocut } from '../shared/autocut';
import { applyScript, parseScript } from '../shared/script';
import { applyMatch, catalogue, DESCRIBE_PROMPT, DESCRIBE_SCHEMA, MATCH_SCHEMA, matchPrompt, normalizeVision } from '../shared/vision';
import { analyzeClip } from './analysis';
import { Gemini, GeminiError } from './gemini';
import { loadProject, saveProject } from './projects';
import type { Settings } from './settings';
import { DEFAULT_GEMINI_MODEL } from './gemini';
import { readFile } from 'node:fs/promises';

export interface AiJob {
  id: string; projectId: string;
  stage: 'measure' | 'look' | 'match' | 'done'; done: number; total: number;
  /** set when the AI could not be used and the colour-based draft was made instead */
  warning?: string; error?: string; project?: Project; finished?: boolean;
}
const jobs = new Map<string, AiJob>();
const running = new Map<string, AiJob>();
export const getAiJob = (id: string) => jobs.get(id);

/** Empties every part and lays the structure out from the script again ("ตัดใหม่ทั้งหมด"). */
export function startOver(p: Project): Project {
  const base = { ...p, sections: p.sections.map(s => ({ ...s, placements: [] })) };
  return p.script?.text ? applyScript(base, parseScript(p.script.text), p.script.text) : base;
}

/** Clips imported before analysis existed get measured now (and remembered). */
export async function ensureCandidates(projectId: string): Promise<Project> {
  const p = await loadProject(projectId);
  if (!p.clips.some(c => !c.candidates)) return p;
  const measured = new Map<string, Clip>();
  for (const c of p.clips) if (!c.candidates) measured.set(c.id, { ...c, candidates: await analyzeClip(c) });
  const fresh = await loadProject(projectId);
  await saveProject({ ...fresh, clips: fresh.clips.map(c => measured.get(c.id) ?? c) });
  return loadProject(projectId);
}

async function remember(projectId: string, clipId: string, vision: Clip['vision']) {
  const p = await loadProject(projectId);
  await saveProject({ ...p, clips: p.clips.map(c => (c.id === clipId ? { ...c, vision } : c)) });
}

/** Gemini looks at one clip and says what each shot is. */
async function look(g: Gemini, c: Clip): Promise<Clip['vision']> {
  const hint = `\n\nคลิปนี้ยาว ${c.durationSec.toFixed(1)} วินาที`;
  if (c.kind === 'still') {
    const data = await readFile(c.thumbPath || c.normalizedPath);
    const raw = await g.json([{ inline: { mimeType: 'image/jpeg', data } }, { text: `${DESCRIBE_PROMPT}\n\nนี่คือรูปนิ่ง ให้ตอบ 1 ช็อต inSec 0 outSec ${c.durationSec}` }], DESCRIBE_SCHEMA);
    return normalizeVision(raw, c.durationSec, g.model);
  }
  const f = await g.upload(c.proxyPath, 'video/mp4');
  try { return normalizeVision(await g.json([{ file: f }, { text: DESCRIBE_PROMPT + hint }], DESCRIBE_SCHEMA), c.durationSec, g.model); }
  finally { await g.remove(f); }
}

/**
 * The AI draft: Gemini watches each clip once (remembered on the clip), then picks shots for every script part
 * like an editor would. Parts it leaves empty — or the whole draft if the AI can't be used — get the colour-based
 * draft. One run per project at a time.
 */
export function startAiCut(projectId: string, replace: boolean, settings: Settings): AiJob {
  const existing = running.get(projectId);
  if (existing) return existing;
  const job: AiJob = { id: randomUUID(), projectId, stage: 'measure', done: 0, total: 0 };
  jobs.set(job.id, job); running.set(projectId, job);
  const model = settings.geminiModel ?? DEFAULT_GEMINI_MODEL;
  const g = new Gemini(settings.geminiKey!, model, undefined, Number(process.env.FEEM_GEMINI_POLL_MS) || 2000);

  (async () => {
    let p = await ensureCandidates(projectId);
    const todo = p.clips.filter(c => c.vision?.model !== model);
    job.stage = 'look'; job.total = todo.length;
    try {
      let failedInARow = 0;
      for (const c of todo) {
        try { await remember(projectId, c.id, await look(g, c)); failedInARow = 0; }
        catch (e) {
          console.error(`[ai] clip ${c.sourceName}:`, e);
          // wrong key / no quota / no connection twice in a row: stop instead of failing every clip slowly
          if (e instanceof GeminiError && (/API key|โควตา/.test(e.message) || ++failedInARow >= 2)) throw e;
        }
        job.done++;
      }
      p = await loadProject(projectId);
      let draft = replace ? startOver(p) : p;
      const cat = catalogue(draft);
      if (cat.length) {
        job.stage = 'match';
        draft = applyMatch(draft, await g.json([{ text: matchPrompt(draft, cat) }], MATCH_SCHEMA), cat);
      } else job.warning = 'AI ยังดูคลิปไม่ได้เลย — ใช้การตัดแบบดูสีไปก่อน';
      await saveProject(autocut(draft, draft.clips.flatMap(c => c.candidates ?? [])));
    } catch (e: any) {
      job.warning = `${e instanceof GeminiError ? e.message : `AI ใช้ไม่ได้ (${e?.message ?? e})`} — ใช้การตัดแบบดูสีไปก่อน`;
      p = await loadProject(projectId);
      const draft = replace ? startOver(p) : p;
      await saveProject(autocut(draft, draft.clips.flatMap(c => c.candidates ?? [])));
    }
    job.project = await loadProject(projectId);
  })()
    .catch(e => { job.error = String(e?.message ?? e); })
    .finally(() => { job.stage = 'done'; job.finished = true; running.delete(projectId); });
  return job;
}

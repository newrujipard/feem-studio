import express, { type Request, type Response, type NextFunction } from 'express';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join, normalize, sep } from 'node:path';
import { platform } from 'node:os';
import type { Project, ReviewType } from '../shared/types';
import { REVIEW_TYPES, defFor } from '../shared/templates';
import { buildTimeline, FPS, MIN_SHOT_SEC } from '../shared/timeline';
import { createProject, deleteProject, duplicateProject, listProjects, loadProject, renameProject, saveProject } from './projects';
import { getImportJob, runningImport, startImport } from './importJobs';
import { scriptFileToText } from './scriptFile';
import { addManualSegment, filmstrip, frameAt } from './shots';
import { ensureCandidates, getAiJob, startAiCut, startOver } from './aiCut';
import { loadSettings, publicSettings, saveSettings } from './settings';
import { DEFAULT_GEMINI_MODEL, Gemini, GeminiError, GEMINI_MODELS } from './gemini';
import { addFont, FontError, listFonts, removeFont } from './fonts';
import { autocut } from '../shared/autocut';
import { relative } from 'node:path';
import { applyScript, parseScript } from '../shared/script';
import { exportsDir, studioRoot } from './paths';
import { getJob, startRender } from './render';

const exec = promisify(execFile);
const ROOT = join(import.meta.dirname, '..', '..');

const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) => (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

async function load(id: string, res: Response): Promise<Project | null> {
  try { return await loadProject(id); } catch { res.status(404).json({ error: 'ไม่พบโปรเจกต์' }); return null; }
}

function validate(p: Project, existing: Project): string | null {
  if (p.id !== existing.id || p.reviewType !== existing.reviewType) return 'id/reviewType cannot change';
  if (typeof p.name !== 'string' || !Array.isArray(p.sections) || !Array.isArray(p.clips)) return 'malformed project';
  for (const s of p.sections) {
    if (!defFor(p.reviewType, s.sectionId)) return `unknown section ${s.sectionId}`;
    if (!Array.isArray(s.placements)) return 'malformed section';
    // compare in whole frames so 0.7 − 0.4 (= 0.29999…) counts as the 0.3 s minimum
    for (const pl of s.placements) if (pl.outSec != null && Math.round((pl.outSec - pl.inSec) * FPS) < Math.round(MIN_SHOT_SEC * FPS)) return 'shot shorter than 0.3s';
  }
  return null;
}

/** Media URLs for the in-app preview use the small proxy files. */
const previewSrc = (projectId: string) => (c: Project['clips'][number]) =>
  `/media/${projectId}/${c.id}/${c.kind === 'video' ? 'proxy.mp4' : 'normalized.jpg'}`;

export function createApp() {
  const app = express();
  app.use((req, res, next) => {
    const host = (req.headers.host || '').replace(/:\d+$/, '');
    if (!['127.0.0.1', 'localhost'].includes(host)) return res.status(403).end();
    next();
  });
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/projects', wrap(async (_req, res) => { res.json(await listProjects()); }));
  app.post('/api/projects', wrap(async (req, res) => {
    const { name, reviewType } = req.body ?? {};
    if (!REVIEW_TYPES.includes(reviewType) || typeof name !== 'string' || !name.trim()) return res.status(400).json({ error: 'name/reviewType' });
    res.status(201).json(await createProject(name.trim(), reviewType));
  }));
  app.post('/api/projects/:id/rename', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    const name = String(req.body?.name ?? '').trim();
    if (!name) return res.status(400).json({ error: 'ชื่องานว่าง' });
    res.json(await renameProject(p.id, name));
  }));
  app.post('/api/projects/:id/duplicate', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (p) res.status(201).json(await duplicateProject(p.id));
  }));
  app.delete('/api/projects/:id', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    if (runningImport(p.id)) return res.status(409).json({ error: 'กำลังนำเข้าฟุตเทจอยู่ รอให้เสร็จก่อนลบ' });
    await deleteProject(p.id);
    res.json({ ok: true });
  }));
  app.get('/api/projects/:id', wrap(async (req, res) => { const p = await load(req.params.id, res); if (p) res.json(p); }));
  app.put('/api/projects/:id', wrap(async (req, res) => {
    const existing = await load(req.params.id, res);
    if (!existing) return;
    const err = validate(req.body, existing);
    if (err) return res.status(400).json({ error: err });
    // clips are owned by the server (imports append them); a client save never adds or drops clips
    const latest = await loadProject(existing.id);
    await saveProject({ ...req.body, clips: latest.clips });
    res.json(await loadProject(existing.id));
  }));
  app.post('/api/projects/:id/import', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    const folder = req.body?.folder;
    if (typeof folder !== 'string' || !existsSync(folder)) return res.status(400).json({ error: 'ไม่พบโฟลเดอร์' });
    const job = await startImport(p.id, folder);
    res.status(202).json({ jobId: job.id });
  }));
  app.post('/api/projects/:id/script', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    let text: string;
    try {
      text = typeof req.body?.base64 === 'string'
        ? await scriptFileToText(String(req.body.name ?? ''), Buffer.from(req.body.base64, 'base64'))
        : String(req.body?.text ?? '');
    } catch (e: any) { return res.status(400).json({ error: String(e?.message ?? e) }); }
    if (!text.trim()) return res.status(400).json({ error: 'สคริปต์ว่าง' });
    const next = applyScript(p, parseScript(text), text);
    await saveProject(next);
    res.json(await loadProject(p.id));
  }));
  app.get('/api/projects/:id/clips/:clipId/strip', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    const clip = p.clips.find(c => c.id === req.params.clipId);
    if (!clip || clip.kind !== 'video') return res.status(404).json({ error: 'ไม่พบคลิป' });
    const s = await filmstrip(p.id, clip);
    const rel = relative(join(studioRoot(), 'Media'), s.path).split('\\').join('/');
    res.json({ url: `/media/${rel}`, cols: s.cols, count: s.count, tileW: s.tileW, tileH: s.tileH });
  }));
  app.post('/api/projects/:id/clips/:clipId/segments', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    const clip = p.clips.find(c => c.id === req.params.clipId);
    if (!clip || clip.kind !== 'video') return res.status(404).json({ error: 'ไม่พบคลิป' });
    const inSec = Number(req.body?.inSec), outSec = Number(req.body?.outSec);
    if (!(inSec >= 0 && outSec <= clip.durationSec + 0.05 && Math.round((outSec - inSec) * FPS) >= Math.round(MIN_SHOT_SEC * FPS)))
      return res.status(400).json({ error: 'ช่วงช็อตไม่ถูกต้อง (อย่างน้อย 0.3 วิ)' });
    const segments = await addManualSegment(clip, inSec, outSec);
    const fresh = await loadProject(p.id);
    await saveProject({ ...fresh, clips: fresh.clips.map(c => (c.id === clip.id ? { ...c, segments } : c)) });
    res.json(await loadProject(p.id));
  }));
  app.get('/api/projects/:id/clips/:clipId/frame', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    const clip = p.clips.find(c => c.id === req.params.clipId);
    const t = Number(req.query.t);
    if (!clip) return res.status(404).end();
    if (!Number.isFinite(t)) return res.status(400).end();
    res.setHeader('Cache-Control', 'max-age=86400');
    res.sendFile(await frameAt(clip, t));
  }));
  app.post('/api/projects/:id/autocut', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (!p) return;
    const settings = await loadSettings();
    if (settings.geminiKey) return res.status(202).json({ jobId: startAiCut(p.id, !!req.body?.replace, settings).id, ai: true });
    const measured = await ensureCandidates(p.id);
    const base = req.body?.replace ? startOver(measured) : measured;
    await saveProject(autocut(base, measured.clips.flatMap(c => c.candidates ?? [])));
    res.json(await loadProject(p.id));
  }));
  app.get('/api/autocut/:jobId', (req, res) => {
    const job = getAiJob(req.params.jobId);
    if (!job) return res.status(404).json({ error: 'ไม่พบงาน' });
    const { finished, ...rest } = job;
    res.json({ ...rest, done: !!finished, progress: job.done });
  });
  app.get('/api/version', wrap(async (_req, res) => {
    try {
      const { stdout } = await exec('git', ['-C', ROOT, 'log', '-1', '--format=%h|%cI|%s']);
      const [commit, date, ...msg] = stdout.trim().split('|');
      res.json({ commit, date, message: msg.join('|') });
    } catch { res.json({ commit: 'zip', date: '', message: 'ติดตั้งจากไฟล์ zip (ไม่อัปเดตอัตโนมัติ)' }); }
  }));
  app.get('/api/fonts', wrap(async (_req, res) => { res.json(await listFonts()); }));
  app.post('/api/fonts', wrap(async (req, res) => {
    try { res.status(201).json(await addFont(String(req.body?.name ?? ''), Buffer.from(String(req.body?.base64 ?? ''), 'base64'))); }
    catch (e) { if (e instanceof FontError) return res.status(400).json({ error: e.message }); throw e; }
  }));
  app.delete('/api/fonts/:file', wrap(async (req, res) => {
    try { await removeFont(req.params.file); res.json({ ok: true }); }
    catch (e: any) { if (e instanceof FontError) return res.status(400).json({ error: e.message }); if (e?.code === 'ENOENT') return res.status(404).end(); throw e; }
  }));
  app.post('/api/settings/test', wrap(async (_req, res) => {
    const s = await loadSettings();
    if (!s.geminiKey) return res.status(400).json({ error: 'ยังไม่ได้ใส่ key' });
    try { res.json(await new Gemini(s.geminiKey, s.geminiModel ?? DEFAULT_GEMINI_MODEL).check()); }
    catch (e: any) { res.status(400).json({ error: e instanceof GeminiError ? e.message : String(e?.message ?? e) }); }
  }));
  app.get('/api/settings', wrap(async (_req, res) => { res.json(publicSettings(await loadSettings())); }));
  app.put('/api/settings', wrap(async (req, res) => {
    const s = await loadSettings();
    const { geminiKey, geminiModel } = req.body ?? {};
    if (geminiModel !== undefined && !GEMINI_MODELS.includes(geminiModel)) return res.status(400).json({ error: 'ไม่รู้จักรุ่นนี้' });
    if (typeof geminiKey === 'string') { const k = geminiKey.trim(); if (k) s.geminiKey = k; else delete s.geminiKey; }
    if (geminiModel) s.geminiModel = geminiModel;
    await saveSettings(s);
    res.json(publicSettings(s));
  }));
  app.get('/api/projects/:id/import', (req, res) => {
    const job = runningImport(req.params.id);
    res.json(job ? { jobId: job.id } : {});
  });
  app.get('/api/import/:jobId', (req, res) => {
    const job = getImportJob(req.params.jobId);
    if (!job) return res.status(404).end();
    res.json(job);
  });
  app.get('/api/projects/:id/timeline', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (p) res.json(buildTimeline(p, previewSrc(p.id)));
  }));
  app.post('/api/projects/:id/render', wrap(async (req, res) => {
    const p = await load(req.params.id, res);
    if (p) res.status(202).json({ jobId: startRender(p.id) });
  }));
  app.get('/api/render/:jobId', (req, res) => {
    const job = getJob(req.params.jobId);
    if (!job) return res.status(404).end();
    const view = () => ({ progress: job.progress, ...(job.done ? { done: true, file: job.file } : {}), ...(job.error ? { error: job.error } : {}) });
    if (!req.accepts('text/event-stream') || req.accepts(['application/json', 'text/event-stream']) === 'application/json') return res.json(view());
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const tick = setInterval(() => {
      res.write(`data: ${JSON.stringify(view())}\n\n`);
      if (job.done || job.error) { clearInterval(tick); res.end(); }
    }, 400);
    req.on('close', () => clearInterval(tick));
  });
  app.post('/api/reveal', wrap(async (req, res) => {
    const file = normalize(String(req.body?.file ?? ''));
    if (!file.startsWith(normalize(exportsDir()) + sep) || !existsSync(file)) return res.status(400).end();
    if (platform() === 'darwin') await exec('open', ['-R', file]);
    res.json({ ok: true });
  }));
  app.post('/api/pick-folder', wrap(async (_req, res) => {
    if (platform() !== 'darwin') return res.status(501).json({ error: 'macOS only' });
    try {
      // `activate` brings the dialog in front of the browser (it is spawned from a background process)
      const { stdout } = await exec('osascript', ['-e', 'activate', '-e', 'POSIX path of (choose folder with prompt "เลือกโฟลเดอร์ฟุตเทจ")']);
      res.json({ folder: stdout.trim() });
    } catch { res.json({ cancelled: true }); }
  }));

  app.use('/media', express.static(join(studioRoot(), 'Media'), { fallthrough: false }));
  app.use('/fonts', express.static(join(ROOT, 'assets', 'fonts')));
  const web = join(ROOT, 'dist', 'web');
  app.use(express.static(web));
  app.get(/^\/(?!api|media).*/, (_req, res, next) => (existsSync(join(web, 'index.html')) ? res.sendFile(join(web, 'index.html')) : next()));
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => res.status(500).json({ error: String(err?.message ?? err) }));
  return app;
}

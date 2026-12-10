import type { Project, SectionNotes } from './types';
import { templateFor } from './templates';

export interface ScriptPart { vo: string; visual: string[]; shots: string[] }
export interface ScriptLook extends ScriptPart { title: string; product: string }
export interface ParsedScript { intro: ScriptPart; looks: ScriptLook[]; outro: ScriptPart; caption: string }

const LOOK = /^\s*look\s*(\d+)\s*(?:[–—:-]\s*)?(.*)$/i;
const VISUAL = /^\s*🎬\s*(?:ภาพ\s*[:：]?)?\s*(.*)$/;
const BULLET = /^\s*[•\-*·]\s*(.*)$/;
const QUOTES = /[“”"]/g;

/** "SHENZHEN TOP insert" → "Shenzhen Top": the all-caps run is the product, trailing lowercase words are crew notes. */
function productName(rest: string): string {
  const words = rest.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const caps = words.filter(w => /[A-Z]/.test(w) && w === w.toUpperCase());
  if (caps.length === 0) return words.join(' ');
  let end = words.length;
  while (end > 0 && words[end - 1] !== words[end - 1].toUpperCase()) end--;
  const name = words.slice(0, end);
  // a lone short all-caps word is a brand acronym (OLV, TQFL): keep it as written
  if (name.length === 1 && name[0].length <= 4) return name[0];
  return name.map(w => (/^[A-Z&'.-]+$/.test(w) && w.length > 1 ? w[0] + w.slice(1).toLowerCase() : w)).join(' ');
}

const emptyPart = (): ScriptPart => ({ vo: '', visual: [], shots: [] });

/** Reads Feem's script format: 🎬 ภาพ: … / VO "…" / LOOK n – NAME / • shots / Caption. */
export function parseScript(text: string): ParsedScript {
  const out: ParsedScript = { intro: emptyPart(), looks: [], outro: emptyPart(), caption: '' };
  let part: ScriptPart = out.intro;
  let mode: 'none' | 'vo' | 'bullet' | 'caption' = 'none';
  const vo: string[] = [];
  const flushVo = () => { if (vo.length) { part.vo = [part.vo, ...vo].filter(Boolean).join(' ').replace(QUOTES, '').replace(/\s+/g, ' ').trim(); vo.length = 0; } };
  const caption: string[] = [];

  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/ /g, ' ').trim();
    if (mode === 'caption') { if (line) caption.push(line); continue; }
    if (!line) { if (mode === 'bullet') mode = 'none'; continue; }
    if (/^caption\s*:?$/i.test(line)) { flushVo(); mode = 'caption'; continue; }
    if (/^[—–-]{1,3}$/.test(line)) { flushVo(); mode = 'none'; continue; }
    const look = LOOK.exec(line);
    if (look) {
      flushVo();
      const l: ScriptLook = { title: line, product: productName(look[2]), ...emptyPart() };
      out.looks.push(l); part = l; mode = 'none'; continue;
    }
    const vis = VISUAL.exec(line);
    if (vis) {
      flushVo();
      if (out.looks.length) part = out.outro;
      if (vis[1]) part.visual.push(vis[1].trim());
      mode = 'vo'; // lines after a visual note are what Feem says over it
      continue;
    }
    if (/^vo\s*:?$/i.test(line)) { flushVo(); mode = 'vo'; continue; }
    const b = BULLET.exec(line);
    if (b) { flushVo(); if (b[1]) part.shots.push(b[1].trim()); mode = 'bullet'; continue; }
    if (mode === 'bullet') { part.shots.push(line); mode = 'none'; continue; }
    if (mode === 'vo') { vo.push(line); continue; }
    part.visual.push(line);
  }
  flushVo();
  out.caption = caption.join('\n').trim();
  return out;
}

/** Reading time of a voice-over: ~13 Thai characters or ~2.5 English words a second, rounded to 0.5 s. */
export function estimateVoSec(vo: string): number {
  const thai = [...vo].filter(c => /[฀-๿]/.test(c)).length;
  const latinWords = (vo.match(/[A-Za-z0-9][A-Za-z0-9.'&-]*/g) ?? []).length;
  return Math.round((thai / 13 + latinWords / 2.5) * 2) / 2;
}

const notesOf = (p: ScriptPart): SectionNotes => ({ shots: p.shots, vo: p.vo, visual: p.visual });
const timed = (p: ScriptPart) => { const s = estimateVoSec(p.vo); return s > 0 ? Math.max(1.5, s) : null; };

/** Puts the script into a project: look names, which looks are used, shot checklists, voice-over timing, caption. */
export function applyScript(project: Project, script: ParsedScript, text = ''): Project {
  const defs = templateFor(project.reviewType);
  const groupDefs = defs.filter(d => d.group === 'look' || d.group === 'dish');
  const firstId = defs.find(d => d.id === 'hook')?.id ?? defs[0].id;
  const lastId = defs.at(-1)!.id;
  const sections = project.sections.map(s => {
    const def = defs.find(d => d.id === s.sectionId)!;
    const gi = groupDefs.findIndex(d => d.id === s.sectionId);
    if (gi >= 0) {
      const look = script.looks.at(gi);
      if (!look) return script.looks.length && def.optional ? { ...s, enabled: false } : s;
      const key = def.fields[0]?.key;
      return { ...s, enabled: true, fields: key ? { ...s.fields, [key]: look.product || s.fields[key] } : s.fields, notes: notesOf(look), targetSec: timed(look) };
    }
    if (s.sectionId === firstId) return { ...s, notes: notesOf(script.intro), targetSec: timed(script.intro) };
    if (s.sectionId === lastId) return { ...s, notes: notesOf(script.outro), targetSec: timed(script.outro) };
    return s;
  });
  return { ...project, sections, script: { text, caption: script.caption } };
}

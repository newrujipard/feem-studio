import type { Project, SectionNotes, SectionState } from './types';
import { defFor, templateFor } from './templates';

export interface ScriptPart { vo: string; visual: string[]; shots: string[] }
export interface ScriptLook extends ScriptPart { title: string; product: string }
/** One part of the script in the order Feem wrote it: a 🎬 scene or a LOOK. */
export type ScriptBlock = ({ kind: 'scene' } & ScriptPart) | ({ kind: 'look' } & ScriptLook);
export interface ParsedScript { intro: ScriptPart; looks: ScriptLook[]; outro: ScriptPart; caption: string; blocks: ScriptBlock[] }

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

const isEmpty = (p: ScriptPart) => !p.vo && !p.visual.length && !p.shots.length;
const merge = (ps: ScriptPart[]): ScriptPart => ({
  vo: ps.map(p => p.vo).filter(Boolean).join(' '), visual: ps.flatMap(p => p.visual), shots: ps.flatMap(p => p.shots),
});

/** Reads Feem's script format: 🎬 ภาพ: … / VO "…" / LOOK n – NAME / • shots / Caption. */
export function parseScript(text: string): ParsedScript {
  const seq: { kind: 'scene' | 'look'; part: ScriptPart | ScriptLook }[] = [];
  let part: ScriptPart = emptyPart();
  seq.push({ kind: 'scene', part });
  let mode: 'none' | 'vo' | 'bullet' | 'caption' = 'none';
  const vo: string[] = [];
  const flushVo = () => { if (vo.length) { part.vo = [part.vo, ...vo].filter(Boolean).join(' ').replace(QUOTES, '').replace(/\s+/g, ' ').trim(); vo.length = 0; } };
  const caption: string[] = [];

  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const line = raw.replace(/\u00a0/g, ' ').trim();
    if (mode === 'caption') { if (line) caption.push(line); continue; }
    if (!line) { if (mode === 'bullet') mode = 'none'; continue; }
    if (/^caption\s*:?$/i.test(line)) { flushVo(); mode = 'caption'; continue; }
    if (/^[—–-]{1,3}$/.test(line)) { flushVo(); mode = 'none'; continue; }
    const look = LOOK.exec(line);
    if (look) {
      flushVo();
      const l: ScriptLook = { title: line, product: productName(look[2]), ...emptyPart() };
      seq.push({ kind: 'look', part: l }); part = l; mode = 'none'; continue;
    }
    const vis = VISUAL.exec(line);
    if (vis) {
      flushVo();
      const cur = seq.at(-1)!;
      if (cur.kind === 'look' || !isEmpty(cur.part)) { part = emptyPart(); seq.push({ kind: 'scene', part }); }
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

  const kept = seq.filter(x => x.kind === 'look' || !isEmpty(x.part));
  const blocks = kept.map(x => ({ kind: x.kind, ...x.part }) as ScriptBlock);
  const looks = kept.filter(x => x.kind === 'look').map(x => x.part as ScriptLook);
  const firstLook = kept.findIndex(x => x.kind === 'look');
  const lastLook = kept.map(x => x.kind).lastIndexOf('look');
  const intro = kept[0]?.kind === 'scene' ? kept[0].part : emptyPart();
  const outro = lastLook >= 0 ? merge(kept.slice(lastLook + 1).map(x => x.part)) : emptyPart();
  void firstLook;
  return { intro, looks, outro, caption: caption.join('\n').trim(), blocks };
}

/** Reading time of a voice-over: ~13 Thai characters or ~2.5 English words a second, rounded to 0.5 s. */
export function estimateVoSec(vo: string): number {
  const thai = [...vo].filter(c => /[฀-๿]/.test(c)).length;
  const latinWords = (vo.match(/[A-Za-z0-9][A-Za-z0-9.'&-]*/g) ?? []).length;
  return Math.round((thai / 13 + latinWords / 2.5) * 2) / 2;
}

const notesOf = (p: ScriptPart): SectionNotes => ({ shots: p.shots, vo: p.vo, visual: p.visual });
const timed = (p: ScriptPart) => { const s = estimateVoSec(p.vo); return s > 0 ? Math.max(1.5, s) : null; };

/** Which template part a 🎬 scene in the middle of the script is, by the words in its picture notes. */
const SCENE_WORDS: [string, RegExp][] = [
  ['talk', /พูด|หน้ากล้อง|talk/i], ['tour', /ร้าน|บรรยากาศ|พาชม|ราว/], ['place', /สถานที่|คลินิก|ร้าน|บรรยากาศ/],
  ['pros', /ข้อดี/], ['popup', /pop|โปร|ส่วนลด/i], ['price', /ราคา/], ['tips', /tip|ทิป|เคล็ดลับ/i],
  ['item', /ทรีตเมนต์|treatment/i], ['detail', /ดีเทล|close|ซูม|ผ้า/i], ['greet', /ทักทาย|สวัสดี/], ['moments', /รวมช็อต|ช็อตต่าง/],
];

const short = (t: string, n = 40) => (t.length > n ? `${t.slice(0, n - 1)}…` : t);

/**
 * The script decides the reel: every 🎬 scene and LOOK becomes a part of the timeline, in the script's order.
 * The opening scene is the Hook, the last scene the ending, scenes in between go to the template part their
 * picture notes name (shop tour, talking to camera…) or a plain scene. Parts the script does not have are
 * switched off (kept below, so they can be switched back on). Shots already placed in a part stay.
 */
export function applyScript(project: Project, script: ParsedScript, text = ''): Project {
  const withScript = { ...project, script: { text, caption: script.caption } };
  const blocks = script.blocks;
  if (!blocks.length) return withScript;
  const defs = templateFor(project.reviewType);
  const groupPrefix = defs.find(d => d.group)?.id.replace(/\d+$/, '');
  const hookId = defs.find(d => d.id === 'hook')?.id ?? defs.find(d => !d.group)!.id;
  const lastId = defs.at(-1)!.id;
  const taken = new Set<string>();
  let groupN = 0, sceneN = 0;
  const firstLook = blocks.findIndex(b => b.kind === 'look');

  const plan = blocks.map((b, i) => {
    let id: string;
    if (b.kind === 'look' && groupPrefix) id = `${groupPrefix}${++groupN}`;
    else if (i === 0 && (firstLook === -1 || firstLook > 0)) id = hookId;
    else if (i === blocks.length - 1 && blocks.length > 1 && !taken.has(lastId)) id = lastId;
    else {
      const words = [...b.visual, ...b.shots].join(' ') || b.vo;
      const hit = SCENE_WORDS.find(([sid, re]) => re.test(words) && defs.some(d => d.id === sid) && !taken.has(sid) && sid !== hookId && sid !== lastId);
      id = hit ? hit[0] : `scene${++sceneN}`;
    }
    taken.add(id);
    return { id, b };
  });

  const byId = new Map(project.sections.map(s => [s.sectionId, s]));
  const mapped: SectionState[] = plan.map(({ id, b }, i) => {
    const def = defFor(project.reviewType, id)!;
    const base: SectionState = byId.get(id) ?? {
      sectionId: id, enabled: true, presetId: def.defaultPreset, placements: [],
      fields: Object.fromEntries(def.fields.map(x => [x.key, x.default ?? ''])),
    };
    let fields = base.fields, label: string;
    if (b.kind === 'look' && def.group) {
      const n = plan.slice(0, i + 1).filter(x => x.b.kind === 'look').length;
      const key = def.fields[0]?.key;
      if (key && b.product) fields = { ...fields, [key]: b.product };
      label = b.product ? `LOOK ${n} · ${b.product}` : `LOOK ${n}`;
    } else label = short(b.visual[0] ?? (b.kind === 'look' ? b.title : '') ?? '') || short(b.vo, 30) || def.label;
    return { ...base, enabled: true, fields, label, notes: notesOf(b), targetSec: timed(b) };
  });
  const rest = project.sections.filter(s => !taken.has(s.sectionId)).map(s => ({ ...s, enabled: false }));
  return { ...withScript, sections: [...mapped, ...rest] };
}

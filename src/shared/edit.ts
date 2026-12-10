import type { Candidate, FreeText, Placement, Project, ShotLook } from './types';
import { buildTimeline, FPS, MIN_SHOT_SEC } from './timeline';

export interface ShotRef { sectionId: string; index: number }

const mapSection = (p: Project, id: string, fn: (pls: Placement[]) => Placement[]): Project =>
  ({ ...p, sections: p.sections.map(s => (s.sectionId === id ? { ...s, placements: fn([...s.placements]) } : s)) });
const get = (p: Project, r: ShotRef) => p.sections.find(s => s.sectionId === r.sectionId)?.placements.at(r.index);

/** Move a shot to another position (same or another section); the target section is switched on. */
export function moveShot(p: Project, from: ShotRef, to: ShotRef): Project {
  const shot = get(p, from);
  if (!shot) return p;
  let next = mapSection(p, from.sectionId, pls => { pls.splice(from.index, 1); return pls; });
  next = mapSection(next, to.sectionId, pls => { pls.splice(Math.min(to.index, pls.length), 0, shot); return pls; });
  return { ...next, sections: next.sections.map(s => (s.sectionId === to.sectionId ? { ...s, enabled: true } : s)) };
}

/** Set a shot's length in seconds (at least 0.3 s, never past the end of its shot or clip). */
export function trimShot(p: Project, r: ShotRef, sec: number): Project {
  const shot = get(p, r);
  if (!shot) return p;
  const clip = p.clips.find(c => c.id === shot.clipId);
  const end = Math.min(shot.limitSec ?? Infinity, clip?.kind === 'video' ? clip.durationSec : Infinity);
  const len = Math.max(MIN_SHOT_SEC, Math.min(sec, end - shot.inSec));
  const outSec = Math.round((shot.inSec + len) * 100) / 100;
  return mapSection(p, r.sectionId, pls => { pls[r.index] = { ...shot, outSec }; return pls; });
}

/** Put a different candidate shot in this place, keeping the mirror setting. */
export function replaceShot(p: Project, r: ShotRef, c: Pick<Candidate, 'clipId' | 'inSec' | 'outSec'>): Project {
  const shot = get(p, r);
  if (!shot) return p;
  return mapSection(p, r.sectionId, pls => { pls[r.index] = { clipId: c.clipId, inSec: c.inSec, outSec: null, mirror: shot.mirror, limitSec: c.outSec }; return pls; });
}

export const removeShot = (p: Project, r: ShotRef): Project => mapSection(p, r.sectionId, pls => { pls.splice(r.index, 1); return pls; });

/** Exchange the shots of two sections (e.g. autocut put the pink outfit in Look 2). */
export function swapSections(p: Project, a: string, b: string): Project {
  const A = p.sections.find(s => s.sectionId === a)?.placements ?? [], B = p.sections.find(s => s.sectionId === b)?.placements ?? [];
  return { ...p, sections: p.sections.map(s => (s.sectionId === a ? { ...s, placements: B } : s.sectionId === b ? { ...s, placements: A } : s)) };
}

const dist = (x: number[], y: number[]) => Math.hypot(...x.map((v, i) => v - y[i]));

/** Unused candidate shots ordered by how much they look like the current shot (same outfit first). */
export function suggestions(p: Project, r: ShotRef, n = 12): Candidate[] {
  const shot = get(p, r);
  if (!shot) return [];
  const all = p.clips.flatMap(c => c.candidates ?? []);
  const here = all.find(c => c.clipId === shot.clipId && shot.inSec >= c.inSec && shot.inSec < c.outSec);
  const used = new Set(p.sections.flatMap(s => s.placements.map(pl => `${pl.clipId}@${pl.inSec}`)));
  return all
    .filter(c => !used.has(`${c.clipId}@${c.inSec}`) && c !== here)
    .sort((a, b) => (here ? dist(a.color, here.color) - dist(b.color, here.color) : b.sharp - a.sharp))
    .slice(0, n);
}

// ---------- CapCut-style tools ----------
const r2 = (x: number) => Math.round(x * 100) / 100;
const speedOf = (pl: Placement) => (pl.speed && pl.speed > 0 ? pl.speed : 1);

/** How long a shot plays on the timeline right now, in seconds. */
export function lengthOf(p: Project, r: ShotRef): number {
  const s = buildTimeline(p, () => '').shots.find(x => x.sectionId === r.sectionId && x.index === r.index);
  return s ? s.durationInFrames / FPS : 0;
}

/** Split a shot at `at` seconds into it (the playhead); both halves keep its settings. */
export function splitShot(p: Project, r: ShotRef, at: number): Project {
  const shot = get(p, r);
  const len = lengthOf(p, r);
  if (!shot || at < MIN_SHOT_SEC || len - at < MIN_SHOT_SEC) return p;
  if (shot.freeze) return mapSection(p, r.sectionId, pls => { pls.splice(r.index, 1, { ...shot, freeze: r2(at) }, { ...shot, freeze: r2(len - at) }); return pls; });
  const sp = speedOf(shot), cut = r2(shot.inSec + at * sp);
  const a: Placement = { ...shot, outSec: cut };
  const b: Placement = { ...shot, inSec: cut, outSec: r2(shot.inSec + len * sp), transition: 'cut' };
  return mapSection(p, r.sectionId, pls => { pls.splice(r.index, 1, a, b); return pls; });
}

/** Delete what is left of the playhead in this shot (CapCut Q). */
export function trimLeft(p: Project, r: ShotRef, at: number): Project {
  const shot = get(p, r);
  const len = lengthOf(p, r);
  if (!shot || len - at < MIN_SHOT_SEC || at <= 0) return p;
  if (shot.freeze) return mapSection(p, r.sectionId, pls => { pls[r.index] = { ...shot, freeze: r2(len - at) }; return pls; });
  const sp = speedOf(shot);
  return mapSection(p, r.sectionId, pls => { pls[r.index] = { ...shot, inSec: r2(shot.inSec + at * sp), outSec: r2(shot.inSec + len * sp) }; return pls; });
}

/** Delete what is right of the playhead in this shot (CapCut W). */
export function trimRight(p: Project, r: ShotRef, at: number): Project {
  const shot = get(p, r);
  if (!shot || at < MIN_SHOT_SEC) return p;
  if (shot.freeze) return mapSection(p, r.sectionId, pls => { pls[r.index] = { ...shot, freeze: r2(at) }; return pls; });
  return mapSection(p, r.sectionId, pls => { pls[r.index] = { ...shot, outSec: r2(shot.inSec + at * speedOf(shot)) }; return pls; });
}

export const duplicateShot = (p: Project, r: ShotRef): Project => {
  const shot = get(p, r);
  return shot ? mapSection(p, r.sectionId, pls => { pls.splice(r.index + 1, 0, { ...shot }); return pls; }) : p;
};

/** Freeze frame at the playhead: the shot, a 1 s still of that moment, then the rest. */
export function freezeAt(p: Project, r: ShotRef, at: number, sec = 1): Project {
  const shot = get(p, r);
  if (!shot || shot.freeze) return p;
  const moment = r2(shot.inSec + at * speedOf(shot));
  const still: Placement = { clipId: shot.clipId, inSec: moment, outSec: null, mirror: shot.mirror, freeze: sec, ...(shot.look ? { look: shot.look } : {}), transition: 'cut' };
  const split = splitShot(p, r, at);
  if (split === p) return mapSection(p, r.sectionId, pls => { pls.splice(at < MIN_SHOT_SEC ? r.index : r.index + 1, 0, still); return pls; });
  return mapSection(split, r.sectionId, pls => { pls.splice(r.index + 1, 0, still); return pls; });
}

/** Change settings of one shot (speed, look, volume, transition, mirror…). */
export const setShot = (p: Project, r: ShotRef, patch: Partial<Placement>): Project => {
  const shot = get(p, r);
  return shot ? mapSection(p, r.sectionId, pls => { pls[r.index] = { ...shot, ...patch }; return pls; }) : p;
};

/** Same colour on every shot (zoom stays per shot). */
export const lookToAll = (p: Project, look: ShotLook): Project => ({
  ...p, sections: p.sections.map(s => ({ ...s, placements: s.placements.map(pl => ({ ...pl, look: { ...look, scale: pl.look?.scale ?? 1, x: pl.look?.x ?? 0, y: pl.look?.y ?? 0 } })) })),
});

export function addText(p: Project, atSec: number): Project {
  const t: FreeText = { id: Math.random().toString(36).slice(2, 10), text: 'ข้อความ', fromSec: r2(atSec), durSec: 2,
    font: p.style.bodyFont, size: 72, color: '#FFFFFF', style: 'outline', x: 50, y: 30 };
  return { ...p, texts: [...(p.texts ?? []), t] };
}
export const updateText = (p: Project, id: string, patch: Partial<FreeText>): Project =>
  ({ ...p, texts: (p.texts ?? []).map(t => (t.id === id ? { ...t, ...patch } : t)) });
export const removeText = (p: Project, id: string): Project => ({ ...p, texts: (p.texts ?? []).filter(t => t.id !== id) });

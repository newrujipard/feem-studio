import type { Candidate, Placement, Project } from './types';
import { MIN_SHOT_SEC } from './timeline';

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

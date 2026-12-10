import type { Placement, Project } from '../src/shared/types';

/** Bin items are whole clips ("clip:<id>") or shots inside a clip ("seg:<id>:<n>"). */
export const clipKey = (id: string) => `clip:${id}`;
export const segKey = (id: string, n: number) => `seg:${id}:${n}`;

export function placementFor(project: Project, key: string): Placement | null {
  const [kind, id, n] = key.split(':');
  const clip = project.clips.find(c => c.id === id);
  if (!clip) return null;
  if (kind === 'seg') {
    const s = clip.segments?.at(Number(n));
    if (!s) return null;
    return { clipId: id, inSec: s.inSec, outSec: null, mirror: false, limitSec: s.outSec };
  }
  return { clipId: id, inSec: 0, outSec: null, mirror: false };
}

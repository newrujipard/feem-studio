import { describe, it, expect } from 'vitest';
import { moveShot, trimShot, replaceShot, removeShot, swapSections, suggestions } from '../src/shared/edit';
import { sectionsFromTemplate } from '../src/shared/templates';
import type { Candidate, Clip, Project } from '../src/shared/types';

const cand = (clipId: string, inSec: number, color: [number, number, number]): Candidate => ({ clipId, inSec, outSec: inSec + 3, color, sharp: 10, motion: 1, loud: -60 });
const clip = (id: string, candidates: Candidate[], durationSec = 30): Clip => ({ id, sourceName: id, kind: 'video', durationSec, width: 1080, height: 1920, normalizedPath: '', proxyPath: '', thumbPath: '', candidates });
function project(): Project {
  const p: Project = { id: 'p', name: 'n', reviewType: 'fashion', createdAt: '', updatedAt: '',
    clips: [clip('pink', [cand('pink', 0, [240, 160, 190]), cand('pink', 3, [242, 158, 192])]), clip('blue', [cand('blue', 0, [80, 130, 220]), cand('blue', 3, [82, 128, 222])])],
    sections: sectionsFromTemplate('fashion'), audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };
  const s = (id: string) => p.sections.find(x => x.sectionId === id)!;
  s('look1').placements = [{ clipId: 'pink', inSec: 0, outSec: null, mirror: true, limitSec: 3 }];
  s('look2').placements = [{ clipId: 'blue', inSec: 0, outSec: null, mirror: false }, { clipId: 'blue', inSec: 3, outSec: null, mirror: false }];
  return p;
}
const pl = (p: Project, id: string) => p.sections.find(x => x.sectionId === id)!.placements;

describe('timeline edits', () => {
  it('moves a shot within and across sections', () => {
    let p = moveShot(project(), { sectionId: 'look2', index: 1 }, { sectionId: 'look2', index: 0 });
    expect(pl(p, 'look2').map(x => x.inSec)).toEqual([3, 0]);
    p = moveShot(p, { sectionId: 'look2', index: 0 }, { sectionId: 'look1', index: 1 });
    expect(pl(p, 'look1').map(x => x.clipId)).toEqual(['pink', 'blue']);
    expect(pl(p, 'look2')).toHaveLength(1);
  });
  it('trims to a length, never under 0.3s nor past the end of its shot', () => {
    expect(pl(trimShot(project(), { sectionId: 'look1', index: 0 }, 1.25), 'look1')[0].outSec).toBe(1.25);
    expect(pl(trimShot(project(), { sectionId: 'look1', index: 0 }, 0.1), 'look1')[0].outSec).toBe(0.3);
    expect(pl(trimShot(project(), { sectionId: 'look1', index: 0 }, 9), 'look1')[0].outSec).toBe(3);
  });
  it('replaces a shot with a candidate, keeping its mirror setting', () => {
    const p = replaceShot(project(), { sectionId: 'look1', index: 0 }, cand('pink', 3, [0, 0, 0]));
    expect(pl(p, 'look1')[0]).toEqual({ clipId: 'pink', inSec: 3, outSec: null, mirror: true, limitSec: 6 });
  });
  it('removes a shot and swaps two looks', () => {
    expect(pl(removeShot(project(), { sectionId: 'look2', index: 0 }), 'look2')).toHaveLength(1);
    const p = swapSections(project(), 'look1', 'look2');
    expect(pl(p, 'look1').map(x => x.clipId)).toEqual(['blue', 'blue']);
    expect(pl(p, 'look2').map(x => x.clipId)).toEqual(['pink']);
  });
  it('suggests unused shots that look most like the current one first', () => {
    const s = suggestions(project(), { sectionId: 'look1', index: 0 }, 5);
    expect(s.map(c => `${c.clipId}@${c.inSec}`)).toEqual(['pink@3']);
  });
});

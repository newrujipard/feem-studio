import { describe, it, expect } from 'vitest';
import { sectionsFromTemplate } from '../src/shared/templates';
import { buildTimeline, FPS } from '../src/shared/timeline';
import { splitShot, trimLeft, trimRight, duplicateShot, freezeAt, setShot, lookToAll, addText, updateText, removeText } from '../src/shared/edit';
import type { Clip, Placement, Project } from '../src/shared/types';

const clip = (id: string, dur = 30): Clip => ({ id, sourceName: id, kind: 'video', durationSec: dur, width: 1080, height: 1920, normalizedPath: '', proxyPath: `/${id}`, thumbPath: '' });
const pl = (inSec: number, outSec: number | null, extra: Partial<Placement> = {}): Placement => ({ clipId: 'a', inSec, outSec, mirror: false, ...extra });
const project = (pls: Placement[]): Project => ({ id: 'p', name: 'n', reviewType: 'fashion', createdAt: '', updatedAt: '', clips: [clip('a')],
  sections: sectionsFromTemplate('fashion').map(s => ({ ...s, enabled: s.sectionId === 'look1', placements: s.sectionId === 'look1' ? pls : [] })),
  audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } });
const look1 = (p: Project) => p.sections.find(s => s.sectionId === 'look1')!.placements;
const tl = (p: Project) => buildTimeline(p, c => c.proxyPath);
const R = { sectionId: 'look1', index: 0 };

describe('speed, freeze, look and sound reach the timeline', () => {
  it('a 2× shot takes half the time and plays twice as fast', () => {
    const t = tl(project([pl(0, 4, { speed: 2 })]));
    expect(t.shots[0]).toMatchObject({ durationInFrames: 2 * FPS, playbackRate: 2 });
  });
  it('a sped-up shot timed by the voice-over never runs past its footage', () => {
    const p = project([pl(0, null, { speed: 2, limitSec: 2 })]);
    p.sections.find(s => s.sectionId === 'look1')!.targetSec = 5;
    expect(tl(p).shots[0].durationInFrames).toBe(1 * FPS);
  });
  it('a freeze frame holds one picture for its seconds', () => {
    expect(tl(project([pl(3, null, { freeze: 1.5 })])).shots[0]).toMatchObject({ durationInFrames: 45, freeze: true, trimStartFrame: 90 });
  });
  it('zoom, colour and volume of a shot are passed to the render', () => {
    const look = { scale: 1.4, x: 10, y: -5, brightness: 1.1, contrast: 1, saturation: 1.2, warmth: 0.3 };
    const s = tl(project([pl(0, 2, { look, volume: 0 })])).shots[0];
    expect(s.look).toEqual(look);
    expect(s.volume).toBe(0);
  });
  it('a cut can have its own transition, or none', () => {
    const t = tl(project([pl(0, 2), pl(2, 4, { transition: 'whiteFlash' }), pl(4, 6, { transition: 'cut' })]));
    expect(t.transitions.map(x => x.id)).toEqual(['whiteFlash']);
  });
});

describe('editing tools', () => {
  it('split at the playhead: two shots that together are the same footage', () => {
    const p = splitShot(project([pl(2, 6, { reason: 'r', mirror: true })]), R, 1.5);
    expect(look1(p).map(x => [x.inSec, x.outSec, x.mirror])).toEqual([[2, 3.5, true], [3.5, 6, true]]);
    expect(tl(p).durationInFrames).toBe(4 * FPS);
  });
  it('split respects speed and timing-by-voice-over shots', () => {
    const p = project([pl(0, null, { speed: 2, limitSec: 10 })]);
    p.sections.find(s => s.sectionId === 'look1')!.targetSec = 3;
    const out = splitShot(p, R, 1);
    expect(look1(out).map(x => [x.inSec, x.outSec])).toEqual([[0, 2], [2, 6]]);
  });
  it('does not split at the very edge (under 0.3 s)', () => {
    const p = project([pl(0, 2)]);
    expect(splitShot(p, R, 0.1)).toBe(p);
  });
  it('delete left / right of the playhead', () => {
    expect(look1(trimLeft(project([pl(2, 6)]), R, 1))[0]).toMatchObject({ inSec: 3, outSec: 6 });
    expect(look1(trimRight(project([pl(2, 6)]), R, 1))[0]).toMatchObject({ inSec: 2, outSec: 3 });
  });
  it('duplicate puts a copy right after', () => {
    expect(look1(duplicateShot(project([pl(2, 6), pl(8, 9)]), R)).map(x => x.inSec)).toEqual([2, 2, 8]);
  });
  it('freeze at the playhead: shot, 1 s still of that moment, rest of the shot', () => {
    const p = freezeAt(project([pl(2, 6)]), R, 1);
    expect(look1(p).map(x => [x.inSec, x.outSec, x.freeze ?? null])).toEqual([[2, 3, null], [3, null, 1], [3, 6, null]]);
    expect(tl(p).durationInFrames).toBe(5 * FPS);
  });
  it('set speed / look / volume on one shot, and one look on every shot', () => {
    let p = setShot(project([pl(0, 2), pl(2, 4)]), R, { speed: 0.5, volume: 1 });
    expect(look1(p)[0]).toMatchObject({ speed: 0.5, volume: 1 });
    p = lookToAll(p, { scale: 1, x: 0, y: 0, brightness: 1.1, contrast: 1, saturation: 1.1, warmth: 0.2, filter: 'ละมุน' });
    expect(look1(p).every(x => x.look?.filter === 'ละมุน')).toBe(true);
  });
});

describe('free text', () => {
  it('adds, edits and removes text at any time, drawn over the video', () => {
    let p = addText(project([pl(0, 6)]), 1.5);
    const id = p.texts![0].id;
    expect(p.texts![0]).toMatchObject({ text: 'ข้อความ', fromSec: 1.5, durSec: 2 });
    p = updateText(p, id, { text: 'ลด 50%', font: 'flower and love', size: 90 });
    const t = tl(p);
    expect(t.texts).toEqual([expect.objectContaining({ text: 'ลด 50%', fromFrame: 45, durationInFrames: 60, font: 'flower and love', size: 90 })]);
    expect(removeText(p, id).texts).toEqual([]);
  });
  it('text past the end of the video is cut at the end', () => {
    const p = addText(project([pl(0, 2)]), 1.5);
    expect(tl(p).texts![0].durationInFrames).toBe(15);
  });
});

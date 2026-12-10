import { describe, it, expect } from 'vitest';
import { windowsFor, frameStats, kmeans, autocut, type Candidate } from '../src/shared/autocut';
import { sectionsFromTemplate } from '../src/shared/templates';
import { applyScript, parseScript } from '../src/shared/script';
import { buildTimeline } from '../src/shared/timeline';
import type { Clip, Project } from '../src/shared/types';

describe('windowsFor', () => {
  it('uses scene segments when there are some', () => {
    expect(windowsFor([{ inSec: 0, outSec: 2, thumbPath: '' }, { inSec: 2, outSec: 5, thumbPath: '' }], 5)).toEqual([[0, 2], [2, 5]]);
  });
  it('chops a long continuous take into ~3s windows, folding a short tail into the last one', () => {
    expect(windowsFor(undefined, 10)).toEqual([[0, 3], [3, 6], [6, 10]]);
    expect(windowsFor(undefined, 2)).toEqual([[0, 2]]);
  });
});

describe('frameStats', () => {
  const W = 32, H = 56;
  const img = (f: (x: number, y: number) => [number, number, number]) => {
    const b = new Uint8Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) b.set(f(x, y), (y * W + x) * 3);
    return b;
  };
  it('reads the centre colour and finds a flat frame unsharp, a checkerboard sharp', () => {
    const flat = frameStats(img(() => [240, 150, 190]), W, H);
    expect(flat.color.map(Math.round)).toEqual([240, 150, 190]);
    expect(flat.sharp).toBeLessThan(1);
    const checker = frameStats(img((x, y) => ((x + y) % 2 ? [255, 255, 255] : [0, 0, 0])), W, H);
    expect(checker.sharp).toBeGreaterThan(100);
    expect(flat.dom).toBe(1);
    expect(checker.dom).toBeLessThan(0.6);
  });
});

describe('kmeans', () => {
  it('splits three obvious colour groups the same way every time', () => {
    const pts = [[250, 150, 200], [245, 160, 190], [240, 155, 195], [60, 120, 230], [70, 110, 220], [240, 240, 240], [250, 250, 245], [235, 238, 240]];
    const a = kmeans(pts, 3), b = kmeans(pts, 3);
    expect(a).toEqual(b);
    expect(new Set(a.slice(0, 3)).size).toBe(1);
    expect(new Set(a.slice(3, 5)).size).toBe(1);
    expect(new Set(a.slice(5)).size).toBe(1);
    expect(new Set([a[0], a[3], a[5]]).size).toBe(3);
  });
});

const PINK: [number, number, number] = [245, 160, 195], BLUE: [number, number, number] = [90, 140, 220], WHITE: [number, number, number] = [240, 240, 238];
const clip = (id: string, dur = 60): Clip => ({ id, sourceName: id, kind: 'video', durationSec: dur, width: 1080, height: 1920, normalizedPath: '', proxyPath: `/${id}`, thumbPath: '' });
function pool(): Candidate[] {
  const out: Candidate[] = [];
  // footage NOT in script order: blue first, then pink, then white; each clip a different outfit
  [['blue', BLUE], ['pink', PINK], ['white', WHITE]].forEach(([id, color], ci) => {
    for (let i = 0; i < 6; i++) out.push({ clipId: id as string, inSec: i * 3, outSec: i * 3 + 3, color: (color as number[]).map(v => v + i) as any, sharp: 10 + i * (ci + 1), motion: 2, loud: -50, dom: 0.5 + i * 0.02 });
  });
  // shop racks: very sharp (busy), many colours → low dominance; they belong in the shop tour, not in looks/hook
  for (let i = 0; i < 6; i++) out.push({ clipId: 'racks', inSec: i * 3, outSec: i * 3 + 3, color: [150 + i * 15, 120, 110], sharp: 80, motion: 2, loud: -50, dom: 0.25 });
  out.push({ clipId: 'talk', inSec: 0, outSec: 3, color: WHITE, sharp: 5, motion: 4, loud: -18, dom: 0.5 }, { clipId: 'talk', inSec: 3, outSec: 6, color: WHITE, sharp: 5, motion: 4, loud: -19, dom: 0.5 });
  return out;
}
const project = (t: Project['reviewType']): Project => ({ id: 'p', name: 'n', reviewType: t, createdAt: '', updatedAt: '',
  clips: ['blue', 'pink', 'white', 'talk', 'racks'].map(id => clip(id)), sections: sectionsFromTemplate(t),
  audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } });
const sec = (p: Project, id: string) => p.sections.find(s => s.sectionId === id)!;

describe('autocut with little footage', () => {
  it('gives every look at least one shot before the hook takes extras', () => {
    const few: Candidate[] = [
      { clipId: 'pink', inSec: 0, outSec: 3, color: PINK, sharp: 30, motion: 1, loud: -50, dom: 0.6 },
      { clipId: 'blue', inSec: 0, outSec: 3, color: BLUE, sharp: 20, motion: 1, loud: -50, dom: 0.5 },
      { clipId: 'white', inSec: 0, outSec: 3, color: WHITE, sharp: 10, motion: 1, loud: -50, dom: 0.45 },
    ];
    const p = autocut(project('fashion'), few);
    for (const id of ['look1', 'look2']) expect(sec(p, id).placements.length).toBeGreaterThan(0);
    expect(sec(p, 'hook').placements[0].clipId).toBe('pink');
  });
});

describe('autocut', () => {
  const script = parseScript('VO\n"เปิดคลิป"\n🎬 ภาพ: พาชมร้าน ราวเสื้อ\nร้านกว้างมาก\nLOOK 1 – PINK DRESS\nVO\n"ลุคแรกสวยมาก น่ารักมาก"\nLOOK 2 – BLUE MAXI\nVO\n"ลุคสอง"\nLOOK 3 – WHITE TOP\nVO\n"ลุคสาม"');
  it('fills every used section, each look from a single outfit, nothing reused', () => {
    const p = autocut(applyScript(project('fashion'), script), pool());
    const looks = ['look1', 'look2', 'look3'].map(id => sec(p, id).placements.map(pl => pl.clipId));
    for (const l of looks) { expect(l.length).toBeGreaterThan(0); expect(new Set(l).size).toBe(1); }
    expect(new Set(looks.map(l => l[0])).size).toBe(3);
    // the hook may repeat the best look shots (as Feem does); everything else is used once
    const used = p.sections.filter(s => !['hook', 'intro'].includes(s.sectionId)).flatMap(s => s.placements.map(pl => `${pl.clipId}@${pl.inSec}`));
    expect(new Set(used).size).toBe(used.length);
    const hook = sec(p, 'hook').placements.map(pl => `${pl.clipId}@${pl.inSec}`);
    expect(new Set(hook).size).toBe(hook.length);
    expect(sec(p, 'hook').placements.length).toBeGreaterThan(0);
    expect(sec(p, 'tour').placements.length).toBeGreaterThan(0);
    expect(sec(p, 'tour').placements.every(pl => pl.clipId === 'racks')).toBe(true);
    expect(looks.flat().includes('racks')).toBe(false);
    // the reel is as long as the script's voice-over, part by part
    const want = p.sections.filter(s => s.enabled).reduce((t, s) => t + Math.round(s.targetSec! * 30), 0);
    expect(buildTimeline(p, c => c.proxyPath).durationInFrames).toBe(want);
  });
  it('opens the hook with the best outfit shot, never the racks', () => {
    const p = autocut(applyScript(project('fashion'), script), pool());
    expect(sec(p, 'hook').placements[0]).toMatchObject({ clipId: 'white', inSec: 15 });
    expect(sec(p, 'hook').placements.some(pl => pl.clipId === 'racks')).toBe(false);
  });
  it('puts the loud (talking) take in the talk section of a product review', () => {
    const p = autocut(project('product'), pool());
    expect(sec(p, 'talk').placements[0]).toMatchObject({ clipId: 'talk', inSec: 0 });
    expect(p.sections.filter(s => s.sectionId !== 'talk').flatMap(s => s.placements).some(pl => pl.clipId === 'talk')).toBe(false);
  });
  it('keeps shots the user already placed and only fills empty sections', () => {
    const base = applyScript(project('fashion'), script);
    sec(base, 'look1').placements = [{ clipId: 'blue', inSec: 0, outSec: null, mirror: true }];
    const p = autocut(base, pool());
    expect(sec(p, 'look1').placements).toEqual([{ clipId: 'blue', inSec: 0, outSec: null, mirror: true }]);
  });
});

describe('autocut follows the script', () => {
  const text = 'VO\n"เปิดคลิป"\nLOOK 1 – PINK DRESS\nVO\n"ลุคแรก"\nLOOK 2 – BLUE MAXI\nVO\n"ลุคสอง"\n' +
    '🎬 ภาพ: ฟีมพูดหน้ากล้อง\nแบรนด์นี้ดีมาก\n🎬 ภาพ: รวมช็อตสวย ๆ โพส ๆ\nไปตำกันนะคะ';
  it('fills only the parts in the script, a talking part with the loud take, a montage with outfit shots', () => {
    const p = autocut(applyScript(project('fashion'), parseScript(text)), pool());
    const on = p.sections.filter(s => s.enabled);
    expect(on.map(s => s.sectionId)).toEqual(['hook', 'look1', 'look2', 'scene1', 'outro']);
    for (const s of on) expect(s.placements.length).toBeGreaterThan(0);
    expect(p.sections.filter(s => !s.enabled).every(s => s.placements.length === 0)).toBe(true);
    expect(sec(p, 'scene1').placements[0].clipId).toBe('talk');
    expect(sec(p, 'outro').placements.some(pl => ['racks', 'talk'].includes(pl.clipId))).toBe(false);
  });
});

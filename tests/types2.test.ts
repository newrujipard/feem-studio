import { describe, it, expect } from 'vitest';
import { templateFor, sectionsFromTemplate, targetSecFor, REVIEW_TYPES, allPresetIds, allTransitionIds } from '../src/shared/templates';
import { buildTimeline } from '../src/shared/timeline';
import { TRANSITIONS } from '../remotion/transitions/registry';
import { PRESET_IDS } from '../remotion/text/presetIds';
import type { Clip, Placement, Project } from '../src/shared/types';

const clip = (id: string, durationSec = 10): Clip => ({ id, sourceName: id, kind: 'video', durationSec, width: 1080, height: 1920,
  normalizedPath: `/m/${id}.mp4`, proxyPath: `/m/${id}-p.mp4`, thumbPath: '' });
const pl = (clipId: string, extra: Partial<Placement> = {}): Placement => ({ clipId, inSec: 0, outSec: null, mirror: false, ...extra });
const project = (t: Project['reviewType']): Project => ({ id: 'p', name: 'n', reviewType: t, createdAt: '', updatedAt: '',
  clips: [clip('a'), clip('b'), clip('talk', 14), clip('long', 40)], sections: sectionsFromTemplate(t),
  audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } });
const sec = (p: Project, id: string) => p.sections.find(s => s.sectionId === id)!;

describe('new review types', () => {
  it('lists five review types', () => {
    expect(REVIEW_TYPES).toEqual(['fashion', 'clinic', 'food', 'product', 'lifestyle']);
  });
  it('product template follows the CuteVery structure', () => {
    expect(templateFor('product').map(s => s.id)).toEqual(['hook', 'detail', 'look1', 'look2', 'look3', 'talk', 'outro']);
    const p = project('product');
    expect(sec(p, 'outro').fields.channels).toBe('Shopee\nLazada\nLine OA\nTikTok');
    expect(sec(p, 'look1').presetId).toBe('lookWith');
    expect(sec(p, 'hook').presetId).toBe('productTitle');
  });
  it('lifestyle template is a short titled vlog', () => {
    expect(templateFor('lifestyle').map(s => s.id)).toEqual(['intro', 'hook', 'moments', 'outro']);
    expect(targetSecFor('lifestyle')).toEqual([10, 20]);
  });
  it('length target depends on the type', () => {
    expect(targetSecFor('fashion')).toEqual([40, 60]);
    expect(targetSecFor('product')).toEqual([25, 40]);
    const p = project('product');
    sec(p, 'hook').placements = [pl('a')];
    sec(p, 'detail').placements = [pl('a'), pl('b')];
    sec(p, 'look1').placements = [pl('a'), pl('b'), pl('a'), pl('b'), pl('a')];
    sec(p, 'talk').placements = [pl('talk')];
    sec(p, 'outro').placements = [pl('b')];
    const w = buildTimeline(p, c => c.proxyPath).warnings;
    expect(w.some(x => x.startsWith('ยาว'))).toBe(false);
  });
  it('talk shots run the clip’s own length (capped at 20s) at full volume', () => {
    const p = project('product');
    sec(p, 'talk').placements = [pl('talk', { inSec: 2 })];
    let t = buildTimeline(p, c => c.proxyPath);
    expect(t.shots[0]).toMatchObject({ durationInFrames: 360, volume: 1 });
    sec(p, 'talk').placements = [pl('long')];
    t = buildTimeline(p, c => c.proxyPath);
    expect(t.shots[0].durationInFrames).toBe(600);
    sec(p, 'talk').placements = [pl('talk')];
    sec(p, 'look1').placements = [pl('a')];
    t = buildTimeline(p, c => c.proxyPath);
    expect(t.shots.find(s => s.clipId === 'a')!.volume).toBeUndefined();
  });
  it('look shots in product reviews are quick (1s each)', () => {
    const p = project('product');
    sec(p, 'look1').placements = [pl('a'), pl('b'), pl('a')];
    expect(buildTimeline(p, c => c.proxyPath).shots.map(s => s.durationInFrames)).toEqual([30, 30, 30]);
  });
  it('every preset and transition used by any template exists', () => {
    for (const id of allPresetIds()) expect(PRESET_IDS).toContain(id);
    for (const id of allTransitionIds()) expect(Object.keys(TRANSITIONS)).toContain(id);
  });
});

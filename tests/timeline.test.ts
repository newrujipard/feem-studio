import { describe, it, expect } from 'vitest';
import { templateFor } from '../src/shared/templates';
import { buildTimeline, FPS } from '../src/shared/timeline';
import { sectionsFromTemplate } from '../src/shared/templates';
import type { Clip, Project, Placement } from '../src/shared/types';

const clip = (id: string, durationSec = 10, kind: 'video' | 'still' = 'video'): Clip => ({
  id, sourceName: `${id}.mov`, kind, durationSec, width: 1080, height: 1920,
  normalizedPath: `/m/${id}.mp4`, proxyPath: `/m/${id}-p.mp4`, thumbPath: `/m/${id}.jpg`,
});
const place = (clipId: string, extra: Partial<Placement> = {}): Placement => ({ clipId, inSec: 0, outSec: null, mirror: false, ...extra });

function project(type: Project['reviewType'] = 'fashion'): Project {
  return {
    id: 'p', name: 'n', reviewType: type, createdAt: '', updatedAt: '',
    clips: [clip('a'), clip('b'), clip('c'), clip('short', 1.0), clip('s', 1.5, 'still')],
    sections: sectionsFromTemplate(type), audio: { keepOriginal: true, volume: 0.3 },
    style: { bodyFont: 'Mali', accent: '#F7B8CF' },
  };
}
const sec = (p: Project, id: string) => p.sections.find(s => s.sectionId === id)!;
const src = (c: Clip) => c.proxyPath;

describe('templates', () => {
  it('fashion template has exact section ids', () => {
    expect(templateFor('fashion').map(s => s.id)).toEqual(['intro', 'hook', 'tour', 'greet', 'look1', 'look2', 'look3', 'pros', 'popup', 'outro']);
    expect(templateFor('clinic').map(s => s.id)).toEqual(['hook', 'place', 'item', 'tips', 'price', 'outro']);
    expect(templateFor('food').map(s => s.id)).toEqual(['hook', 'dish1', 'dish2', 'dish3', 'dish4', 'outro']);
  });
  it('sections start with template defaults', () => {
    const p = project();
    expect(sec(p, 'intro').enabled).toBe(false);
    expect(sec(p, 'hook').fields.text).toBe('หาชุดสวยไป Event');
    expect(sec(p, 'look1').presetId).toBe('lookLabel');
  });
});

describe('buildTimeline', () => {
  it('hook shots are 38 frames', () => {
    const p = project();
    sec(p, 'hook').placements = [place('a'), place('b')];
    const t = buildTimeline(p, src);
    expect(FPS).toBe(30);
    expect(t.shots.map(s => s.durationInFrames)).toEqual([38, 38]);
    expect(t.shots[1].fromFrame).toBe(38);
    expect(t.durationInFrames).toBe(76);
    expect(t.shots[0].src).toBe('/m/a-p.mp4');
  });

  it('look section of 3 shots splits 7.5s', () => {
    const p = project();
    sec(p, 'look1').placements = [place('a'), place('b'), place('c')];
    const t = buildTimeline(p, src);
    expect(t.shots.map(s => s.durationInFrames)).toEqual([75, 75, 75]);
    sec(p, 'look1').placements = [place('a'), place('b')];
    expect(buildTimeline(p, src).shots.map(s => s.durationInFrames)).toEqual([90, 90]); // capped at maxShot 3s
  });

  it('skips empty sections', () => {
    const p = project();
    sec(p, 'hook').placements = [place('a')];
    sec(p, 'look1').placements = [place('b')];
    sec(p, 'outro').placements = [place('c')];
    const t = buildTimeline(p, src);
    expect(t.overlays.map(o => o.sectionId)).toEqual(['hook', 'look1', 'outro']);
    expect(t.transitions.map(x => x.id)).toEqual(['phoneSwipe', 'igPost']);
    expect(t.durationInFrames).toBe(38 + 90 + 60);
    expect(t.shots.reduce((a, s) => a + s.durationInFrames, 0)).toBe(t.durationInFrames);
  });

  it('transitions are centred on the cut and add no length', () => {
    const p = project();
    sec(p, 'hook').placements = [place('a')];
    sec(p, 'tour').placements = [place('b')];
    const t = buildTimeline(p, src);
    expect(t.transitions).toEqual([{ id: 'igPost', atFrame: 38 - 7, durationInFrames: 15 }]);
    expect(t.durationInFrames).toBe(38 + 45);
  });

  it('short clip uses real length', () => {
    const p = project();
    sec(p, 'tour').placements = [place('short')];
    expect(buildTimeline(p, src).shots[0].durationInFrames).toBe(30);
    sec(p, 'tour').placements = [place('a', { inSec: 9.5 })];
    const s = buildTimeline(p, src).shots[0];
    expect(s.durationInFrames).toBe(15);
    expect(s.trimStartFrame).toBe(285);
  });

  it('stills take the section default length', () => {
    const p = project();
    sec(p, 'look1').placements = [place('s')];
    expect(buildTimeline(p, src).shots[0]).toMatchObject({ durationInFrames: 90, kind: 'still' });
  });

  it('user trim overrides default', () => {
    const p = project();
    sec(p, 'hook').placements = [place('a', { inSec: 2, outSec: 4.5, mirror: true })];
    const s = buildTimeline(p, src).shots[0];
    expect(s).toMatchObject({ durationInFrames: 75, trimStartFrame: 60, mirror: true });
  });

  it('look labels renumber when look2 disabled', () => {
    const p = project();
    sec(p, 'look1').placements = [place('a')];
    sec(p, 'look2').placements = [place('b')];
    sec(p, 'look2').enabled = false;
    sec(p, 'look3').placements = [place('c')];
    const t = buildTimeline(p, src);
    expect(t.overlays.filter(o => o.presetId === 'lookLabel').map(o => [o.sectionId, o.index])).toEqual([['look1', 1], ['look3', 2]]);
  });

  it('warns when under 40s', () => {
    const p = project();
    sec(p, 'hook').placements = [place('a')];
    expect(buildTimeline(p, src).warnings).toContain('ยาว 1.3 วิ (เป้า 40–60)');
  });

  it('warns missing brand', () => {
    const p = project();
    sec(p, 'look1').placements = [place('a')];
    expect(buildTimeline(p, src).warnings).toContain('ลุค 1 ยังไม่ใส่แบรนด์');
    sec(p, 'look1').fields.brand = 'Fig & Tonka';
    expect(buildTimeline(p, src).warnings).not.toContain('ลุค 1 ยังไม่ใส่แบรนด์');
  });

  it('ignores placements of clips no longer in the project', () => {
    const p = project();
    sec(p, 'hook').placements = [place('gone'), place('a')];
    expect(buildTimeline(p, src).shots.map(s => s.clipId)).toEqual(['a']);
    expect(buildTimeline(p, src).shots[0]).toMatchObject({ sectionId: 'hook', index: 1 });
  });

  it('food dishes flash white between every dish shot', () => {
    const p = project('food');
    sec(p, 'dish1').placements = [place('a'), place('b')];
    const t = buildTimeline(p, src);
    expect(t.transitions.map(x => [x.id, x.atFrame])).toEqual([['whiteFlash', 60 - 7]]);
  });
});

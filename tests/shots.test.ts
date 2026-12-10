import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureFixtures } from './helpers';
import { buildTimeline } from '../src/shared/timeline';
import { sectionsFromTemplate } from '../src/shared/templates';
import type { Clip, Project } from '../src/shared/types';

let imp: typeof import('../src/server/importer');
let shots: typeof import('../src/server/shots');
let clip: Clip;

beforeAll(async () => {
  process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-shots-'));
  const multi = join(ensureFixtures(), 'multi');
  imp = await import('../src/server/importer');
  shots = await import('../src/server/shots');
  clip = (await imp.importFolder('p', multi)).clips[0];
});

describe('shot splitting', () => {
  it('finds the cuts inside a long clip at import', () => {
    expect(clip.segments!.map(s => [Math.round(s.inSec * 2) / 2, Math.round(s.outSec * 2) / 2])).toEqual([[0, 2], [2, 4.5], [4.5, 7.5]]);
    for (const s of clip.segments!) expect(existsSync(s.thumbPath)).toBe(true);
  });
  it('merges cuts closer than 1s and leaves single-shot clips unsplit', () => {
    expect(shots.segmentsFromCuts([0.4, 3, 3.5, 8], 10)).toEqual([[0, 3], [3, 8], [8, 10]]);
    expect(shots.segmentsFromCuts([], 12)).toEqual([[0, 12]]);
  });
  it('builds a 1-frame-per-second filmstrip sprite', async () => {
    const s = await shots.filmstrip('p', clip);
    expect(s).toMatchObject({ cols: 10, count: 8, tileW: 72, tileH: 128 });
    expect(existsSync(s.path)).toBe(true);
  });
  it('a placed segment never runs past its own end', () => {
    const p: Project = { id: 'p', name: 'n', reviewType: 'fashion', createdAt: '', updatedAt: '', clips: [clip], sections: sectionsFromTemplate('fashion'),
      audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' } };
    p.sections.find(s => s.sectionId === 'look1')!.placements = [{ clipId: clip.id, inSec: 0, outSec: null, mirror: false, limitSec: 2 }];
    expect(buildTimeline(p, c => c.proxyPath).shots[0].durationInFrames).toBe(60);
  });
});

import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { ensureFixtures } from './helpers';
import { analyzeClip } from '../src/server/analysis';
import type { Clip } from '../src/shared/types';

const F = ensureFixtures();
const clip = (file: string, durationSec: number, segments?: Clip['segments']): Clip => ({ id: file, sourceName: file, kind: 'video', durationSec, width: 1080, height: 1920,
  normalizedPath: join(F, file), proxyPath: join(F, file), thumbPath: '', segments });

describe('analyzeClip', () => {
  it('measures each scene of a multi-shot clip: different colours, sharp test patterns', async () => {
    const c = await analyzeClip(clip('multi/multishot.mp4', 7.5, [
      { inSec: 0, outSec: 2, thumbPath: '' }, { inSec: 2, outSec: 4.5, thumbPath: '' }, { inSec: 4.5, outSec: 7.5, thumbPath: '' }]));
    expect(c.map(x => [x.inSec, x.outSec])).toEqual([[0, 2], [2, 4.5], [4.5, 7.5]]);
    const d = (a: number[], b: number[]) => Math.hypot(...a.map((v, i) => v - b[i]));
    expect(d(c[0].color, c[1].color)).toBeGreaterThan(20);
    expect(d(c[1].color, c[2].color)).toBeGreaterThan(20);
    for (const x of c) { expect(x.sharp).toBeGreaterThan(1); expect(x.loud).toBeLessThanOrEqual(-89); }
  });
  it('hears the audio of a clip with sound', async () => {
    const c = await analyzeClip(clip('h264-4s.mp4', 4));
    expect(c).toHaveLength(1);
    expect(c[0].loud).toBeGreaterThan(-30);
    expect(c[0].clipId).toBe('h264-4s.mp4');
  });
});

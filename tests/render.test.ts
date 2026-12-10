import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { getBundle, browserExecutable } from '../src/server/bundle';
import { RENDER_OPTS } from '../src/server/render';
import { ensureFixtures, ffprobeJson, serveDir } from './helpers';
import type { Timeline } from '../src/shared/timeline';

let srv: Awaited<ReturnType<typeof serveDir>>;
beforeAll(async () => { srv = await serveDir(ensureFixtures()); });
afterAll(() => srv.server.close());

describe('FeemReel', () => {
  it('renders a 6s fixture timeline to 1080x1920 30fps h264', async () => {
    const timeline: Timeline = {
      durationInFrames: 180,
      shots: [
        { clipId: 'v', src: `${srv.url}/h264-4s.mp4`, fromFrame: 0, durationInFrames: 90, trimStartFrame: 15, mirror: true, kind: 'video' },
        { clipId: 's', src: `${srv.url}/photo.jpg`, fromFrame: 90, durationInFrames: 90, trimStartFrame: 0, mirror: false, kind: 'still' },
      ],
      overlays: [
        { sectionId: 'hook', presetId: 'hookBox', fields: { text: 'หาชุดสวยไป Event' }, fromFrame: 0, durationInFrames: 90, index: 1 },
        { sectionId: 'look1', presetId: 'lookLabel', fields: { brand: 'Fig & Tonka' }, fromFrame: 90, durationInFrames: 90, index: 1 },
      ],
      transitions: [{ id: 'igPost', atFrame: 83, durationInFrames: 15 }],
      warnings: [], audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' },
    };
    const serveUrl = await getBundle();
    const inputProps = { timeline };
    const composition = await selectComposition({ serveUrl, id: 'FeemReel', inputProps, browserExecutable: browserExecutable() });
    const out = join(__dirname, 'out', 'reel.mp4');
    mkdirSync(join(__dirname, 'out'), { recursive: true });
    await renderMedia({ serveUrl, composition, inputProps, ...RENDER_OPTS, outputLocation: out, browserExecutable: browserExecutable(), concurrency: 2 });
    const j = ffprobeJson(out);
    const v = j.streams.find((s: any) => s.codec_type === 'video');
    expect([v.codec_name, v.width, v.height, v.r_frame_rate]).toEqual(['h264', 1080, 1920, '30/1']);
    expect([v.color_space, v.color_primaries, v.color_transfer]).toEqual(['bt709', 'bt709', 'bt709']);
    expect(Number(j.format.duration)).toBeGreaterThan(5.9);
    expect(Number(j.format.duration)).toBeLessThan(6.1);
    expect(j.streams.some((s: any) => s.codec_type === 'audio')).toBe(true);
  }, 600000);
});

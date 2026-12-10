import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { getBundle, browserExecutable } from '../src/server/bundle';
import { RENDER_OPTS } from '../src/server/render';
import { mediaBaseUrl } from '../src/server/mediaServer';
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

  it('renders the new heart and PiP transitions with a full-volume talk shot', async () => {
    const shot = (from: number, src: string, extra = {}) => ({ clipId: src, src: `${srv.url}/${src}`, fromFrame: from, durationInFrames: 45, trimStartFrame: 0, mirror: false, kind: 'video' as const, ...extra });
    const timeline: Timeline = {
      durationInFrames: 135,
      shots: [shot(0, 'h264-4s.mp4'), shot(45, 'hevc60.mov'), shot(90, 'h264-4s.mp4', { volume: 1 })],
      overlays: [{ sectionId: 'look1', presetId: 'lookWith', fields: { with: 'With jeans' }, fromFrame: 45, durationInFrames: 45, index: 1 },
        { sectionId: 'talk', presetId: 'neonFrame', fields: { brand: 'TOOGTONS' }, fromFrame: 90, durationInFrames: 45, index: 1 }],
      transitions: [{ id: 'heartWipe', atFrame: 38, durationInFrames: 15 }, { id: 'pipCursor', atFrame: 83, durationInFrames: 15 }],
      warnings: [], audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' },
    };
    const serveUrl = await getBundle();
    const inputProps = { timeline };
    const composition = await selectComposition({ serveUrl, id: 'FeemReel', inputProps, browserExecutable: browserExecutable() });
    const out = join(__dirname, 'out', 'reel-product.mp4');
    await renderMedia({ serveUrl, composition, inputProps, ...RENDER_OPTS, outputLocation: out, browserExecutable: browserExecutable(), concurrency: 2 });
    expect(Number(ffprobeJson(out).format.duration)).toBeCloseTo(4.5, 0);
  }, 600000);

  it('renders the editing tools: 2× speed, freeze frame, zoom + colour, free text in a user font', async () => {
    const fontsDir = join(__dirname, '..', 'assets', 'fonts');
    const fontBase = await mediaBaseUrl(fontsDir); // the app's own private media server
    const shot = (from: number, extra = {}) => ({ clipId: 'a', src: `${srv.url}/h264-4s.mp4`, fromFrame: from, durationInFrames: 30, trimStartFrame: 15, mirror: false, kind: 'video' as const, ...extra });
    const timeline: Timeline = {
      durationInFrames: 90,
      shots: [shot(0, { playbackRate: 2 }), shot(30, { freeze: true }), shot(60, { look: { scale: 1.5, x: 5, y: -5, brightness: 1.1, contrast: 1, saturation: 0, warmth: 0.6 } })],
      overlays: [], transitions: [], warnings: [], audio: { keepOriginal: true, volume: 0.3 }, style: { bodyFont: 'Mali', accent: '#F7B8CF' },
      fonts: [{ family: 'My Font', src: `${fontBase}/mali-thai-600-normal.woff2` }],
      texts: [{ id: 't1', text: 'ลด 50%', font: 'My Font', size: 96, color: '#FFFFFF', style: 'outline', x: 50, y: 30, fromFrame: 10, durationInFrames: 60 }],
    };
    const serveUrl = await getBundle();
    const inputProps = { timeline };
    const composition = await selectComposition({ serveUrl, id: 'FeemReel', inputProps, browserExecutable: browserExecutable() });
    const out = join(__dirname, 'out', 'reel-tools.mp4');
    const logs: string[] = [];
    await renderMedia({ serveUrl, composition, inputProps, ...RENDER_OPTS, outputLocation: out, browserExecutable: browserExecutable(), concurrency: 2,
      onBrowserLog: l => logs.push(l.text) });
    expect(logs.filter(l => /error/i.test(l))).toEqual([]); // the user font really loaded
    expect(Number(ffprobeJson(out).format.duration)).toBeCloseTo(3, 0);
    // the frozen part does not move: two frames 0.5 s apart inside it are the same picture
    const frameAt = (t: number) => execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', out, '-frames:v', '1', '-vf', 'scale=54:96', '-f', 'rawvideo', '-pix_fmt', 'gray', '-']);
    const a = frameAt(1.2), b = frameAt(1.7);
    const diff = a.reduce((d, v, i) => d + Math.abs(v - b[i]), 0) / a.length;
    expect(diff).toBeLessThan(3);
  }, 600000);
});

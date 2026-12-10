import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensureFixtures, videoStream, meanLuma } from './helpers';

let imp: typeof import('../src/server/importer');
let ff: typeof import('../src/server/ffmpeg');
let folder: string;
let result: Awaited<ReturnType<typeof imp.importFolder>>;

beforeAll(async () => {
  process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-imp-'));
  folder = ensureFixtures();
  imp = await import('../src/server/importer');
  ff = await import('../src/server/ffmpeg');
  result = await imp.importFolder('p1', folder);
});

const clip = (name: string) => result.clips.find(c => c.sourceName === name)!;

describe('importer', () => {
  it('classifies folder entries', () => {
    const c = imp.classifyEntries(['a.MOV', 'b.mp4', 'c.m4v', 'd.JPG', 'e.png', 'f.heic', 'IMG_0001.AAE', '.DS_Store', 'g.txt']);
    expect(c.videos).toEqual(['a.MOV', 'b.mp4', 'c.m4v']);
    expect(c.stills).toEqual(['d.JPG', 'e.png', 'f.heic']);
    expect(c.ignored).toEqual(['IMG_0001.AAE', '.DS_Store', 'g.txt']);
    expect(result.ignored.sort()).toEqual(['.DS_Store', 'IMG_0001.AAE']);
    expect(result.clips.map(c => c.sourceName).sort()).toEqual(['h264-4s.mp4', 'hdr.mov', 'hevc60.mov', 'landscape.mp4', 'photo.jpg']);
  });

  it('normalizes 60fps HEVC to 1080x1920 30fps h264', () => {
    const c = clip('hevc60.mov');
    expect(c.kind).toBe('video');
    expect(c.durationSec).toBeCloseTo(3, 1);
    const v = videoStream(c.normalizedPath);
    expect([v.codec_name, v.width, v.height, v.r_frame_rate, v.pix_fmt]).toEqual(['h264', 1080, 1920, '30/1', 'yuv420p']);
    const p = videoStream(c.proxyPath);
    expect([p.width, p.height]).toEqual([540, 960]);
    expect(existsSync(c.thumbPath)).toBe(true);
  });

  it('crops landscape to 9:16', () => {
    const v = videoStream(clip('landscape.mp4').normalizedPath);
    expect([v.width, v.height]).toEqual([1080, 1920]);
  });

  it('normalizes HDR to SDR', async () => {
    expect((await ff.probe(join(folder, 'hdr.mov'))).isHdr).toBe(true);
    const out = clip('hdr.mov').normalizedPath;
    expect(videoStream(out).color_transfer).toBe('bt709');
    const l = meanLuma(out);
    expect(l).toBeGreaterThan(40);
    expect(l).toBeLessThan(200);
  });

  it('turns photos into 1.5s stills', () => {
    const c = clip('photo.jpg');
    expect(c.kind).toBe('still');
    expect(c.durationSec).toBe(1.5);
    expect([c.width, c.height]).toEqual([1080, 1920]);
    expect(existsSync(c.normalizedPath)).toBe(true);
  });

  it('re-import uses cache', async () => {
    const before = ff.ffmpegRunCount();
    const again = await imp.importFolder('p1', folder);
    expect(ff.ffmpegRunCount()).toBe(before);
    expect(again.clips.map(c => c.id).sort()).toEqual(result.clips.map(c => c.id).sort());
  });
});

describe('importer without zscale', () => {
  it('still converts HDR to bt709 when ffmpeg lacks zscale', async () => {
    process.env.FEEM_NO_ZSCALE = '1';
    process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-imp2-'));
    try {
      expect(await imp.hdrFilter()).not.toContain('zscale');
      const r = await imp.importFolder('p2', folder);
      const out = r.clips.find(c => c.sourceName === 'hdr.mov')!.normalizedPath;
      expect(videoStream(out).color_transfer).toBe('bt709');
      const l = meanLuma(out);
      expect(l).toBeGreaterThan(40);
      expect(l).toBeLessThan(200);
      expect(r.clips.find(c => c.sourceName === 'hdr.mov')!.warning).toMatch(/HDR/);
      expect(r.clips.find(c => c.sourceName === 'landscape.mp4')!.warning).toBeUndefined();
    } finally { delete process.env.FEEM_NO_ZSCALE; }
  }, 120000);
});

describe('encoder choice', () => {
  it('uses the Mac hardware encoder when available', () => {
    const a = imp.encoderArgs('master', 'darwin', true);
    expect(a).toContain('h264_videotoolbox');
    expect(a).not.toContain('libx264');
    expect(imp.encoderArgs('proxy', 'darwin', true)).toContain('h264_videotoolbox');
  });
  it('falls back to libx264 elsewhere or when videotoolbox is missing', () => {
    expect(imp.encoderArgs('master', 'linux', true)).toContain('libx264');
    expect(imp.encoderArgs('master', 'darwin', false)).toContain('libx264');
  });
});

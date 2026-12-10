import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, stat, writeFile, access } from 'node:fs/promises';
import { platform } from 'node:os';
import { extname, join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import type { Clip } from '../shared/types';
import { mediaDir } from './paths';
import { ffmpeg, hasEncoder, hasFilter, probe } from './ffmpeg';
import { splitClip } from './shots';
import { analyzeClip } from './analysis';

const VIDEO = ['.mov', '.mp4', '.m4v'];
const STILL = ['.jpg', '.jpeg', '.png', '.heic'];
export const STILL_SEC = 1.5;

const COVER = 'scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920';
const HDR_TO_SDR = 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable,zscale=t=bt709:m=bt709:r=tv,format=yuv420p';
/** Last resort when ffmpeg lacks zimg: matrix conversion only. No tone-mapping or gamut mapping, so HLG clips look flat/desaturated; such clips carry a warning. */
const HDR_FALLBACK = 'scale=in_color_matrix=bt2020:out_color_matrix=bt709:in_range=tv:out_range=tv,format=yuv420p';

let zscale: Promise<boolean> | null = null;
export async function hdrFilter(): Promise<string> {
  if (process.env.FEEM_NO_ZSCALE) return HDR_FALLBACK;
  zscale ??= hasFilter('zscale');
  return (await zscale) ? HDR_TO_SDR : HDR_FALLBACK;
}
const BT709 = ['-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709'];

export function classifyEntries(names: string[]): { videos: string[]; stills: string[]; ignored: string[] } {
  const videos: string[] = [], stills: string[] = [], ignored: string[] = [];
  for (const n of names) {
    const ext = extname(n).toLowerCase();
    if (n.startsWith('.')) ignored.push(n);
    else if (VIDEO.includes(ext)) videos.push(n);
    else if (STILL.includes(ext)) stills.push(n);
    else ignored.push(n);
  }
  return { videos, stills, ignored };
}

/** Video encoder flags: Apple's hardware H.264 encoder on Macs (much faster), libx264 elsewhere. */
export function encoderArgs(kind: 'master' | 'proxy', os: string = platform(), hasVideoToolbox = false): string[] {
  if (os === 'darwin' && hasVideoToolbox) {
    return ['-c:v', 'h264_videotoolbox', '-b:v', kind === 'master' ? '16M' : '2M', '-profile:v', 'high', '-allow_sw', '1'];
  }
  return ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', kind === 'master' ? '18' : '30'];
}
let vt: Promise<boolean> | null = null;
const videoEncoder = async (kind: 'master' | 'proxy') => {
  vt ??= platform() === 'darwin' ? hasEncoder('h264_videotoolbox') : Promise.resolve(false);
  return encoderArgs(kind, platform(), await vt);
};

const exists = (p: string) => access(p).then(() => true, () => false);

async function importVideo(src: string, dir: string): Promise<Omit<Clip, 'id' | 'sourceName'>> {
  const info = await probe(src);
  const normalizedPath = join(dir, 'normalized.mp4');
  const proxyPath = join(dir, 'proxy.mp4');
  const thumbPath = join(dir, 'thumb.jpg');
  const hdr = info.isHdr ? await hdrFilter() : null;
  const vf = [hdr ?? 'format=yuv420p', COVER, 'fps=30', 'setsar=1'].join(',');
  const audio = info.hasAudio ? ['-c:a', 'aac', '-b:a', '160k', '-ar', '48000'] : ['-an'];
  await ffmpeg(['-i', src, '-vf', vf, ...(await videoEncoder('master')), '-pix_fmt', 'yuv420p',
    ...BT709, ...audio, '-movflags', '+faststart', normalizedPath]);
  await ffmpeg(['-i', normalizedPath, '-vf', 'scale=540:960', ...(await videoEncoder('proxy')), '-pix_fmt', 'yuv420p',
    '-g', '15', ...audio, '-movflags', '+faststart', proxyPath]);
  const t = Math.min(0.5, info.durationSec / 2);
  await ffmpeg(['-ss', String(t), '-i', normalizedPath, '-frames:v', '1', '-vf', 'scale=216:384', '-q:v', '4', thumbPath]);
  const out = await probe(normalizedPath);
  const segments = await splitClip(dir, proxyPath, out.durationSec);
  const candidates = await analyzeClip({ id: '', sourceName: '', kind: 'video', durationSec: out.durationSec, width: 1080, height: 1920, normalizedPath, proxyPath, thumbPath, segments });
  const warning = hdr === HDR_FALLBACK ? 'HDR: แปลงสีแบบพื้นฐาน (ffmpeg ไม่มี zscale) สีอาจซีด — ติดตั้ง ffmpeg-full' : undefined;
  return { kind: 'video', durationSec: out.durationSec, width: 1080, height: 1920, normalizedPath, proxyPath, thumbPath, ...(warning ? { warning } : {}), ...(segments ? { segments } : {}), candidates };
}

async function importStill(src: string, dir: string): Promise<Omit<Clip, 'id' | 'sourceName'>> {
  let input = src;
  if (extname(src).toLowerCase() === '.heic' && platform() === 'darwin') {
    input = join(dir, 'source.jpg');
    await promisify(execFile)('sips', ['-s', 'format', 'jpeg', src, '--out', input]);
  }
  const normalizedPath = join(dir, 'normalized.jpg');
  const thumbPath = join(dir, 'thumb.jpg');
  await ffmpeg(['-i', input, '-frames:v', '1', '-vf', COVER, '-q:v', '2', normalizedPath]);
  await ffmpeg(['-i', normalizedPath, '-frames:v', '1', '-vf', 'scale=216:384', '-q:v', '4', thumbPath]);
  const base = { kind: 'still' as const, durationSec: STILL_SEC, width: 1080, height: 1920, normalizedPath, proxyPath: normalizedPath, thumbPath };
  return { ...base, candidates: await analyzeClip({ id: '', sourceName: '', ...base }) };
}

async function importOne(projectId: string, folder: string, name: string, kind: 'video' | 'still'): Promise<Clip> {
  const src = join(folder, name);
  const s = await stat(src);
  const id = createHash('sha1').update(`${src}|${s.size}|${s.mtimeMs}`).digest('hex').slice(0, 16);
  const dir = join(mediaDir(projectId), id);
  const meta = join(dir, 'clip.json');
  if (await exists(meta)) {
    const cached = JSON.parse(await readFile(meta, 'utf8')) as Clip;
    if (await exists(cached.normalizedPath) && await exists(cached.proxyPath)) return cached;
  }
  await mkdir(dir, { recursive: true });
  const body = kind === 'video' ? await importVideo(src, dir) : await importStill(src, dir);
  const clip: Clip = { id, sourceName: name, ...body, ...(body.candidates ? { candidates: body.candidates.map(c => ({ ...c, clipId: id })) } : {}) };
  await writeFile(meta, JSON.stringify(clip, null, 2));
  return clip;
}

export interface ImportHooks { onStart?: (total: number) => void; onClip?: (clip: Clip) => Promise<void> | void }

export async function importFolder(
  projectId: string, folder: string, onProgress?: (done: number, total: number) => void, hooks: ImportHooks = {},
): Promise<{ clips: Clip[]; ignored: string[] }> {
  const entries = (await readdir(folder, { withFileTypes: true })).filter(e => e.isFile()).map(e => e.name).sort();
  const { videos, stills, ignored } = classifyEntries(entries);
  hooks.onStart?.(videos.length + stills.length);
  const jobs: [string, 'video' | 'still'][] = [...videos.map(v => [v, 'video'] as [string, 'video']), ...stills.map(s => [s, 'still'] as [string, 'still'])];
  const clips: (Clip | null)[] = new Array(jobs.length).fill(null);
  const failed: string[] = [];
  let next = 0, done = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const i = next++;
      const [name, kind] = jobs[i];
      try { clips[i] = await importOne(projectId, folder, name, kind); await hooks.onClip?.(clips[i]!); }
      catch { failed.push(name); }
      onProgress?.(++done, jobs.length);
    }
  };
  await Promise.all([worker(), worker()]);
  return { clips: clips.filter((c): c is Clip => !!c), ignored: [...ignored, ...failed] };
}

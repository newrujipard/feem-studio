import { spawn } from 'node:child_process';

const FFMPEG = () => process.env.FFMPEG_PATH || 'ffmpeg';
const FFPROBE = () => process.env.FFPROBE_PATH || 'ffprobe';

let runs = 0;
/** Number of ffmpeg processes started by this module (used to verify caching). */
export const ffmpegRunCount = (): number => runs;

function run(cmd: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    p.stdout.on('data', d => (out += d));
    p.stderr.on('data', d => (err += d));
    p.on('error', reject);
    p.on('close', code => (code === 0 ? resolve(out) : reject(new Error(`${cmd} failed (${code}): ${err.slice(-800)}`))));
  });
}

export function ffmpeg(args: string[]): Promise<string> {
  runs++;
  return run(FFMPEG(), ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
}

export interface ProbeResult { durationSec: number; width: number; height: number; fps: number; isHdr: boolean; rotation: number; hasAudio: boolean }

export async function probe(path: string): Promise<ProbeResult> {
  const j = JSON.parse(await run(FFPROBE(), ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', path]));
  const v = (j.streams || []).find((s: any) => s.codec_type === 'video');
  if (!v) throw new Error(`no video stream: ${path}`);
  const [n, d] = String(v.avg_frame_rate || v.r_frame_rate || '30/1').split('/').map(Number);
  const rotation = Number((v.side_data_list || []).find((s: any) => 'rotation' in s)?.rotation ?? v.tags?.rotate ?? 0);
  return {
    durationSec: Number(j.format?.duration ?? v.duration ?? 0),
    width: v.width, height: v.height, fps: d ? n / d : n,
    isHdr: ['arib-std-b67', 'smpte2084'].includes(v.color_transfer),
    rotation,
    hasAudio: (j.streams || []).some((s: any) => s.codec_type === 'audio'),
  };
}

/** Whether this ffmpeg build has a given filter (e.g. zscale needs libzimg). */
export async function hasFilter(name: string): Promise<boolean> {
  try { return new RegExp(`\\s${name}\\s`).test(await run(FFMPEG(), ['-hide_banner', '-filters'])); } catch { return false; }
}

/** Whether this ffmpeg build has a given encoder (e.g. h264_videotoolbox on macOS). */
export async function hasEncoder(name: string): Promise<boolean> {
  try { return new RegExp(`\\s${name}\\s`).test(await run(FFMPEG(), ['-hide_banner', '-encoders'])); } catch { return false; }
}

/** Run ffmpeg and collect its stdout as bytes (raw frames). */
export function ffmpegBuffer(args: string[]): Promise<Buffer> {
  runs++;
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG(), ['-hide_banner', '-loglevel', 'error', ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks: Buffer[] = []; let err = '';
    p.stdout.on('data', d => chunks.push(d));
    p.stderr.on('data', d => (err += d));
    p.on('error', reject);
    p.on('close', code => (code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(`ffmpeg failed (${code}): ${err.slice(-500)}`))));
  });
}

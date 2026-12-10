import { readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Clip } from '../shared/types';
import { frameStats, windowsFor, type Candidate } from '../shared/autocut';
import { ffmpegBuffer, ffmpeg, probe } from './ffmpeg';

const FW = 32, FH = 56, FPS = 2;

/** Loudness (dB) of each half second of a clip's audio; empty when it has no sound. */
async function halfSecondLoudness(path: string): Promise<number[]> {
  if (!(await probe(path)).hasAudio) return [];
  const out = join(tmpdir(), `loud-${randomUUID()}.txt`);
  try {
    await ffmpeg(['-i', path, '-vn', '-af', `aresample=8000,asetnsamples=4000,astats=metadata=1:reset=1,ametadata=print:key=lavfi.astats.Overall.RMS_level:file=${out}`, '-f', 'null', '-']);
    const txt = await readFile(out, 'utf8').catch(() => '');
    return [...txt.matchAll(/RMS_level=(-?[\d.]+|-inf)/g)].map(m => (m[1] === '-inf' ? -90 : Math.max(-90, Number(m[1]))));
  } finally { await rm(out, { force: true }); }
}

/** Candidate shots of a clip with colour, sharpness, shake and loudness, read from its small proxy at 2 frames a second. */
export async function analyzeClip(clip: Clip): Promise<Candidate[]> {
  if (clip.kind === 'still') {
    const one = await ffmpegBuffer(['-i', clip.normalizedPath, '-frames:v', '1', '-vf', `scale=${FW}:${FH}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
    const st = frameStats(one, FW, FH);
    return [{ clipId: clip.id, inSec: 0, outSec: clip.durationSec, color: st.color, sharp: st.sharp, motion: 0, loud: -90, dom: st.dom }];
  }
  const raw = await ffmpegBuffer(['-i', clip.proxyPath, '-an', '-vf', `fps=${FPS},scale=${FW}:${FH}:flags=area`, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']);
  const size = FW * FH * 3;
  const frames = Array.from({ length: Math.floor(raw.length / size) }, (_, i) => raw.subarray(i * size, (i + 1) * size));
  const stats = frames.map(f => frameStats(f, FW, FH));
  const motion = frames.map((f, i) => { if (!i) return 0; let s = 0; const p = frames[i - 1]; for (let j = 0; j < size; j++) s += Math.abs(f[j] - p[j]); return s / size; });
  const loud = await halfSecondLoudness(clip.proxyPath);
  return windowsFor(clip.segments, clip.durationSec).map(([a, b]) => {
    const idx = stats.map((_, i) => i).filter(i => i / FPS >= a && i / FPS < b);
    const pick = idx.length ? idx : [Math.min(stats.length - 1, Math.floor(a * FPS))].filter(i => i >= 0);
    const mean = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);
    const l = loud.filter((_, i) => i / 2 >= a && i / 2 < b);
    return {
      clipId: clip.id, inSec: a, outSec: b,
      color: [0, 1, 2].map(k => mean(pick.map(i => stats[i].color[k]))) as [number, number, number],
      sharp: mean(pick.map(i => stats[i].sharp)), motion: mean(pick.slice(1).map(i => motion[i])),
      loud: l.length ? mean(l) : -90,
      dom: mean(pick.map(i => stats[i].dom)),
    };
  });
}

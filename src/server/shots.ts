import { readFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { Clip, Segment } from '../shared/types';
import { ffmpeg } from './ffmpeg';

export const MIN_SHOT_SEC = 1;
export const SCENE_THRESHOLD = 0.3;
const exists = (p: string) => access(p).then(() => true, () => false);

/** Cut times (seconds) where the picture changes, found with ffmpeg's scene score on the small proxy. */
export async function detectCuts(videoPath: string): Promise<number[]> {
  const out = join(dirname(videoPath), 'cuts.txt');
  await ffmpeg(['-i', videoPath, '-an', '-vf', `select='gt(scene,${SCENE_THRESHOLD})',metadata=print:file=${out.replace(/([\\:'])/g, '\\$1')}`, '-f', 'null', '-']);
  const txt = await readFile(out, 'utf8').catch(() => '');
  return [...txt.matchAll(/pts_time:([\d.]+)/g)].map(m => Number(m[1]));
}

/** Turn cut times into [in, out] shots; cuts closer than MIN_SHOT_SEC to the previous boundary or the end are dropped. */
export function segmentsFromCuts(cuts: number[], durationSec: number, min = MIN_SHOT_SEC): [number, number][] {
  const bounds = [0];
  for (const c of [...cuts].sort((a, b) => a - b)) if (c - bounds.at(-1)! >= min && durationSec - c >= min) bounds.push(c);
  bounds.push(durationSec);
  return bounds.slice(0, -1).map((b, i) => [b, bounds[i + 1]]);
}

const round = (x: number) => Math.round(x * 100) / 100;

/** Shots inside a clip with a thumbnail each; undefined when the clip is a single shot. */
export async function splitClip(dir: string, proxyPath: string, durationSec: number): Promise<Segment[] | undefined> {
  const segs = segmentsFromCuts(await detectCuts(proxyPath), durationSec);
  if (segs.length < 2) return undefined;
  const out: Segment[] = [];
  for (const [i, [a, b]] of segs.entries()) {
    const thumbPath = join(dir, `seg-${i}.jpg`);
    await ffmpeg(['-ss', String((a + b) / 2), '-i', proxyPath, '-frames:v', '1', '-vf', 'scale=216:384', '-q:v', '4', thumbPath]);
    out.push({ inSec: round(a), outSec: round(b), thumbPath });
  }
  return out;
}

export interface Filmstrip { path: string; cols: number; count: number; tileW: number; tileH: number }

/** One frame per second of a clip in a single sprite image (10 per row), made once and cached beside the clip. */
export async function filmstrip(_projectId: string, clip: Clip): Promise<Filmstrip> {
  const cols = 10, tileW = 72, tileH = 128;
  const count = Math.max(1, Math.ceil(clip.durationSec));
  const path = join(dirname(clip.proxyPath), 'strip.jpg');
  if (!(await exists(path))) {
    const rows = Math.ceil(count / cols);
    await ffmpeg(['-i', clip.proxyPath, '-an', '-vf', `fps=1,scale=${tileW}:${tileH},tile=${cols}x${rows}`, '-frames:v', '1', '-q:v', '5', path]);
  }
  return { path, cols, count, tileW, tileH };
}

/** A shot Feem picked by hand on the filmstrip: thumbnail at its middle, kept in time order with the others. */
export async function addManualSegment(clip: Clip, inSec: number, outSec: number): Promise<Segment[]> {
  const segs = clip.segments ?? [];
  const thumbPath = join(dirname(clip.proxyPath), `seg-m${Date.now()}.jpg`);
  await ffmpeg(['-ss', String((inSec + outSec) / 2), '-i', clip.proxyPath, '-frames:v', '1', '-vf', 'scale=216:384', '-q:v', '4', thumbPath]);
  return [...segs, { inSec: round(inSec), outSec: round(outSec), thumbPath, manual: true }].sort((a, b) => a.inSec - b.inSec);
}

/** A small still of a clip at second t (rounded to 0.5 s), cached next to the clip. */
export async function frameAt(clip: Clip, t: number): Promise<string> {
  const sec = Math.max(0, Math.min(Math.max(0, clip.durationSec - 0.05), Math.round(t * 2) / 2));
  const path = join(dirname(clip.proxyPath), `frame-${sec.toFixed(1)}.jpg`);
  if (!(await exists(path))) {
    const src = clip.kind === 'still' ? clip.normalizedPath : clip.proxyPath;
    await ffmpeg([...(clip.kind === 'still' ? [] : ['-ss', String(sec)]), '-i', src, '-frames:v', '1', '-vf', 'scale=144:256', '-q:v', '5', path]);
  }
  return path;
}

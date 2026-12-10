import type { Candidate, Placement, Project, Segment } from './types';
import { templateFor, type SectionDef } from './templates';

export type { Candidate } from './types';

export const WINDOW_SEC = 3;
export const TALK_DB = -30;

/** Candidate windows of a clip: its scene segments, or ~3 s slices of a continuous take. */
export function windowsFor(segments: Segment[] | undefined, durationSec: number): [number, number][] {
  if (segments?.length) return segments.map(s => [s.inSec, s.outSec]);
  const out: [number, number][] = [];
  for (let t = 0; t < durationSec; t += WINDOW_SEC) out.push([t, Math.min(durationSec, t + WINDOW_SEC)]);
  if (out.length > 1 && out.at(-1)![1] - out.at(-1)![0] < WINDOW_SEC / 2) { const tail = out.pop()!; out.at(-1)![1] = tail[1]; }
  return out;
}

/** Centre colour and sharpness of one small RGB frame. */
export function frameStats(rgb: Uint8Array, w: number, h: number): { color: [number, number, number]; sharp: number } {
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = Math.floor(h / 4); y < Math.floor((3 * h) / 4); y++)
    for (let x = Math.floor(w / 4); x < Math.floor((3 * w) / 4); x++) { const i = (y * w + x) * 3; r += rgb[i]; g += rgb[i + 1]; b += rgb[i + 2]; n++; }
  const gray = (x: number, y: number) => { const i = (y * w + x) * 3; return 0.299 * rgb[i] + 0.587 * rgb[i + 1] + 0.114 * rgb[i + 2]; };
  let lap = 0, m = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    lap += Math.abs(4 * gray(x, y) - gray(x - 1, y) - gray(x + 1, y) - gray(x, y - 1) - gray(x, y + 1)); m++;
  }
  return { color: [r / n, g / n, b / n], sharp: lap / m };
}

const dist2 = (a: number[], b: number[]) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);

/** Deterministic k-means (farthest-point start): label per point. */
export function kmeans(points: number[][], k: number, iters = 25): number[] {
  if (!points.length || k <= 0) return points.map(() => 0);
  k = Math.min(k, points.length);
  const centers = [points[0]];
  while (centers.length < k) {
    let best = 0, bestD = -1;
    points.forEach((p, i) => { const d = Math.min(...centers.map(c => dist2(p, c))); if (d > bestD) { bestD = d; best = i; } });
    centers.push(points[best]);
  }
  let labels = points.map(() => 0);
  for (let it = 0; it < iters; it++) {
    labels = points.map(p => { let bi = 0; centers.forEach((c, i) => { if (dist2(p, c) < dist2(p, centers[bi])) bi = i; }); return bi; });
    for (let c = 0; c < k; c++) {
      const mine = points.filter((_, i) => labels[i] === c);
      if (mine.length) centers[c] = mine[0].map((_, d) => mine.reduce((s, p) => s + p[d], 0) / mine.length);
    }
  }
  return labels;
}

const quality = (c: Candidate) => c.sharp - 0.5 * c.motion;
const key = (clipId: string, inSec: number) => `${clipId}@${inSec}`;

const DEFAULT_COUNT: Record<string, number> = {
  intro: 1, hook: 3, tour: 4, greet: 1, pros: 3, popup: 1, outro: 2, place: 2, item: 3, tips: 3, price: 1, detail: 2, moments: 8, talk: 1,
};

/** How many shots a section gets: from its voice-over time if the script set one, else Feem's usual pace. */
function shotCount(def: SectionDef, targetSec: number | null | undefined): number {
  const pace = def.shotSec ?? Math.min(def.maxShotSec ?? 3, (def.sectionSec ?? 7.5) / 3);
  if (def.clipLengthMaxSec) return 1;
  if (targetSec) return Math.max(1, Math.round(targetSec / Math.max(pace, 1)));
  return def.group ? Math.max(1, Math.round((def.sectionSec ?? pace * 3) / pace)) : DEFAULT_COUNT[def.id] ?? 2;
}

const toPlacement = (c: Candidate): Placement => ({ clipId: c.clipId, inSec: c.inSec, outSec: null, mirror: false, limitSec: c.outSec });

/**
 * First draft of the reel without AI: group shots by outfit colour (one group per look), take the sharpest,
 * steadiest shots for each part of the structure, the loud take for talking-to-camera. Sections that already
 * have shots are left alone; nothing is used twice.
 */
export function autocut(project: Project, candidates: Candidate[]): Project {
  const defs = new Map(templateFor(project.reviewType).map(d => [d.id, d]));
  const used = new Set(project.sections.flatMap(s => s.placements.map(pl => key(pl.clipId, pl.inSec))));
  const free = (c: Candidate) => !used.has(key(c.clipId, c.inSec));
  const take = (list: Candidate[], n: number): Candidate[] => {
    const picked: Candidate[] = [];
    for (const c of [...list].sort((a, b) => quality(b) - quality(a))) {
      if (picked.length >= n) break;
      if (!free(c)) continue;
      used.add(key(c.clipId, c.inSec)); picked.push(c);
    }
    return picked;
  };
  const hasTalk = project.sections.some(s => s.enabled && defs.get(s.sectionId)?.clipLengthMaxSec);
  const talking = hasTalk ? candidates.filter(c => c.loud > TALK_DB).sort((a, b) => b.loud - a.loud) : [];
  const visual = candidates.filter(c => !talking.includes(c));

  const fill: Record<string, Candidate[]> = {};
  const empty = project.sections.filter(s => s.enabled && s.placements.length === 0);

  // 1. Looks / dishes first (the heart of the reel): one colour group each, biggest group first
  const groups = empty.filter(s => defs.get(s.sectionId)?.group);
  if (groups.length) {
    const pool = visual.filter(free);
    const labels = kmeans(pool.map(c => c.color), groups.length);
    const clusters = Array.from({ length: groups.length }, (_, i) => pool.filter((_, j) => labels[j] === i)).sort((a, b) => b.length - a.length);
    groups.forEach((s, i) => {
      const picked = take(clusters[i] ?? [], shotCount(defs.get(s.sectionId)!, s.targetSec));
      fill[s.sectionId] = picked.sort((a, b) => (a.clipId === b.clipId ? a.inSec - b.inSec : 0));
    });
  }

  // 2. Hook: the sharpest shots of all — may repeat the best look shots, as Feem's own edits do
  const hook = empty.find(s => s.sectionId === 'hook');
  if (hook) {
    const n = shotCount(defs.get('hook')!, hook.targetSec);
    fill.hook = [...visual].sort((a, b) => quality(b) - quality(a)).slice(0, n);
    for (const c of fill.hook) used.add(key(c.clipId, c.inSec));
  }

  // 3. Talking to camera: the loudest take
  for (const s of empty.filter(x => defs.get(x.sectionId)?.clipLengthMaxSec)) fill[s.sectionId] = take(talking.length ? talking : visual, 1);

  // 4. Everything else from what is left
  for (const s of empty) {
    if (fill[s.sectionId] || s.sectionId === 'intro') continue;
    fill[s.sectionId] = take(visual, shotCount(defs.get(s.sectionId)!, s.targetSec));
  }
  const introSec = empty.find(s => s.sectionId === 'intro');
  if (introSec && fill.hook?.length) fill.intro = [fill.hook[0]];

  return { ...project, sections: project.sections.map(s => (fill[s.sectionId]?.length ? { ...s, placements: fill[s.sectionId].map(toPlacement) } : s)) };
}

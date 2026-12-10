import type { Candidate, Placement, Project, SectionState, Segment } from './types';
import { defsFor, type SectionDef } from './templates';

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

/** Centre colour (median), how much of the centre is that one colour, and sharpness of one small RGB frame. */
export function frameStats(rgb: Uint8Array, w: number, h: number): { color: [number, number, number]; sharp: number; dom: number } {
  const px: [number, number, number][] = [];
  for (let y = Math.floor(h / 4); y < Math.floor((3 * h) / 4); y++)
    for (let x = Math.floor(w / 4); x < Math.floor((3 * w) / 4); x++) { const i = (y * w + x) * 3; px.push([rgb[i], rgb[i + 1], rgb[i + 2]]); }
  const med = [0, 1, 2].map(k => px.map(p => p[k]).sort((a, b) => a - b)[px.length >> 1]) as [number, number, number];
  const dom = px.filter(p => Math.hypot(p[0] - med[0], p[1] - med[1], p[2] - med[2]) < 40).length / px.length;
  const gray = (x: number, y: number) => { const i = (y * w + x) * 3; return 0.299 * rgb[i] + 0.587 * rgb[i + 1] + 0.114 * rgb[i + 2]; };
  let lap = 0, m = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    lap += Math.abs(4 * gray(x, y) - gray(x - 1, y) - gray(x + 1, y) - gray(x, y - 1) - gray(x, y + 1)); m++;
  }
  return { color: med, sharp: lap / m, dom };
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

/** An outfit worn on camera: one colour filling the centre, steady. */
const outfitScore = (c: Candidate) => (c.dom ?? 0.5) + 0.002 * c.sharp - 0.01 * c.motion;
/** Shop / scenery: lots of detail and colours (racks, interior). */
const sceneScore = (c: Candidate) => c.sharp * (1.2 - (c.dom ?? 0.5)) - 0.5 * c.motion;
const SCENE_SECTIONS = new Set(['tour', 'pros', 'popup', 'detail', 'place', 'item', 'tips', 'price', 'moments']);
const median = (xs: number[]) => { const v = [...xs].sort((a, b) => a - b); return v.length ? v[v.length >> 1] : 0; };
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
/** a talking take runs on as long as the voice-over needs, not just its 3 s window */
const toTalkPlacement = (c: Candidate): Placement => ({ clipId: c.clipId, inSec: c.inSec, outSec: null, mirror: false });

type Role = 'look' | 'hook' | 'talk' | 'montage' | 'scene' | 'outfit';
/** What kind of shots a part needs: from what it is, then from the script's picture notes for it. */
function roleOf(s: SectionState, def: SectionDef): Role {
  const words = [...(s.notes?.visual ?? []), ...(s.notes?.shots ?? [])].join(' ');
  if (def.clipLengthMaxSec || /พูด|หน้ากล้อง|talk/i.test(words)) return 'talk';
  if (def.group) return 'look';
  if (s.sectionId === 'hook') return 'hook';
  if (/รวมช็อต|โพส|ชุดเต็ม|ลุค|full/i.test(words)) return 'montage';
  if (SCENE_SECTIONS.has(s.sectionId) || /ร้าน|บรรยากาศ|พาชม|ราว|ดีเทล|close|ซูม|สถานที่/i.test(words)) return 'scene';
  return 'outfit';
}

/**
 * First draft of the reel without AI, following the parts the script switched on, in order: group shots by
 * outfit colour (one group per look), the sharpest steadiest outfit shots for the hook and montages, detailed
 * shots for the shop / scenery, the loud take for talking to camera. Sections that already have shots are
 * left alone; outside the hook and montages nothing is used twice.
 */
export function autocut(project: Project, candidates: Candidate[]): Project {
  const defs = defsFor(project);
  const used = new Set(project.sections.flatMap(s => s.placements.map(pl => key(pl.clipId, pl.inSec))));
  const free = (c: Candidate) => !used.has(key(c.clipId, c.inSec));
  const take = (list: Candidate[], n: number, score: (c: Candidate) => number = outfitScore): Candidate[] => {
    const picked: Candidate[] = [];
    for (const c of [...list].sort((a, b) => score(b) - score(a))) {
      if (picked.length >= n) break;
      if (!free(c)) continue;
      used.add(key(c.clipId, c.inSec)); picked.push(c);
    }
    return picked;
  };
  const empty = project.sections.filter(s => s.enabled && s.placements.length === 0 && defs.has(s.sectionId));
  const role = new Map(project.sections.filter(s => defs.has(s.sectionId)).map(s => [s.sectionId, roleOf(s, defs.get(s.sectionId)!)]));
  const hasTalk = project.sections.some(s => s.enabled && role.get(s.sectionId) === 'talk');
  const talking = hasTalk ? candidates.filter(c => c.loud > TALK_DB).sort((a, b) => b.loud - a.loud) : [];
  const sharpMid = median(candidates.map(c => c.sharp));
  const visual = candidates.filter(c => !talking.includes(c) && c.sharp >= 0.4 * sharpMid); // drop blurry ones
  const domMid = median(visual.map(c => c.dom ?? 0.5));
  const outfits = visual.filter(c => (c.dom ?? 0.5) >= domMid); // shots where an outfit fills the frame
  const best = [...(outfits.length ? outfits : visual)].sort((a, b) => outfitScore(b) - outfitScore(a));
  const count = (s: SectionState) => shotCount(defs.get(s.sectionId)!, s.targetSec);

  const fill: Record<string, Placement[]> = {};
  const by = (r: Role) => empty.filter(s => role.get(s.sectionId) === r);

  // 1. Looks / dishes first (the heart of the reel): one colour group each, biggest group first
  const groups = by('look');
  if (groups.length) {
    const pool = (outfits.filter(free).length >= groups.length ? outfits : visual).filter(free);
    const labels = kmeans(pool.map(c => c.color), groups.length);
    const clusters = Array.from({ length: groups.length }, (_, i) => pool.filter((_, j) => labels[j] === i)).sort((a, b) => b.length - a.length);
    groups.forEach((s, i) => {
      const picked = take(clusters[i] ?? [], count(s));
      fill[s.sectionId] = picked.sort((a, b) => (a.clipId === b.clipId ? a.inSec - b.inSec : 0)).map(toPlacement);
    });
  }

  // 2. Hook: the best outfit shots of all — may repeat look shots, as Feem's own edits do
  for (const s of by('hook')) {
    const picked = best.slice(0, count(s));
    for (const c of picked) used.add(key(c.clipId, c.inSec));
    fill[s.sectionId] = picked.map(toPlacement);
  }

  // 3. Talking to camera: the loudest take, running as long as its voice-over
  for (const s of by('talk')) {
    const picked = take(talking.length ? talking : visual, 1);
    fill[s.sectionId] = picked.map(talking.length ? toTalkPlacement : toPlacement);
  }

  // 4. Everything else from what is left, in the script's order
  for (const s of empty) {
    if (fill[s.sectionId] || s.sectionId === 'intro') continue;
    const r = role.get(s.sectionId)!;
    const n = count(s);
    let picked = take(r === 'scene' ? visual : r === 'montage' ? best : visual, n, r === 'scene' ? sceneScore : outfitScore);
    if (r === 'montage' && picked.length < n) // a montage of the best poses may reuse look shots
      picked = [...picked, ...best.filter(c => !picked.includes(c)).slice(0, n - picked.length)];
    fill[s.sectionId] = picked.map(toPlacement);
  }
  const introSec = empty.find(s => s.sectionId === 'intro');
  if (introSec && fill.hook?.length) fill.intro = [fill.hook[0]];

  return { ...project, sections: project.sections.map(s => (fill[s.sectionId]?.length ? { ...s, placements: fill[s.sectionId] } : s)) };
}

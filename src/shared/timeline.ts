import type { Clip, FreeText, Project, ShotLook } from './types';
import { defsFor, targetSecFor, type TransitionId } from './templates';

export const FPS = 30;
export const TRANSITION_FRAMES = 15;
export const MIN_SHOT_SEC = 0.3;

export interface Shot { clipId: string; src: string; fromFrame: number; durationInFrames: number; trimStartFrame: number; mirror: boolean; kind: 'video' | 'still'; volume?: number;
  playbackRate?: number; freeze?: boolean; look?: ShotLook;
  /** where this shot lives in the project (for editing from the timeline) */
  sectionId?: string; index?: number }
export interface Overlay { sectionId: string; presetId: string; fields: Record<string, string>; fromFrame: number; durationInFrames: number; index: number }
export interface TransitionItem { id: TransitionId; atFrame: number; durationInFrames: number }
export interface Timeline {
  durationInFrames: number; shots: Shot[]; overlays: Overlay[]; transitions: TransitionItem[];
  warnings: string[]; audio: Project['audio']; style: Project['style'];
  /** fonts the user added on this Mac (filled in by whoever shows or renders the reel) */
  fonts?: { family: string; src: string }[];
  texts?: (Omit<FreeText, 'fromSec' | 'durSec'> & { fromFrame: number; durationInFrames: number })[];
}

const fr = (sec: number) => Math.round(sec * FPS);

export function buildTimeline(p: Project, srcFor: (c: Clip) => string): Timeline {
  const defs = defsFor(p);
  const clips = new Map(p.clips.map(c => [c.id, c]));
  const shots: Shot[] = [], overlays: Overlay[] = [], transitions: TransitionItem[] = [], warnings: string[] = [];
  const groupCount: Record<string, number> = {};
  let cursor = 0;
  const addTransition = (id: TransitionId | undefined, boundary: number) => {
    if (id && id !== 'cut' && boundary > 0) transitions.push({ id, atFrame: boundary - Math.floor(TRANSITION_FRAMES / 2), durationInFrames: TRANSITION_FRAMES });
  };

  for (const s of p.sections) {
    const def = defs.get(s.sectionId);
    if (!def || !s.enabled) continue;
    const placed = s.placements.filter(pl => clips.has(pl.clipId));
    if (placed.length === 0) continue;

    let perShot = def.shotSec ?? (def.sectionSec ?? 3) / placed.length;
    if (def.maxShotSec) perShot = Math.min(perShot, def.maxShotSec);

    addTransition(placed[0].transition ?? def.transitionIn, cursor);
    const start = cursor;
    // a section timed by its voice-over shares exactly that many frames between its shots
    const target = s.targetSec ? fr(s.targetSec) : null;
    const share = (i: number) => Math.round(((i + 1) * target!) / placed.length) - Math.round((i * target!) / placed.length);
    placed.forEach((pl, i) => {
      const index = s.placements.indexOf(pl);
      const c = clips.get(pl.clipId)!;
      const speed = pl.speed && pl.speed > 0 ? pl.speed : 1;
      // frames the footage can fill at this speed, up to the end of its shot / clip
      const room = () => Math.floor(((Math.min(c.durationSec, pl.limitSec ?? Infinity) - pl.inSec) * FPS) / speed);
      let frames: number;
      if (pl.freeze) frames = fr(pl.freeze);
      else if (pl.outSec != null) frames = fr((pl.outSec - pl.inSec) / speed);
      else if (target) {
        frames = share(i);
        if (c.kind === 'video') frames = Math.min(frames, room());
      } else {
        frames = def.clipLengthMaxSec ? fr(def.clipLengthMaxSec) : fr(perShot);
        if (c.kind === 'video') frames = Math.min(frames, room());
      }
      frames = Math.max(1, frames);
      if (i > 0) addTransition(pl.transition ?? def.transitionBetween, cursor);
      const volume = pl.volume ?? def.volume;
      shots.push({ clipId: c.id, src: srcFor(c), fromFrame: cursor, durationInFrames: frames,
        trimStartFrame: c.kind === 'video' ? fr(pl.inSec) : 0, mirror: pl.mirror, kind: c.kind, ...(volume !== undefined ? { volume } : {}),
        ...(speed !== 1 && !pl.freeze ? { playbackRate: speed } : {}), ...(pl.freeze ? { freeze: true } : {}), ...(pl.look ? { look: pl.look } : {}),
        sectionId: s.sectionId, index });
      cursor += frames;
    });

    const index = def.group ? (groupCount[def.group] = (groupCount[def.group] ?? 0) + 1) : 1;
    overlays.push({ sectionId: s.sectionId, presetId: s.presetId, fields: s.fields, fromFrame: start, durationInFrames: cursor - start, index });

    const label = def.group ? def.label.replace(/\d+$/, String(index)) : def.label;
    for (const field of def.fields) {
      if (field.required && !(s.fields[field.key] ?? '').trim() && s.presetId !== 'none') warnings.push(`${label} ยังไม่ใส่${field.label}`);
    }
  }

  const totalSec = cursor / FPS;
  const [lo, hi] = targetSecFor(p.reviewType);
  if (cursor > 0 && (totalSec < lo || totalSec > hi)) warnings.unshift(`ยาว ${totalSec.toFixed(1)} วิ (เป้า ${lo}–${hi})`);

  const texts = (p.texts ?? []).flatMap(({ fromSec, durSec, ...t }) => {
    const from = fr(fromSec);
    const dur = Math.min(fr(durSec), cursor - from);
    return dur > 0 ? [{ ...t, fromFrame: from, durationInFrames: dur }] : [];
  });
  return { durationInFrames: cursor, shots, overlays, transitions, warnings, audio: p.audio, style: p.style, texts };
}

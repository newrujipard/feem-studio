import type { CSSProperties } from 'react';
import { interpolate, Easing } from 'remotion';
import type { Project } from '../src/shared/types';

export const W = 1080, H = 1920;
export const TEXT_MAX_W = Math.round(W * 0.86);
export const TOP_Y = Math.round(H * 0.13);        // narration band 8–20%
export const LOOK_Y = Math.round(H * 0.65);       // look label band 60–70%
export const INK = '#3B2A31';
export const SHADOW = '0 2px 12px rgba(0,0,0,0.35), 0 1px 3px rgba(0,0,0,0.25)';
export const SERIF = 'Feem Serif';

export type Style = Project['style'];
export interface PresetProps { fields: Record<string, string>; index: number; frame: number; durationInFrames: number; style: Style }

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
/** 0→1 over the first `inF` frames, 1→0 over the last `outF` frames. */
export const inOut = (frame: number, dur: number, inF = 8, outF = 6) =>
  interpolate(frame, [0, inF, Math.max(inF + 1, dur - outF), Math.max(inF + 2, dur)], [0, 1, 1, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
export const rise = (frame: number, from = 24, len = 10) =>
  interpolate(frame, [0, len], [from, 0], { ...clamp, easing: Easing.out(Easing.cubic) });
export const typed = (text: string, frame: number, perFrame = 2) => {
  const g = [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(text)].map(x => x.segment);
  return g.slice(0, Math.max(0, Math.floor(frame * perFrame))).join('');
};

export const textBase = (style: Style, px: number, weight = 500): CSSProperties => ({
  fontFamily: `"${style.bodyFont}", "Mali", sans-serif`, fontSize: px, fontWeight: weight,
  color: 'white', textShadow: SHADOW, lineHeight: 1.35, textAlign: 'center', whiteSpace: 'pre',
});

export const band = (y: number): CSSProperties => ({
  position: 'absolute', left: 0, right: 0, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center',
  transform: 'translateY(-50%)',
});

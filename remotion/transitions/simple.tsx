import React from 'react';
import { bump, type TransitionDef } from './types';

export const WhiteFlash: TransitionDef = {
  layer: () => ({}),
  Decor: ({ p }) => <div style={{ position: 'absolute', inset: 0, background: 'white', opacity: bump(p) }} />,
};

const push = (p: number) => (p < 0.5 ? -p * 2 : (1 - p) * 2) * 38;
export const SlidePush: TransitionDef = {
  backdrop: '#F6E3EA',
  layer: p => ({ transform: `translateX(${push(p)}%)`, filter: `blur(${bump(p) * 6}px)` }),
};

/** Glitch: RGB split + jittered slices around the cut. */
export const PixelGlitch: TransitionDef = {
  layer: p => {
    const k = bump(p) * 14;
    return { filter: `drop-shadow(${k}px 0 0 rgba(255,0,90,0.55)) drop-shadow(${-k}px 0 0 rgba(0,210,255,0.55)) contrast(${1 + bump(p) * 0.3})`,
      transform: `translateX(${Math.sin(p * 60) * k}px)` };
  },
  Decor: ({ p }) => (
    <div style={{ position: 'absolute', inset: 0, opacity: bump(p) }}>
      {[0.18, 0.41, 0.63, 0.82].map((y, i) => (
        <div key={i} style={{ position: 'absolute', left: 0, right: 0, top: `${y * 100}%`, height: 26 + i * 8,
          background: 'rgba(255,255,255,0.18)', transform: `translateX(${Math.sin(p * 40 + i) * 60}px)`, mixBlendMode: 'overlay' }} />
      ))}
    </div>
  ),
};

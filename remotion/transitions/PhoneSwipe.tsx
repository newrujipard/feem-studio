import React from 'react';
import { interpolate } from 'remotion';
import { H, W } from '../style';
import { Finger } from './Cursor';
import { bump, type TransitionDef } from './types';

const S = 0.7;
const slide = (p: number) => (p < 0.5 ? -p * 2 : (1 - p) * 2) * 260;

/** Frame shrinks into a drawn phone; a finger swipes up to the next shot. */
export const PhoneSwipe: TransitionDef = {
  backdrop: '#F6E3EA',
  layer: p => ({ transform: `scale(${1 - (1 - S) * bump(p)}) translateY(${slide(p) * bump(p)}px)`, borderRadius: 60 * bump(p) }),
  Decor: ({ p }) => {
    const o = bump(p), s = 1 - (1 - S) * o;
    const w = W * s, h = H * s;
    const fy = interpolate(p, [0.15, 0.6], [H * 0.82, H * 0.35], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <div style={{ position: 'absolute', inset: 0, opacity: o }}>
        <div style={{ position: 'absolute', left: (W - w) / 2 - 22, top: (H - h) / 2 - 22, width: w + 44, height: h + 44, borderRadius: 84, border: '22px solid #1d1a1c', boxSizing: 'border-box' }} />
        <div style={{ position: 'absolute', left: W / 2 - 90, top: (H - h) / 2 + 6, width: 180, height: 40, borderRadius: 20, background: '#1d1a1c' }} />
        <Finger x={W * 0.56} y={fy} />
      </div>
    );
  },
};

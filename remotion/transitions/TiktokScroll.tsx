import React from 'react';
import { interpolate } from 'remotion';
import { H, W } from '../style';
import { Finger } from './Cursor';
import { bump, type TransitionDef } from './types';

const S = 0.8;
const scroll = (p: number) => (p < 0.5 ? -p * 2 : (1 - p) * 2) * H * 0.35;

/** Short-video feed look (drawn side icons, no logos) with a finger scrolling to the next clip. */
export const TiktokScroll: TransitionDef = {
  backdrop: '#151214',
  layer: p => ({ transform: `scale(${1 - (1 - S) * bump(p)}) translateY(${scroll(p)}px)`, borderRadius: 30 * bump(p) }),
  Decor: ({ p, style }) => {
    const o = bump(p);
    const fy = interpolate(p, [0.1, 0.6], [H * 0.8, H * 0.3], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
    return (
      <div style={{ position: 'absolute', inset: 0, opacity: o }}>
        <div style={{ position: 'absolute', right: W * 0.13, top: H * 0.48, display: 'flex', flexDirection: 'column', gap: 34, alignItems: 'center' }}>
          <div style={{ width: 70, height: 70, borderRadius: 35, background: style.accent, border: '4px solid white' }} />
          {[0, 1, 2].map(i => <div key={i} style={{ width: 56, height: 56, borderRadius: 14, background: 'rgba(255,255,255,0.9)' }} />)}
        </div>
        <div style={{ position: 'absolute', left: W * 0.14, bottom: H * 0.16, width: 300, height: 20, borderRadius: 10, background: 'rgba(255,255,255,0.9)' }} />
        <div style={{ position: 'absolute', left: W * 0.14, bottom: H * 0.16 - 40, width: 420, height: 14, borderRadius: 7, background: 'rgba(255,255,255,0.6)' }} />
        <Finger x={W * 0.45} y={fy} />
      </div>
    );
  },
};

import React from 'react';
import { interpolate } from 'remotion';
import { H, INK, W } from '../style';
import { Cursor } from './Cursor';
import { bump, type TransitionDef } from './types';

const S = 0.74;
const card = (p: number) => {
  const s = 1 - (1 - S) * bump(p);
  return { s, w: W * s, h: H * s, x: (W - W * s) / 2, y: (H - H * s) / 2 };
};

/** Frame shrinks into an Instagram-style post card (drawn, no real logos) and a cursor clicks it. */
export const IgPost: TransitionDef = {
  backdrop: '#F6E3EA',
  layer: p => ({ transform: `scale(${card(p).s})`, borderRadius: 24 * bump(p) }),
  Decor: ({ p, style }) => {
    const c = card(p), o = bump(p);
    const cx = interpolate(p, [0, 0.45], [W * 0.9, W * 0.55], { extrapolateRight: 'clamp' });
    const cy = interpolate(p, [0, 0.45], [H * 0.95, H * 0.55], { extrapolateRight: 'clamp' });
    const press = p > 0.42 && p < 0.55 ? 0.8 : 1;
    return (
      <div style={{ position: 'absolute', inset: 0, opacity: o }}>
        <div style={{ position: 'absolute', left: c.x, top: c.y - 96, width: c.w, height: 84, display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ width: 62, height: 62, borderRadius: 31, background: `linear-gradient(135deg, ${style.accent}, #F2A65A)`, padding: 4 }}>
            <div style={{ width: '100%', height: '100%', borderRadius: 31, background: '#fff' }} />
          </div>
          <div style={{ width: 220, height: 18, borderRadius: 9, background: INK, opacity: 0.7 }} />
        </div>
        <div style={{ position: 'absolute', left: c.x, top: c.y + c.h + 22, display: 'flex', gap: 30 }}>
          {[0, 1, 2].map(i => (
            <svg key={i} width="58" height="58" viewBox="0 0 24 24">
              {i === 0 && <path d="M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z" fill={p > 0.5 ? '#E8476A' : 'none'} stroke={p > 0.5 ? '#E8476A' : INK} strokeWidth="1.8" />}
              {i === 1 && <path d="M20 12a8 8 0 1 1-3.2-6.4L21 4l-1.2 4.5A8 8 0 0 1 20 12z" fill="none" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />}
              {i === 2 && <path d="M3 11l18-7-7 18-2.5-8z" fill="none" stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />}
            </svg>
          ))}
        </div>
        <Cursor x={cx} y={cy} scale={press} />
      </div>
    );
  },
};

import React from 'react';
import { H, W } from '../style';
import { bump, type TransitionDef } from './types';

const COLS = 7, ROWS = 12, CW = W / COLS, RH = H / ROWS;
const HEART = 'M12 21s-8-5.2-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.8-8 11-8 11z';

/** A grid of pink hearts pops in row by row, covers the cut, then pops out. */
export const HeartWipe: TransitionDef = {
  layer: () => ({}),
  Decor: ({ p }) => (
    <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
      {Array.from({ length: ROWS * COLS }, (_, k) => {
        const r = Math.floor(k / COLS), c = k % COLS;
        const delay = (r / ROWS) * 0.35;
        const s = Math.max(0, Math.min(1, bump((p - delay) / (1 - 0.35)) * 1.6));
        const cx = c * CW + CW / 2 + (r % 2 ? CW / 4 : -CW / 4), cy = r * RH + RH / 2;
        return <path key={k} d={HEART} fill="#FF5FA2" transform={`translate(${cx} ${cy}) scale(${s * 4.6}) translate(-12 -12)`} />;
      })}
    </svg>
  ),
};

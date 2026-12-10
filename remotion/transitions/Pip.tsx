import React from 'react';
import { interpolate } from 'remotion';
import { H, W } from '../style';
import type { TransitionDef } from './types';

const SMALL = 0.34;
const grow = (p: number) => (p < 0.5 ? 1 : interpolate(p, [0.5, 0.62, 1], [SMALL, SMALL, 1], { extrapolateRight: 'clamp' }));

/** Pixel-art pointing hand (no emoji), drawn on a 4px grid. */
const HAND = [
  '.....##.......', '....#..#......', '....#..#......', '....#..###....', '....#..#..##..', '.##.#..#..#.#.', '#..##.....#..#',
  '#...#........#', '.#...........#', '..#..........#', '..#.........#.', '...#........#.', '....#......#..', '....########..',
];
const PixelHand: React.FC<{ x: number; y: number; press: boolean }> = ({ x, y, press }) => (
  <svg width="84" height="84" viewBox="0 0 14 14" shapeRendering="crispEdges" style={{ position: 'absolute', left: x, top: y, transform: `scale(${press ? 0.85 : 1})` }}>
    {HAND.flatMap((row, r) => [...row].map((ch, c) => (ch === '#' ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#1d1a1c" /> : null)))}
    <path d="M5 1h2v12H5zM2 6h10v7H2z" fill="white" opacity="0.001" />
  </svg>
);

/** The next look pops up as a small framed card; a pixel hand clicks it and it grows to full screen. */
export const PipCursor: TransitionDef = {
  backdrop: '#F6E3EA',
  layer: p => (p < 0.5 ? { filter: `brightness(${1 - p * 0.4})` } : { transform: `scale(${grow(p)})`, outline: '18px solid white' }),
  Decor: ({ p }) => {
    if (p < 0.5) return null;
    const s = grow(p);
    const cardR = W / 2 + (W * s) / 2, cardB = H / 2 + (H * s) / 2;
    const hx = interpolate(p, [0.5, 0.6], [cardR + 60, cardR - 50], { extrapolateRight: 'clamp' });
    const hy = interpolate(p, [0.5, 0.6], [cardB + 80, cardB - 40], { extrapolateRight: 'clamp' });
    return s < 0.95 ? <PixelHand x={hx} y={hy} press={p > 0.58 && p < 0.66} /> : null;
  },
};

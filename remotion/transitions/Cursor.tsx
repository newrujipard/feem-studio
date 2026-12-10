import React from 'react';
import { INK } from '../style';
export const Cursor: React.FC<{ x: number; y: number; scale?: number }> = ({ x, y, scale = 1 }) => (
  <svg width="72" height="72" viewBox="0 0 24 24" style={{ position: 'absolute', left: x, top: y, transform: `scale(${scale})`, filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.3))' }}>
    <path d="M5 2l14 11-6 1 4 7-3 1-4-7-5 4z" fill="white" stroke={INK} strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
);
/** A drawn fingertip (no emoji) used for swipe transitions. */
export const Finger: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <svg width="130" height="170" viewBox="0 0 26 34" style={{ position: 'absolute', left: x, top: y, filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.3))' }}>
    <path d="M9 3a3 3 0 0 1 6 0v12l5 1c3 .7 4 2.5 3.5 5L22 30a4 4 0 0 1-4 4H11a4 4 0 0 1-3.3-1.8L2 24a2.5 2.5 0 0 1 3.8-3.2L9 23z"
      fill="#FBE3D6" stroke="#B98E7B" strokeWidth="1" />
  </svg>
);

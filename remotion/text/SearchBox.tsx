import React from 'react';
import { interpolate } from 'remotion';
import { band, INK, inOut, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const SearchBox: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const text = fields.text ?? '';
  const doneAt = 4 + Math.ceil(text.length / 1.2);
  const cx = interpolate(frame, [doneAt, doneAt + 8], [50, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const click = frame > doneAt + 8 && frame < doneAt + 12 ? 0.85 : 1;
  return (
    <div style={{ ...band(TOP_Y + 40), opacity: inOut(frame, durationInFrames, 5, 4) }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 18, background: 'white', borderRadius: 999,
        padding: '18px 40px', minWidth: 640, maxWidth: 940, boxShadow: '0 8px 30px rgba(0,0,0,0.2)' }}>
        <svg width="44" height="44" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7" stroke={INK} strokeWidth="2.5" fill="none" /><path d="M15 15l6 6" stroke={INK} strokeWidth="2.5" strokeLinecap="round" /></svg>
        <Fit text={text} px={50} family={style.bodyFont} maxWidth={760} reveal={Math.max(0, frame - 4) * 1.2} style={{ ...textBase(style, 50, 500), color: INK, textShadow: 'none', textAlign: 'left' }} />
        <svg width="56" height="56" viewBox="0 0 24 24" style={{ position: 'absolute', right: 40 - cx, bottom: -34, transform: `scale(${click})` }}>
          <path d="M5 2l14 11-6 1 4 7-3 1-4-7-5 4z" fill="white" stroke={INK} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  );
};

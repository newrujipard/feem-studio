import React from 'react';
import { interpolate } from 'remotion';
import { band, inOut, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const StackLines: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const lines = (fields.lines ?? '').split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const out = inOut(frame, durationInFrames, 1, 6);
  return (
    <div style={{ ...band(TOP_Y + 40), gap: 8, opacity: out }}>
      {lines.map((l, i) => {
        const f = frame - i * 12;
        const a = interpolate(f, [0, 8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        return <div key={i} style={{ opacity: a, transform: `translateY(${(1 - a) * 18}px)` }}><Fit text={l} px={46} family={style.bodyFont} style={textBase(style, 46, 500)} /></div>;
      })}
    </div>
  );
};

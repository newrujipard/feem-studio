import React from 'react';
import { band, inOut, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

/** Shows one line at a time, splitting the section evenly ("Tip 1", "Tip 2"… or "Day 1", "Day 7"). */
export const TipLabel: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const lines = (fields.lines ?? '').split('\n').map(l => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const each = durationInFrames / lines.length;
  const i = Math.min(lines.length - 1, Math.floor(frame / each));
  const local = frame - i * each;
  return (
    <div style={{ ...band(TOP_Y), opacity: inOut(local, each, 6, 4) }}>
      <Fit text={lines[i]} px={60} family={style.bodyFont} weight={700} style={textBase(style, 60, 700)} />
    </div>
  );
};

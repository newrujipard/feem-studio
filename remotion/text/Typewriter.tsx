import React from 'react';
import { band, inOut, textBase, TOP_Y, typed, type PresetProps } from '../style';

export const Typewriter: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const text = fields.text ?? fields.title ?? '';
  if (!text.trim()) return null;
  const shown = typed(text, frame, 1);
  const caret = shown.length < text.length || Math.floor(frame / 8) % 2 === 0;
  return (
    <div style={{ ...band(TOP_Y), opacity: inOut(frame, durationInFrames, 2, 5) }}>
      <div style={textBase(style, 56, 500)}>{shown}<span style={{ opacity: caret ? 1 : 0, color: style.accent }}>|</span></div>
    </div>
  );
};

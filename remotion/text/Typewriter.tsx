import React from 'react';
import { band, inOut, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const Typewriter: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const text = fields.text ?? fields.title ?? '';
  if (!text.trim()) return null;
  const total = [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(text)].length;
  const caret = frame < total || Math.floor(frame / 8) % 2 === 0;
  return (
    <div style={{ ...band(TOP_Y), opacity: inOut(frame, durationInFrames, 2, 5), display: 'flex', flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end' }}>
      <Fit text={text} px={56} family={style.bodyFont} reveal={frame} style={textBase(style, 56, 500)} />
      <span style={{ ...textBase(style, 56, 500), opacity: caret ? 1 : 0, color: style.accent }}>|</span>
    </div>
  );
};

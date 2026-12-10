import React from 'react';
import { band, inOut, rise, SERIF, SHADOW, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const SerifTitle: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  if (!fields.title?.trim()) return null;
  return (
    <div style={{ ...band(TOP_Y + 60), opacity: inOut(frame, durationInFrames, 12, 6), transform: `translateY(calc(-50% + ${rise(frame, 20, 16)}px))` }}>
      <Fit text={fields.title} px={104} family={SERIF} weight={400}
        style={{ fontFamily: `"${SERIF}", serif`, fontStyle: 'italic', color: 'white', textShadow: SHADOW, lineHeight: 1.2, textAlign: 'center', whiteSpace: 'pre', letterSpacing: 1 }} />
      <div style={{ width: 120, height: 3, background: style.accent, marginTop: 14, borderRadius: 2 }} />
    </div>
  );
};

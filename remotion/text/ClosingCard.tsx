import React from 'react';
import { band, H, inOut, rise, textBase, type PresetProps } from '../style';
import { Fit } from './Fit';

export const ClosingCard: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  if (!fields.shop?.trim()) return null;
  return (
    <div style={{ ...band(Math.round(H * 0.74)), opacity: inOut(frame, durationInFrames, 10, 4), transform: `translateY(calc(-50% + ${rise(frame)}px))` }}>
      <div style={{ background: 'rgba(30,20,25,0.55)', borderRadius: 40, padding: '26px 56px', backdropFilter: 'blur(6px)' }}>
        <Fit text={fields.shop} px={60} family={style.bodyFont} weight={600} maxLines={1} maxWidth={820} style={textBase(style, 60, 600)} />
        {fields.branch?.trim() && <Fit text={`📍 ${fields.branch.replace(/^📍\s*/, '')}`} px={38} family={style.bodyFont} weight={400} maxWidth={820} style={{ ...textBase(style, 38, 400), marginTop: 6 }} />}
      </div>
    </div>
  );
};

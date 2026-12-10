import React from 'react';
import { band, inOut, rise, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const PlaceTitle: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  if (!fields.name?.trim()) return null;
  return (
    <div style={{ ...band(TOP_Y + 20), opacity: inOut(frame, durationInFrames), transform: `translateY(calc(-50% + ${rise(frame)}px))` }}>
      <Fit text={fields.name} px={78} family={style.bodyFont} weight={700} style={{ ...textBase(style, 78, 700), textShadow: '0 4px 0 rgba(0,0,0,0.25), 0 6px 18px rgba(0,0,0,0.35)' }} />
      {fields.branch?.trim() && <Fit text={fields.branch} px={38} family={style.bodyFont} weight={400} style={{ ...textBase(style, 38, 400), marginTop: 4 }} />}
    </div>
  );
};

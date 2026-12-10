import React from 'react';
import { band, inOut, rise, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const ItemLabel: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  if (!fields.name?.trim()) return null;
  return (
    <div style={{ ...band(TOP_Y), opacity: inOut(frame, durationInFrames), transform: `translateY(calc(-50% + ${rise(frame)}px))` }}>
      <Fit text={fields.name} px={64} family={style.bodyFont} weight={700} style={textBase(style, 64, 700)} />
      {fields.shop?.trim() && <Fit text={fields.shop} px={36} family={style.bodyFont} weight={400} style={{ ...textBase(style, 36, 400), marginTop: 2 }} />}
    </div>
  );
};

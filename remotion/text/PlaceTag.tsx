import React from 'react';
import { band, inOut, rise, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const PlaceTag: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  if (!fields.shop?.trim()) return null;
  return (
    <div style={{ ...band(TOP_Y), opacity: inOut(frame, durationInFrames), transform: `translateY(calc(-50% + ${rise(frame)}px))` }}>
      <Fit text={fields.shop} px={58} family={style.bodyFont} weight={600} maxLines={1} style={textBase(style, 58, 600)} />
      <div style={{ width: 90, height: 4, borderRadius: 2, background: style.accent, margin: '10px 0 12px' }} />
      {fields.branch?.trim() && <Fit text={fields.branch} px={36} family={style.bodyFont} weight={400} reveal={Math.max(0, frame - 8) * 2} style={textBase(style, 36, 400)} />}
    </div>
  );
};

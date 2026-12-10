import React from 'react';
import { band, H, inOut, rise, textBase, type PresetProps } from '../style';
import { Fit } from './Fit';

/** One small, light caption line low on the frame ("BABY TEE นุ้มมมนิ่มมม"). */
export const Caption: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  if (!fields.text?.trim()) return null;
  return (
    <div style={{ ...band(Math.round(H * 0.66)), opacity: inOut(frame, durationInFrames, 6, 5), transform: `translateY(calc(-50% + ${rise(frame, 12, 8)}px))` }}>
      <Fit text={fields.text} px={42} family={style.bodyFont} weight={500} style={{ ...textBase(style, 42, 500), letterSpacing: 1 }} />
    </div>
  );
};

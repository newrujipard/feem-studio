import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { band, H, inOut, textBase, type PresetProps } from '../style';
import { Fit } from './Fit';

export const PriceFire: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const { fps } = useVideoConfig();
  if (!fields.price?.trim()) return null;
  const s = spring({ frame, fps, config: { damping: 9, stiffness: 200 } });
  return (
    <div style={{ ...band(Math.round(H * 0.68)), opacity: inOut(frame, durationInFrames, 1, 5) }}>
      <div style={{ transform: `scale(${s})` }}>
        <Fit text={`🔥 ${fields.price}`} px={130} minPx={56} family={style.bodyFont} weight={700}
          style={{ ...textBase(style, 130, 700), textShadow: `0 0 30px ${style.accent}, 0 4px 14px rgba(0,0,0,0.4)` }} />
      </div>
    </div>
  );
};

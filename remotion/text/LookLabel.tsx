import React from 'react';
import { interpolate } from 'remotion';
import { band, inOut, LOOK_Y, rise, textBase, type PresetProps } from '../style';
import { Fit } from './Fit';
import { Sparkle } from './Sparkle';

export const LookLabel: React.FC<PresetProps> = ({ fields, index, frame, durationInFrames, style }) => {
  const twinkle = interpolate(Math.sin(frame / 5), [-1, 1], [0.55, 1]);
  return (
    <div style={{ ...band(LOOK_Y), opacity: inOut(frame, durationInFrames, 10, 8), transform: `translateY(calc(-50% + ${rise(frame, 30, 12)}px))` }}>
      <div style={{ position: 'relative', border: '2.5px solid rgba(255,255,255,0.95)', borderRadius: 40, padding: '16px 52px 18px',
        background: 'rgba(255,255,255,0.10)', boxShadow: '0 4px 24px rgba(0,0,0,0.15)' }}>
        <div style={textBase(style, 54, 600)}>{`Look ${index}`}</div>
        {fields.brand?.trim() && <Fit text={fields.brand} px={36} family={style.bodyFont} weight={400} maxLines={1} maxWidth={760} style={textBase(style, 36, 400)} />}
        <Sparkle size={40} color={style.accent} style={{ position: 'absolute', right: -18, top: -22, opacity: twinkle }} />
        <Sparkle size={22} color="white" style={{ position: 'absolute', right: 26, top: -30, opacity: 1.55 - twinkle }} />
      </div>
    </div>
  );
};

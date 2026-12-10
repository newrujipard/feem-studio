import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { band, INK, inOut, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';
import { Sparkle } from './Sparkle';

export const HookBox: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14, stiffness: 180 } });
  if (!fields.text?.trim()) return null;
  return (
    <div style={{ ...band(TOP_Y + 40), opacity: inOut(frame, durationInFrames, 4, 4) }}>
      <div style={{ position: 'relative', transform: `scale(${0.85 + 0.15 * s})`, background: 'rgba(255,255,255,0.94)',
        borderRadius: 36, padding: '18px 44px', boxShadow: '0 8px 30px rgba(0,0,0,0.18)', border: `3px solid ${style.accent}` }}>
        <Fit text={fields.text} px={64} family={style.bodyFont} weight={600} maxWidth={820}
          style={{ ...textBase(style, 64, 600), color: INK, textShadow: 'none' }} />
        <Sparkle size={34} color={style.accent} style={{ position: 'absolute', right: -14, top: -18 }} />
      </div>
    </div>
  );
};

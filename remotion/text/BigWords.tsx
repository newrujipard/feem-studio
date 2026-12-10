import React from 'react';
import { spring, useVideoConfig } from 'remotion';
import { inOut, TOP_Y, TEXT_MAX_W, textBase, type PresetProps } from '../style';

export const BigWords: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const { fps } = useVideoConfig();
  const words = (fields.text ?? '').split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  return (
    <div style={{ position: 'absolute', top: TOP_Y + 60, left: 0, right: 0, display: 'flex', flexWrap: 'wrap', justifyContent: 'center',
      gap: '0 22px', padding: `0 ${(1080 - TEXT_MAX_W) / 2}px`, transform: 'translateY(-50%)', opacity: inOut(frame, durationInFrames, 1, 4) }}>
      {words.map((w, i) => {
        const s = spring({ frame: frame - i * 5, fps, config: { damping: 11, stiffness: 220 } });
        return <span key={i} style={{ ...textBase(style, w.length > 8 ? 84 : 108, 700), display: 'inline-block',
          color: i === words.length - 1 ? style.accent : 'white', transform: `scale(${s})`, opacity: s > 0.01 ? 1 : 0 }}>{w}</span>;
      })}
    </div>
  );
};

import React from 'react';
import { INK, textBase, type PresetProps } from '../style';

export const BeforeAfter: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const after = frame >= durationInFrames / 2;
  return (
    <>
      <div style={{ position: 'absolute', top: 200, left: 60, background: after ? style.accent : 'rgba(255,255,255,0.92)', borderRadius: 999, padding: '10px 34px' }}>
        <div style={{ ...textBase(style, 44, 600), color: INK, textShadow: 'none' }}>{after ? 'After' : 'Before'}</div>
      </div>
      {fields.text?.trim() && <div style={{ position: 'absolute', top: 320, left: 60, right: 60, ...textBase(style, 48, 500), textAlign: 'left', whiteSpace: 'normal' }}>{fields.text}</div>}
    </>
  );
};

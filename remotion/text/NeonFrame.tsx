import React from 'react';
import { interpolate } from 'remotion';
import { band, H, inOut, W, type PresetProps } from '../style';
import { OutlineText } from './Outline';

/** Stepped "pixel" neon border for the talk-to-camera part, with the brand typed in big outline letters. */
const STEP = 34, INSET = 36;
const border = (() => {
  const x0 = INSET, y0 = INSET, x1 = W - INSET, y1 = H - INSET, s = STEP;
  return [`M${x0 + 3 * s} ${y0}`, `H${x1 - 3 * s}`, `v${s}h${s}v${s}h${s}v${s}h${s}`, `V${y1 - 3 * s}`, `h${-s}v${s}h${-s}v${s}h${-s}v${s}`,
    `H${x0 + 3 * s}`, `v${-s}h${-s}v${-s}h${-s}v${-s}h${-s}`, `V${y0 + 3 * s}`, `h${s}v${-s}h${s}v${-s}h${s}Z`].join('');
})();

export const NeonFrame: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const pulse = interpolate(Math.sin(frame / 6), [-1, 1], [0.75, 1]);
  const o = inOut(frame, durationInFrames, 6, 6);
  return (
    <>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0, opacity: o * pulse }}>
        <path d={border} fill="none" stroke={style.accent} strokeWidth="18" opacity="0.35" style={{ filter: 'blur(10px)' }} />
        <path d={border} fill="none" stroke="#FFE3EE" strokeWidth="6" />
        <path d={border} fill="none" stroke={style.accent} strokeWidth="2.5" />
      </svg>
      {fields.brand?.trim() && frame > 10 && (
        <div style={{ ...band(Math.round(H * 0.6)), opacity: o }}>
          <OutlineText text={fields.brand} px={120} style={style} reveal={(frame - 10) * 0.8} />
        </div>
      )}
    </>
  );
};

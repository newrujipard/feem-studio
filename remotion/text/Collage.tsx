import React from 'react';
import { interpolate } from 'remotion';
import { H, INK, textBase, W, type PresetProps } from '../style';
import { Sparkle } from './Sparkle';
import { Fit } from './Fit';

/** Pink "newspaper" paper covering the frame, with a tilted photo window showing the shot underneath. */
export const Collage: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const tilt = interpolate(frame, [0, durationInFrames], [-5, -3]);
  const out = interpolate(frame, [durationInFrames - 6, durationInFrames], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const win = { x: 170, y: 430, w: 740, h: 1060 };
  return (
    <div style={{ position: 'absolute', inset: 0, opacity: out }}>
      <svg width={W} height={H} style={{ position: 'absolute', inset: 0 }}>
        <defs>
          <mask id="hole">
            <rect width={W} height={H} fill="white" />
            <rect x={win.x} y={win.y} width={win.w} height={win.h} rx={12} fill="black" transform={`rotate(${tilt} ${W / 2} ${H / 2})`} />
          </mask>
          <pattern id="news" width="300" height="60" patternUnits="userSpaceOnUse">
            {[10, 24, 38].map(y => <rect key={y} x="12" y={y} width={y === 38 ? 180 : 270} height="6" rx="3" fill="rgba(59,42,49,0.12)" />)}
          </pattern>
        </defs>
        <g mask="url(#hole)">
          <rect width={W} height={H} fill="#F9D6E2" />
          <rect width={W} height={H} fill="url(#news)" />
        </g>
        <rect x={win.x - 14} y={win.y - 14} width={win.w + 28} height={win.h + 28} rx={18} fill="none" stroke="white" strokeWidth="28"
          transform={`rotate(${tilt} ${W / 2} ${H / 2})`} />
      </svg>
      {fields.title?.trim() && <div style={{ position: 'absolute', top: 150, left: 0, right: 0, display: 'flex', justifyContent: 'center' }}><Fit text={fields.title} px={72} family={style.bodyFont} weight={700} style={{ ...textBase(style, 72, 700), color: INK, textShadow: 'none' }} /></div>}
      <Sparkle size={70} color={style.accent} style={{ position: 'absolute', right: 120, top: 360 }} />
      <Sparkle size={44} color="white" style={{ position: 'absolute', left: 110, bottom: 330 }} />
    </div>
  );
};

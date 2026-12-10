import React from 'react';
import { band, H, inOut, textBase, type PresetProps } from '../style';
import { Fit } from './Fit';
import { OutlineText } from './Outline';

/** "LOOK 1" in thin pink outline at the top, with what it is paired with underneath ("With jeans"). */
export const LookWith: React.FC<PresetProps> = ({ fields, index, frame, durationInFrames, style }) => (
  <div style={{ ...band(Math.round(H * 0.2)), opacity: inOut(frame, durationInFrames, 6, 5) }}>
    <OutlineText text={`LOOK ${index}`} px={84} style={style} colors={[style.accent]} fill="rgba(255,255,255,0.15)" stroke={3} letterSpacing={6} />
    {fields.with?.trim() && <Fit text={fields.with} px={34} family={style.bodyFont} weight={500} maxWidth={760} style={{ ...textBase(style, 34, 500), marginTop: 2 }} />}
  </div>
);

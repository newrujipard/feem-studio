import React from 'react';
import { band, H, inOut, type PresetProps } from '../style';
import { BrandBubble, OutlineText } from './Outline';
import { Sparkle } from './Sparkle';

/** Product name in multicolour outline letters (typed in) with the brand tag under it — Feem's CuteVery hook. */
export const ProductTitle: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  if (!fields.title?.trim()) return null;
  return (
    <div style={{ ...band(Math.round(H * 0.6)), opacity: inOut(frame, durationInFrames, 1, 4) }}>
      <div style={{ position: 'relative' }}>
        <OutlineText text={fields.title} px={150} style={style} reveal={frame * 1.5} />
        <Sparkle size={56} color="#FFD43B" style={{ position: 'absolute', right: -30, top: -26, opacity: frame > 6 ? 1 : 0 }} />
      </div>
      {fields.brand?.trim() && <div style={{ marginTop: 18, opacity: frame > 8 ? 1 : 0 }}><BrandBubble brand={fields.brand} style={style} /></div>}
    </div>
  );
};

import React from 'react';
import { H, inOut, textBase, type PresetProps } from '../style';
import { Fit } from './Fit';
import { BrandBubble } from './Outline';

/** Closing card for online brands: the brand tag, then where to buy, one channel per line. */
export const BuyChannels: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const lines = (fields.channels ?? '').split('\n').map(l => l.trim()).filter(Boolean);
  if (!fields.brand?.trim() && !lines.length) return null;
  return (
    <div style={{ position: 'absolute', left: 0, right: 0, top: Math.round(H * 0.56), display: 'flex', flexDirection: 'column', alignItems: 'center',
      opacity: inOut(frame, durationInFrames, 6, 4) }}>
      {fields.brand?.trim() && <BrandBubble brand={fields.brand} style={style} />}
      <div style={{ marginTop: 22, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {lines.map((l, i) => (
          <div key={i} style={{ opacity: frame > 6 + i * 4 ? 1 : 0 }}>
            <Fit text={l} px={54} family={style.bodyFont} weight={600} maxLines={1} maxWidth={760}
              style={{ ...textBase(style, 54, 600), fontStyle: 'italic', lineHeight: 1.15 }} />
          </div>
        ))}
      </div>
    </div>
  );
};

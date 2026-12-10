import React from 'react';
import { band, H, INK, inOut, rise, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const PopupBox: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const o = inOut(frame, durationInFrames);
  return (
    <>
      {fields.title?.trim() && (
        <div style={{ ...band(TOP_Y), opacity: o, transform: `translateY(calc(-50% + ${rise(frame)}px))` }}>
          <div style={{ background: style.accent, borderRadius: 40, padding: '12px 40px' }}>
            <Fit text={fields.title} px={52} family={style.bodyFont} weight={600} maxWidth={840} style={{ ...textBase(style, 52, 600), color: INK, textShadow: 'none' }} />
          </div>
        </div>
      )}
      <div style={{ ...band(Math.round(H * 0.8)), opacity: inOut(frame - 8, durationInFrames - 8) }}>
        {fields.detail?.trim() && <Fit text={fields.detail} px={40} family={style.bodyFont} style={textBase(style, 40, 400)} />}
        {fields.until?.trim() && <Fit text={`ถึงวันที่ ${fields.until.replace(/^ถึงวันที่\s*/, '')}`} px={40} family={style.bodyFont} style={{ ...textBase(style, 40, 500), marginTop: 6 }} />}
      </div>
    </>
  );
};

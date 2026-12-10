import React from 'react';
import { band, H, INK, inOut, rise, textBase, TOP_Y, type PresetProps } from '../style';
import { Fit } from './Fit';

export const PopupBox: React.FC<PresetProps> = ({ fields, frame, durationInFrames, style }) => {
  const o = inOut(frame, durationInFrames);
  return (
    <>
      {fields.title?.trim() && (
        <div style={{ ...band(TOP_Y), opacity: o, transform: `translateY(calc(-50% + ${rise(frame)}px))` }}>
          <div style={{ background: style.accent, borderRadius: 999, padding: '12px 40px' }}>
            <div style={{ ...textBase(style, 52, 600), color: INK, textShadow: 'none' }}>{fields.title}</div>
          </div>
        </div>
      )}
      <div style={{ ...band(Math.round(H * 0.8)), opacity: inOut(frame - 8, durationInFrames - 8) }}>
        {fields.detail?.trim() && <Fit text={fields.detail} px={40} family={style.bodyFont} style={textBase(style, 40, 400)} />}
        {fields.until?.trim() && <div style={{ ...textBase(style, 40, 500), marginTop: 6 }}>{`ถึงวันที่ ${fields.until.replace(/^ถึงวันที่\s*/, '')}`}</div>}
      </div>
    </>
  );
};

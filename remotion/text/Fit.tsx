import React, { useEffect, useMemo, useState } from 'react';
import { loadFonts } from '../fonts';
import { TEXT_MAX_W } from '../style';
import { fitText } from './fitText';

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => { loadFonts().then(() => setReady(true)); }, []);
  return ready;
}

/** Lines of text auto-shrunk to fit the frame width (max 2 lines by default). */
export const Fit: React.FC<{ text: string; px: number; minPx?: number; family: string; weight?: number; maxLines?: 1 | 2;
  maxWidth?: number; style?: React.CSSProperties }> = ({ text, px, minPx, family, weight = 500, maxLines = 2, maxWidth = TEXT_MAX_W, style }) => {
  const ready = useFontsReady();
  const fit = useMemo(() => fitText(text, { fontFamily: family, fontWeight: weight, maxWidthPx: maxWidth, maxLines, startPx: px, minPx: minPx ?? Math.round(px * 0.55) }),
    [text, family, weight, maxWidth, maxLines, px, minPx, ready]);
  return <div style={{ ...style, fontSize: fit.fontSizePx, fontWeight: weight }}>{fit.lines.join('\n')}</div>;
};

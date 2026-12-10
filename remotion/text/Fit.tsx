import React, { useEffect, useMemo, useState } from 'react';
import { loadFonts } from '../fonts';
import { TEXT_MAX_W } from '../style';
import { fitText } from './fitText';

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => { loadFonts().then(() => setReady(true)); }, []);
  return ready;
}

/** The fitted size and lines for `text` (re-measured once fonts are loaded). */
export function useFit(text: string, px: number, family: string, opts: { weight?: number; maxLines?: 1 | 2; maxWidth?: number; minPx?: number } = {}) {
  const ready = useFontsReady();
  const { weight = 500, maxLines = 2, maxWidth = TEXT_MAX_W, minPx } = opts;
  return useMemo(() => fitText(text, { fontFamily: family, fontWeight: weight, maxWidthPx: maxWidth, maxLines, startPx: px, minPx: minPx ?? Math.round(px * 0.55) }),
    [text, family, weight, maxWidth, maxLines, px, minPx, ready]);
}

const graphemes = (s: string) => [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].map(x => x.segment);

/** Lines of text auto-shrunk to fit the frame width (max 2 lines by default). `reveal` shows only the first N graphemes (typewriter). */
export const Fit: React.FC<{ text: string; px: number; minPx?: number; family: string; weight?: number; maxLines?: 1 | 2;
  maxWidth?: number; style?: React.CSSProperties; reveal?: number }> = ({ text, px, minPx, family, weight = 500, maxLines = 2, maxWidth = TEXT_MAX_W, style, reveal }) => {
  const ready = useFontsReady();
  const fit = useMemo(() => fitText(text, { fontFamily: family, fontWeight: weight, maxWidthPx: maxWidth, maxLines, startPx: px, minPx: minPx ?? Math.round(px * 0.55) }),
    [text, family, weight, maxWidth, maxLines, px, minPx, ready]);
  let lines = fit.lines;
  if (reveal !== undefined) {
    let left = Math.max(0, Math.floor(reveal));
    lines = fit.lines.map(l => { const g = graphemes(l); const part = g.slice(0, left).join(''); left = Math.max(0, left - g.length); return part; });
  }
  return <div style={{ ...style, fontSize: fit.fontSizePx, fontWeight: weight }}>{lines.join('\n')}</div>;
};

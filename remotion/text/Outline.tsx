import React from 'react';
import { useFit } from './Fit';
import { TEXT_MAX_W, type Style } from '../style';

const g = (s: string) => [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].map(x => x.segment);

/** Cute y2k outline lettering: white-filled letters with a pastel stroke that cycles colours, revealed letter by letter. */
export const OutlineText: React.FC<{ text: string; px: number; style: Style; colors?: string[]; reveal?: number; fill?: string;
  maxWidth?: number; maxLines?: 1 | 2; stroke?: number; letterSpacing?: number }> =
  ({ text, px, style, colors, reveal, fill = 'rgba(255,255,255,0.92)', maxWidth = TEXT_MAX_W, maxLines = 1, stroke, letterSpacing = 2 }) => {
    const fit = useFit(text, px, style.bodyFont, { weight: 600, maxLines, maxWidth: maxWidth - 2 * letterSpacing * text.length / Math.max(1, maxLines), minPx: Math.round(px * 0.4) });
    const palette = colors ?? [style.accent, '#9AD3F5', '#FFE27A', '#C9B6F2'];
    const sw = stroke ?? Math.max(2, Math.round(fit.fontSizePx / 22));
    let i = 0;
    return (
      <div style={{ fontFamily: `"${style.bodyFont}", "Mali", sans-serif`, fontWeight: 600, fontSize: fit.fontSizePx, lineHeight: 1.1, textAlign: 'center', letterSpacing }}>
        {fit.lines.map((line, li) => (
          <div key={li} style={{ whiteSpace: 'pre' }}>
            {g(line).map(ch => {
              const k = i++;
              const shown = reveal === undefined || k < reveal;
              return <span key={k} style={{ color: fill, WebkitTextStroke: `${sw}px ${palette[k % palette.length]}`, paintOrder: 'stroke fill',
                textShadow: '0 3px 10px rgba(0,0,0,0.18)', opacity: shown ? 1 : 0 }}>{ch}</span>;
            })}
          </div>
        ))}
      </div>
    );
  };

/** Brand name on a white tag with a yellow marker stroke, pink quote marks and a tiny bow. */
export const BrandBubble: React.FC<{ brand: string; style: Style; px?: number }> = ({ brand, style, px = 30 }) => {
  const fit = useFit(brand, px, style.bodyFont, { weight: 600, maxLines: 1, maxWidth: 560, minPx: 18 });
  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', background: 'white', borderRadius: 10, padding: '6px 22px 6px 18px',
      boxShadow: '0 4px 14px rgba(0,0,0,0.15)' }}>
      <div style={{ position: 'absolute', left: 12, right: 12, top: '52%', height: '38%', background: '#FFE45C', borderRadius: 4, opacity: 0.85 }} />
      <span style={{ position: 'relative', fontFamily: `"${style.bodyFont}", sans-serif`, fontWeight: 600, fontSize: fit.fontSizePx, color: '#2B2226', letterSpacing: 1, whiteSpace: 'pre' }}>{fit.lines.join(' ')}</span>
      <svg width="54" height="44" viewBox="0 0 54 44" style={{ position: 'absolute', right: -40, top: -18 }}>
        <path d="M8 6c7 0 11 5 11 11s-4 12-12 16l-2-3c4-3 6-6 6-9-6 0-9-3-9-7s3-8 6-8zM30 6c7 0 11 5 11 11s-4 12-12 16l-2-3c4-3 6-6 6-9-6 0-9-3-9-7s3-8 6-8z" fill={style.accent} stroke="#E0457B" strokeWidth="1.5" />
      </svg>
      <svg width="34" height="22" viewBox="0 0 34 22" style={{ position: 'absolute', right: -30, bottom: -12 }}>
        <path d="M17 11 L3 3 Q1 11 3 19 Z M17 11 L31 3 Q33 11 31 19 Z" fill="#F47BA6" /><circle cx="17" cy="11" r="4" fill="#E0457B" />
      </svg>
    </div>
  );
};

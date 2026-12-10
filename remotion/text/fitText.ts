export type Measure = (text: string, fontSizePx: number) => number;

export interface FitOpts {
  fontFamily: string; maxWidthPx: number; maxLines: 1 | 2; startPx: number; minPx: number;
  fontWeight?: number;
  /** width of `text` at `fontSizePx`; defaults to canvas measurement in the browser */
  measure?: Measure;
}

let ctx: CanvasRenderingContext2D | null = null;
function canvasMeasure(fontFamily: string, weight: number): Measure {
  return (text, px) => {
    ctx ??= document.createElement('canvas').getContext('2d')!;
    ctx.font = `${weight} ${px}px "${fontFamily}"`;
    return ctx.measureText(text).width;
  };
}

const words = (s: string) => [...new Intl.Segmenter('th', { granularity: 'word' }).segment(s)].map(x => x.segment);
const graphemes = (s: string) => [...new Intl.Segmenter('th', { granularity: 'grapheme' }).segment(s)].map(x => x.segment);

/** Greedy wrap on Thai word boundaries; a word wider than the line is split on grapheme clusters. */
function wrap(paragraph: string, px: number, max: number, m: Measure): string[] {
  const lines: string[] = [];
  let cur = '';
  const push = () => { if (cur.trim()) lines.push(cur.trim()); cur = ''; };
  for (const w of words(paragraph)) {
    if (m((cur + w).trim(), px) <= max) { cur += w; continue; }
    push();
    if (m(w.trim(), px) <= max) { cur = w; continue; }
    for (const g of graphemes(w)) {
      if (m(cur + g, px) > max) push();
      cur += g;
    }
  }
  push();
  return lines;
}

export function fitText(text: string, opts: FitOpts): { fontSizePx: number; lines: string[] } {
  const m = opts.measure ?? canvasMeasure(opts.fontFamily, opts.fontWeight ?? 400);
  const paragraphs = text.split('\n').filter(p => p.trim());
  const layout = (px: number) => paragraphs.flatMap(p => wrap(p, px, opts.maxWidthPx, m));
  const maxLines = Math.max(opts.maxLines, paragraphs.length);
  for (let px = opts.startPx; px >= opts.minPx; px -= 2) {
    const lines = layout(px);
    if (lines.length <= maxLines) return { fontSizePx: px, lines };
  }
  return { fontSizePx: opts.minPx, lines: layout(opts.minPx) };
}

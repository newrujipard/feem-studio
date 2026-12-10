import { describe, it, expect } from 'vitest';
import * as fontkit from 'fontkit';
import { join } from 'node:path';
import { fitText } from '../remotion/text/fitText';
import { allPresetIds } from '../src/shared/templates';
import { PRESET_IDS } from '../remotion/text/presetIds';

const thai = (fontkit as any).openSync(join(__dirname, '..', 'assets/fonts/mali-thai-400-normal.woff2'));
const latin = (fontkit as any).openSync(join(__dirname, '..', 'assets/fonts/mali-latin-400-normal.woff2'));
/** Measure with the real Mali font: Thai subset for Thai/space, Latin subset for the rest. */
const measure = (text: string, px: number) => {
  let units = 0;
  for (const ch of text) {
    const f = /[฀-๿]/.test(ch) ? thai : latin;
    units += f.layout(ch).advanceWidth / f.unitsPerEm;
  }
  return units * px;
};

const LONG = 'ร้านเสื้อผ้าแฟชั่นเกาหลีสุขุมวิท ซอยสามสิบเอ็ด ชั้นสองติดลิฟต์';
const COMBINING = /^[ัิ-ฺ็-๎]/;

describe('fitText', () => {
  it('keeps short text at start size on one line', () => {
    const r = fitText('Look 1', { fontFamily: 'Mali', maxWidthPx: 929, maxLines: 1, startPx: 54, minPx: 30, measure });
    expect(r).toEqual({ fontSizePx: 54, lines: ['Look 1'] });
  });
  it('fitText shrinks long Thai', () => {
    const opts = { fontFamily: 'Mali', maxWidthPx: 929, maxLines: 2 as const, startPx: 72, minPx: 30, measure };
    const r = fitText(LONG, opts);
    expect(r.lines.length).toBeLessThanOrEqual(2);
    expect(r.fontSizePx).toBeLessThan(72);
    for (const l of r.lines) expect(measure(l, r.fontSizePx)).toBeLessThanOrEqual(929);
    expect(r.lines.join('').replace(/\s/g, '')).toBe(LONG.replace(/\s/g, ''));
  });
  it('fitText never splits inside a Thai word/cluster', () => {
    const r = fitText(LONG + LONG, { fontFamily: 'Mali', maxWidthPx: 500, maxLines: 2, startPx: 60, minPx: 40, measure });
    for (const l of r.lines) expect(COMBINING.test(l)).toBe(false);
  });
  it('honours explicit line breaks', () => {
    const r = fitText('Look 1\nFig & Tonka', { fontFamily: 'Mali', maxWidthPx: 929, maxLines: 2, startPx: 50, minPx: 30, measure });
    expect(r.lines).toEqual(['Look 1', 'Fig & Tonka']);
  });
});

describe('registry', () => {
  it('registry covers every presetId in templates', () => {
    for (const id of allPresetIds()) expect(PRESET_IDS).toContain(id);
  });
});

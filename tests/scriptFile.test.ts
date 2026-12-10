import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { scriptFileToText } from '../src/server/scriptFile';

const F = (n: string) => readFileSync(join(__dirname, 'fixtures/scripts', n));

describe('scriptFileToText', () => {
  it('reads a Notes text clipping (binary plist with RTF inside), Thai intact', async () => {
    const t = await scriptFileToText('scriptCutevery.textClipping', F('deardarling.textClipping'));
    expect(t).toContain('LOOK 1 – SHENZHEN TOP');
    expect(t).toContain('12.12 เดียร์ดาร์ลิ้งกลับมาขายชุดตรุษจีนแล้ววว!');
    expect(t).toContain('ไม่ค่อยรีบเท่าไหร่');
    expect(t).toContain('💖🧧');
  });
  it('reads RTF with \\u escapes and Thai code-page bytes', async () => {
    const t = await scriptFileToText('a.rtf', F('simple.rtf'));
    expect(t).toContain('ร้าน Shop');
    expect(t).toContain('LOOK 1 – FIG & TONKA');
    expect(t).toContain('ทด');
  });
  it('reads Word documents', async () => {
    const t = await scriptFileToText('a.docx', F('simple.docx'));
    expect(t).toContain('LOOK 1 – FIG & TONKA');
    expect(t).toContain('“ชุดแรกสวยมาก”');
  });
  it('reads plain text and rejects other kinds', async () => {
    expect(await scriptFileToText('a.txt', Buffer.from('VO\nสวัสดี'))).toBe('VO\nสวัสดี');
    await expect(scriptFileToText('a.pdf', Buffer.from('x'))).rejects.toThrow(/txt/);
  });
});

import { parseScript } from '../src/shared/script';
describe('clipping → parsed script', () => {
  it('gives the same looks, shots and caption as the reference text', async () => {
    const s = parseScript(await scriptFileToText('x.textClipping', F('deardarling.textClipping')));
    expect(s.looks.map(l => [l.product, l.shots.length])).toEqual([['Shenzhen Top', 2], ['Wuhan Pleated Maxi Skirt', 3]]);
    expect(s.intro.vo).toMatch(/^12\.12/);
    expect(s.caption.replace(/\s+/g, ' ')).toBe('ไม่ค่อยรีบเท่าไหร่ แต่ใจไปตรุษจีนละ 💖🧧');
  });
});

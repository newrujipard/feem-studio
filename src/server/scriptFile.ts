import { extname } from 'node:path';
import * as bplist from 'bplist-parser';
import mammoth from 'mammoth';

const SKIP_DESTS = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'listtable', 'listoverridetable', 'expandedcolortbl', 'pict', 'header', 'footer']);

/** Minimal RTF → text: \uN (with surrogate pairs), \'hh in the current font's code page (Thai fonts = windows-874), \par / \line. */
export function rtfToText(rtf: string): string {
  const thaiFonts = new Set<string>();
  for (const m of rtf.matchAll(/\\(f\d+)[^;{}]*?\\fcharset222/g)) thaiFonts.add(m[1]);
  const dec874 = new TextDecoder('windows-874'), dec1252 = new TextDecoder('windows-1252');
  const out: string[] = [];
  const stack: { skip: boolean; uc: number; font: string }[] = [];
  let st = { skip: false, uc: 1, font: 'f0' };
  let skipBytes = 0, highSurrogate = 0;
  const re = /\\u(-?\d+) ?|\\'([0-9a-fA-F]{2})|\\([a-zA-Z]+)(-?\d+)? ?|\\\*|\\([\\{}])|\\\r?\n|([{}])|([^\\{}\r\n]+)|\r?\n/g;
  let m: RegExpExecArray | null;
  let pendingStar = false;
  while ((m = re.exec(rtf))) {
    const [t, u, hex, word, num, escaped, brace, text] = m;
    if (brace === '{') { stack.push(st); st = { ...st }; pendingStar = false; continue; }
    if (brace === '}') { st = stack.pop() ?? st; continue; }
    if (t === '\\*') { pendingStar = true; continue; }
    if (word) {
      if (pendingStar || SKIP_DESTS.has(word)) st.skip = true;
      pendingStar = false;
      if (st.skip) continue;
      if (word === 'uc') st.uc = Number(num ?? 1);
      else if (word === 'f') st.font = `f${num}`;
      else if (word === 'par' || word === 'line') out.push('\n');
      else if (word === 'tab') out.push('\t');
      continue;
    }
    if (st.skip) continue;
    if (u !== undefined) {
      let n = Number(u); if (n < 0) n += 65536;
      if (n >= 0xd800 && n < 0xdc00) highSurrogate = n;
      else if (n >= 0xdc00 && n < 0xe000 && highSurrogate) { out.push(String.fromCharCode(highSurrogate, n)); highSurrogate = 0; }
      else out.push(String.fromCharCode(n));
      skipBytes = st.uc;
      continue;
    }
    if (hex !== undefined) {
      if (skipBytes > 0) { skipBytes--; continue; }
      const b = new Uint8Array([parseInt(hex, 16)]);
      out.push((thaiFonts.has(st.font) ? dec874 : dec1252).decode(b));
      continue;
    }
    if (/^\\\r?\n$/.test(t)) { out.push('\n'); continue; }
    if (escaped) { out.push(escaped); continue; }
    if (text !== undefined) { skipBytes = 0; out.push(text); }
  }
  return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Text of a script file Feem drops in: .txt, .rtf, .docx, or a macOS text clipping (.textClipping). */
export async function scriptFileToText(name: string, buf: Buffer): Promise<string> {
  const ext = extname(name).toLowerCase();
  if (ext === '.txt' || ext === '.md') return buf.toString('utf8');
  if (ext === '.rtf') return rtfToText(buf.toString('latin1'));
  if (ext === '.docx') return (await mammoth.extractRawText({ buffer: buf })).value.replace(/\n{3,}/g, '\n\n').trim();
  if (ext === '.textclipping') {
    const [root] = bplist.parseBuffer(buf) as any[];
    const data = root?.['UTI-Data'] ?? {};
    const rtf = data['public.rtf'];
    if (rtf) return rtfToText(Buffer.isBuffer(rtf) ? rtf.toString('latin1') : String(rtf));
    const plain = data['public.utf8-plain-text'] ?? data['public.utf16-plain-text'];
    if (plain) return Buffer.isBuffer(plain) ? plain.toString('utf8') : String(plain);
    throw new Error('อ่านไฟล์นี้ไม่ได้');
  }
  throw new Error('รองรับไฟล์ .txt .rtf .docx และ .textClipping');
}

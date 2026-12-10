import { mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { basename, extname, join } from 'node:path';
import * as fontkit from 'fontkit';
import { studioRoot } from './paths';

/** Fonts the user adds live on this Mac only (Media/_fonts) — never in the app's code or on GitHub. */
export const fontsDir = () => join(studioRoot(), 'Media', '_fonts');
export interface UserFont { file: string; family: string; thai: boolean }
const OK = new Set(['.ttf', '.otf', '.woff', '.woff2']);

function describe(buf: Buffer, file: string): UserFont {
  const f: any = (fontkit as any).create(buf);
  const font = f.fonts ? f.fonts[0] : f; // a .ttc collection: first face
  return { file, family: String(font.familyName || basename(file, extname(file))).trim(), thai: !!font.hasGlyphForCodePoint?.(0x0e01) };
}

export async function listFonts(): Promise<UserFont[]> {
  let files: string[] = [];
  try { files = await readdir(fontsDir()); } catch { return []; }
  const out: UserFont[] = [];
  for (const f of files.filter(x => OK.has(extname(x).toLowerCase())).sort()) {
    try { out.push(describe(await readFile(join(fontsDir(), f)), f)); } catch { /* unreadable file: skip */ }
  }
  return out;
}

export class FontError extends Error {}

export async function addFont(name: string, data: Buffer): Promise<UserFont> {
  const ext = extname(name).toLowerCase();
  if (!OK.has(ext)) throw new FontError('รองรับเฉพาะไฟล์ฟอนต์ .ttf .otf .woff .woff2');
  const safe = `${basename(name, extname(name)).replace(/[^\p{L}\p{M}\p{N} _-]/gu, '').trim() || 'font'}${ext}`;
  let info: UserFont;
  try { info = describe(data, safe); } catch { throw new FontError('ไฟล์นี้ไม่ใช่ฟอนต์ที่อ่านได้'); }
  await mkdir(fontsDir(), { recursive: true });
  await writeFile(join(fontsDir(), safe), data);
  return info;
}

export async function removeFont(file: string): Promise<void> {
  if (file !== basename(file) || !OK.has(extname(file).toLowerCase())) throw new FontError('ชื่อไฟล์ไม่ถูกต้อง');
  await unlink(join(fontsDir(), file));
}

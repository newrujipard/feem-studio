import { useCallback, useEffect, useState } from 'react';

export interface UserFont { file: string; family: string; thai: boolean }
const fontUrl = (f: UserFont) => `/media/_fonts/${encodeURIComponent(f.file)}`;
const registered = new Set<string>();

/** Fonts added on this Mac: listed, registered in the page (for the menus), and handed to the preview. */
export function useUserFonts() {
  const [fonts, setFonts] = useState<UserFont[]>([]);
  const refresh = useCallback(async () => {
    const list: UserFont[] = await fetch('/api/fonts').then(r => r.json()).catch(() => []);
    for (const f of list) {
      if (registered.has(f.file)) continue;
      registered.add(f.file);
      new FontFace(f.family, `url("${fontUrl(f)}")`).load().then(face => document.fonts.add(face)).catch(() => {});
    }
    setFonts(list);
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const add = async (file: File) => {
    const buf = new Uint8Array(await file.arrayBuffer());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const r = await fetch('/api/fonts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: file.name, base64: btoa(s) }) });
    const body = await r.json();
    if (!r.ok) throw new Error(body.error ?? 'เพิ่มฟอนต์ไม่สำเร็จ');
    await refresh();
    return body as UserFont;
  };
  const remove = async (f: UserFont) => { await fetch(`/api/fonts/${encodeURIComponent(f.file)}`, { method: 'DELETE' }); await refresh(); };
  return { fonts, add, remove, timelineFonts: fonts.map(f => ({ family: f.family, src: fontUrl(f) })) };
}

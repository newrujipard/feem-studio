import React, { useRef, useState } from 'react';
import { BUILTIN_FONTS } from '../labels';
import type { UserFont } from '../userFonts';

/** Pick a font: the bundled ones, the user's own, or add a new font file from the Mac. */
export const FontSelect: React.FC<{ value: string; onChange: (family: string) => void; fonts: UserFont[]; onAdd: (f: File) => Promise<UserFont> }> =
  ({ value, onChange, fonts, onAdd }) => {
    const file = useRef<HTMLInputElement>(null);
    const [err, setErr] = useState('');
    return (
      <span className="font-select">
        <select value={value} style={{ fontFamily: `"${value}", sans-serif` }} data-testid="font-select"
          onChange={e => { if (e.target.value === '__add') file.current?.click(); else onChange(e.target.value); }}>
          {BUILTIN_FONTS.map(f => <option key={f.family} value={f.family}>{f.label}</option>)}
          {fonts.length > 0 && <optgroup label="ฟอนต์ของฉัน">{fonts.map(f => <option key={f.file} value={f.family}>{f.family}{f.thai ? '' : ' (ไม่มีภาษาไทย)'}</option>)}</optgroup>}
          {!BUILTIN_FONTS.some(f => f.family === value) && !fonts.some(f => f.family === value) && <option value={value}>{value} (ไม่พบในเครื่องนี้)</option>}
          <option value="__add">＋ เพิ่มฟอนต์จากเครื่อง…</option>
        </select>
        <input ref={file} type="file" accept=".ttf,.otf,.woff,.woff2" hidden data-testid="font-file"
          onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setErr(''); onChange((await onAdd(f)).family); } catch (x: any) { setErr(x.message); } }} />
        {err && <span className="warn small">{err}</span>}
      </span>
    );
  };

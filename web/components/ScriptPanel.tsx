import React, { useState } from 'react';
import type { Project } from '../../src/shared/types';
import { defsFor } from '../../src/shared/templates';
import { api } from '../api';

const toBase64 = (buf: ArrayBuffer) => {
  let s = ''; const b = new Uint8Array(buf);
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};
const copy = (t: string) => navigator.clipboard?.writeText(t);

/** Paste or drop Feem's script; the server fills looks, shot checklists and VO timing from it. */
export const ScriptPanel: React.FC<{ project: Project; beforeApply: () => Promise<boolean>; onApplied: (p: Project) => void; onClose: () => void }> =
  ({ project, beforeApply, onApplied, onClose }) => {
    const [text, setText] = useState(project.script?.text ?? '');
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState('');
    const apply = async (body: { text?: string; name?: string; base64?: string }) => {
      setBusy(true); setMsg('');
      try {
        if (!(await beforeApply())) { setMsg('บันทึกงานล่าสุดไม่สำเร็จ ลองใหม่อีกครั้ง'); return; }
        const p = await api.applyScript(project.id, body);
        onApplied(p);
        if (p.script?.text) setText(p.script.text);
        const defs = defsFor(p);
        const on = p.sections.filter(s => s.enabled);
        const looks = on.filter(s => defs.get(s.sectionId)?.group).length;
        setMsg(`วางโครงตามสคริปต์แล้ว · ${on.length} ท่อน (${looks} ลุค/เมนู) · ตั้งเวลาตามบทพากย์ · กด ✨ Autocut เพื่อเลือกช็อต`);
      } catch (e: any) { setMsg(`ใช้สคริปต์ไม่ได้: ${e.message}`); }
      finally { setBusy(false); }
    };
    const onFile = async (f: File | undefined) => { if (f) await apply({ name: f.name, base64: toBase64(await f.arrayBuffer()) }); };
    const vo = project.sections.map(s => s.notes?.vo).filter(Boolean).join('\n\n');
    return (
      <div className="script-panel docked" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); onFile(e.dataTransfer.files[0]); }}>
        <header><b>สคริปต์</b><button className="x" onClick={onClose}>×</button></header>
        <textarea rows={12} placeholder="วางสคริปต์ตรงนี้ หรือลากไฟล์ .txt .rtf .docx มาวาง" value={text} onChange={e => setText(e.target.value)} />
        <div className="row">
          <button className="primary" disabled={busy || !text.trim()} onClick={() => apply({ text })}>ใช้สคริปต์นี้</button>
          <label className="secondary file">เลือกไฟล์<input type="file" accept=".txt,.rtf,.docx,.textClipping,.md" onChange={e => onFile(e.target.files?.[0])} hidden /></label>
        </div>
        {msg && <p className="note">{msg}</p>}
        {vo && (
          <div className="copyblock">
            <div className="label">บทพากย์ทั้งหมด <button onClick={() => copy(vo)}>คัดลอก</button></div>
            <pre>{vo}</pre>
          </div>
        )}
        {project.script?.caption && (
          <div className="copyblock">
            <div className="label">แคปชั่นโพสต์ <button onClick={() => copy(project.script!.caption)}>คัดลอก</button></div>
            <pre data-testid="script-caption">{project.script.caption}</pre>
          </div>
        )}
      </div>
    );
  };

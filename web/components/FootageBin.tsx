import React, { useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { Clip, Project } from '../../src/shared/types';
import { api, thumbSrc } from '../api';

const ClipTile: React.FC<{ p: Project; c: Clip; selected: boolean; onSelect: () => void }> = ({ p, c, selected, onSelect }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `clip:${c.id}` });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} data-testid="clip" className={`clip ${selected ? 'sel' : ''} ${isDragging ? 'dragging' : ''}`}
      onClick={onSelect} title={c.warning ? `${c.sourceName}\n${c.warning}` : c.sourceName}>
      <img src={thumbSrc(p.id, c)} alt="" draggable={false} />
      <span className="dur">{c.kind === 'still' ? '📷' : `${c.durationSec.toFixed(1)}s`}</span>
      <span className="nm">{c.sourceName}</span>
      {c.warning && <span className="warnbadge" title={c.warning}>⚠</span>}
    </div>
  );
};

export const FootageBin: React.FC<{ project: Project; selected: string | null; onSelect: (id: string | null) => void; onImported: (p: Project) => void }> =
  ({ project, selected, onSelect, onImported }) => {
    const [busy, setBusy] = useState(false);
    const [note, setNote] = useState('');
    const pick = async () => {
      setNote('');
      const forced = new URLSearchParams(location.search).get('folder');
      const r = forced ? { folder: forced } : await api.pickFolder().catch(e => ({ folder: undefined, error: String(e.message) }) as any);
      if (!r.folder) { if (r.error) setNote(r.error); return; }
      setBusy(true);
      try {
        const res = await api.importFolder(project.id, r.folder);
        onImported(await api.get(project.id));
        setNote(res.ignored.length ? `ข้าม ${res.ignored.length} ไฟล์: ${res.ignored.join(', ')}` : '');
      } catch (e: any) { setNote(`นำเข้าไม่สำเร็จ: ${e.message}`); }
      finally { setBusy(false); }
    };
    return (
      <aside className="col bin">
        <h3>ฟุตเทจ</h3>
        <button className="secondary" onClick={pick} disabled={busy}>เลือกโฟลเดอร์ฟุตเทจ</button>
        {busy && <p className="muted">กำลังนำเข้า… (ไฟล์ไอโฟนอาจใช้เวลาสักพัก)</p>}
        {note && <p className="note">{note}</p>}
        {project.clips.length === 0 && !busy && <p className="muted">ยังไม่มีฟุตเทจ เลือกโฟลเดอร์ที่ถ่ายมาได้เลย</p>}
        <div className="grid">
          {project.clips.map(c => <ClipTile key={c.id} p={project} c={c} selected={selected === c.id} onSelect={() => onSelect(selected === c.id ? null : c.id)} />)}
        </div>
        <p className="hint">ลากช็อตไปวางในโครงรีวิว หรือคลิกเลือกแล้วกด “+ ใส่ช็อตที่เลือก”</p>
      </aside>
    );
  };

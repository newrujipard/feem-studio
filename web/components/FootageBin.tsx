import React, { useEffect, useRef, useState } from 'react';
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
    const [count, setCount] = useState<[number, number] | null>(null);
    const [note, setNote] = useState('');
    const alive = useRef(true);
    useEffect(() => () => { alive.current = false; }, []);

    const follow = async (jobId: string) => {
      setBusy(true);
      try {
        for (;;) {
          const st = await api.importStatus(jobId);
          if (!alive.current) return;
          setCount([st.finished, st.total]);
          onImported(await api.get(project.id));
          if (st.error) { setNote(`นำเข้าไม่สำเร็จ: ${st.error}`); break; }
          if (st.done) { setNote(st.ignored.length ? `ข้าม ${st.ignored.length} ไฟล์: ${st.ignored.join(', ')}` : ''); break; }
          await new Promise(r => setTimeout(r, 1000));
        }
      } catch (e: any) { setNote(`นำเข้าไม่สำเร็จ: ${e.message}`); }
      finally { if (alive.current) { setBusy(false); setCount(null); } }
    };
    // a reload while importing picks the running job back up
    useEffect(() => { api.runningImport(project.id).then(r => { if (r.jobId) follow(r.jobId); }).catch(() => {}); }, [project.id]);
    const pick = async () => {
      setNote('');
      const forced = new URLSearchParams(location.search).get('folder');
      const r = forced ? { folder: forced } : await api.pickFolder().catch(e => ({ folder: undefined, error: String(e.message) }) as any);
      if (!r.folder) { if (r.error) setNote(r.error); return; }
      try { await follow((await api.importFolder(project.id, r.folder)).jobId); }
      catch (e: any) { setNote(`นำเข้าไม่สำเร็จ: ${e.message}`); }
    };
    return (
      <aside className="col bin">
        <h3>ฟุตเทจ</h3>
        <button className="secondary" onClick={pick} disabled={busy}>เลือกโฟลเดอร์ฟุตเทจ</button>
        {busy && <p className="muted">กำลังนำเข้า {count ? `${count[0]}/${count[1]} ไฟล์` : '…'} — ช็อตที่เสร็จแล้วลากใช้ได้เลย</p>}
        {note && <p className="note">{note}</p>}
        {project.clips.length === 0 && !busy && <p className="muted">ยังไม่มีฟุตเทจ เลือกโฟลเดอร์ที่ถ่ายมาได้เลย</p>}
        <div className="grid">
          {project.clips.map(c => <ClipTile key={c.id} p={project} c={c} selected={selected === c.id} onSelect={() => onSelect(selected === c.id ? null : c.id)} />)}
        </div>
        <p className="hint">ลากช็อตไปวางในโครงรีวิว หรือคลิกเลือกแล้วกด “+ ใส่ช็อตที่เลือก”</p>
      </aside>
    );
  };

import React, { useEffect, useRef, useState } from 'react';
import { useDraggable } from '@dnd-kit/core';
import type { Clip, Project } from '../../src/shared/types';
import { api, segThumbSrc, thumbSrc } from '../api';
import { clipKey, segKey } from '../selection';
import { Filmstrip } from './Filmstrip';

const Tile: React.FC<{ id: string; testid: string; src: string; label: string; badge: string; selected: boolean; onSelect: () => void; title: string; warning?: string }> =
  ({ id, testid, src, label, badge, selected, onSelect, title, warning }) => {
    const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id });
    return (
      <div ref={setNodeRef} {...listeners} {...attributes} data-testid={testid} className={`clip ${selected ? 'sel' : ''} ${isDragging ? 'dragging' : ''}`}
        onClick={onSelect} title={title}>
        <img src={src} alt="" draggable={false} />
        <span className="dur">{badge}</span>
        <span className="nm">{label}</span>
        {warning && <span className="warnbadge" title={warning}>⚠</span>}
      </div>
    );
  };

const ClipGroup: React.FC<{ p: Project; c: Clip; selected: string | null; onSelect: (k: string | null) => void; onStrip: () => void }> = ({ p, c, selected, onSelect, onStrip }) => {
  const [open, setOpen] = useState(false);
  const toggle = (k: string) => onSelect(selected === k ? null : k);
  const n = c.segments?.length ?? 0;
  return (
    <div className={`group ${open ? 'open' : ''}`}>
      <Tile id={clipKey(c.id)} testid="clip" src={thumbSrc(p.id, c)} label={c.sourceName} selected={selected === clipKey(c.id)} onSelect={() => toggle(clipKey(c.id))}
        badge={c.kind === 'still' ? '📷' : `${c.durationSec.toFixed(1)}s`} title={c.warning ? `${c.sourceName}\n${c.warning}` : c.sourceName} warning={c.warning} />
      {c.kind === 'video' && (
        <div className="clip-tools">
          {n > 0 && <button onClick={() => setOpen(!open)}>✂ {n} ช็อต</button>}
          <button onClick={onStrip}>ตัดช็อตเอง</button>
        </div>
      )}
      {open && n > 0 && (
        <div className="segs">
          {c.segments!.map((s, i) => (
            <Tile key={`${s.inSec}-${s.outSec}`} id={segKey(c.id, i)} testid="segment" src={segThumbSrc(p.id, c, s.thumbPath)} label={`${s.inSec.toFixed(1)}–${s.outSec.toFixed(1)}s`}
              badge={`${(s.outSec - s.inSec).toFixed(1)}s`} selected={selected === segKey(c.id, i)} onSelect={() => toggle(segKey(c.id, i))} title={`${c.sourceName} ${s.inSec}–${s.outSec}s`} />
          ))}
        </div>
      )}
    </div>
  );
};

export const FootageBin: React.FC<{ project: Project; selected: string | null; onSelect: (id: string | null) => void; onImported: (p: Project) => void }> =
  ({ project, selected, onSelect, onImported }) => {
    const [busy, setBusy] = useState(false);
    const [count, setCount] = useState<[number, number] | null>(null);
    const [note, setNote] = useState('');
    const [stripFor, setStripFor] = useState<Clip | null>(null);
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
          {project.clips.map(c => <ClipGroup key={c.id} p={project} c={c} selected={selected} onSelect={onSelect} onStrip={() => setStripFor(c)} />)}
        </div>
        {stripFor && <Filmstrip project={project} clip={stripFor} onClose={() => setStripFor(null)} onAdded={p => { onImported(p); setStripFor(null); }} />}
        <p className="hint">ลากช็อตไปวางในโครงรีวิว หรือคลิกเลือกแล้วกด “+ ใส่ช็อตที่เลือก”</p>
      </aside>
    );
  };

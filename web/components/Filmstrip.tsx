import React, { useEffect, useState } from 'react';
import type { Clip, Project } from '../../src/shared/types';
import { api, type StripInfo } from '../api';

/** One frame per second; click the first and last second of a shot, then add it as a shot of this clip. */
export const Filmstrip: React.FC<{ project: Project; clip: Clip; onAdded: (p: Project) => void; onClose: () => void }> = ({ project, clip, onAdded, onClose }) => {
  const [strip, setStrip] = useState<StripInfo | null>(null);
  const [a, setA] = useState<number | null>(null);
  const [b, setB] = useState<number | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.strip(project.id, clip.id).then(setStrip).catch(e => setErr(e.message)); }, [project.id, clip.id]);
  const pick = (i: number) => {
    if (a === null || b !== null) { setA(i); setB(null); return; }
    if (i < a) { setB(a); setA(i); } else setB(i);
  };
  const lo = a ?? 0, hi = b ?? a ?? 0;
  const inSec = lo, outSec = Math.min(clip.durationSec, hi + 1);
  const add = async () => {
    try { onAdded(await api.addSegment(project.id, clip.id, inSec, outSec)); setA(null); setB(null); }
    catch (e: any) { setErr(e.message); }
  };
  const inSeg = (i: number) => clip.segments?.some(s => i + 0.5 >= s.inSec && i + 0.5 < s.outSec);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal filmstrip" onClick={e => e.stopPropagation()}>
        <header><b>ตัดช็อตเอง · {clip.sourceName}</b><button className="x" onClick={onClose}>×</button></header>
        <p className="muted">คลิกวินาทีแรกของช็อต แล้วคลิกวินาทีสุดท้าย (ช่องละ 1 วินาที)</p>
        {err && <p className="warn">{err}</p>}
        {!strip && !err && <p className="muted">กำลังเตรียมภาพ…</p>}
        {strip && (
          <div className="strip" style={{ gridTemplateColumns: `repeat(${strip.cols}, ${strip.tileW}px)` }}>
            {Array.from({ length: strip.count }, (_, i) => (
              <button key={i} data-testid="strip-tile" onClick={() => pick(i)}
                className={`tile ${a !== null && i >= lo && i <= hi ? 'on' : ''} ${inSeg(i) ? 'used' : ''}`}
                style={{ width: strip.tileW, height: strip.tileH, backgroundImage: `url(${strip.url})`,
                  backgroundPosition: `-${(i % strip.cols) * strip.tileW}px -${Math.floor(i / strip.cols) * strip.tileH}px` }}>
                <span>{i}s</span>
              </button>
            ))}
          </div>
        )}
        <div className="row">
          {a !== null && <span className="range">{inSec.toFixed(1)} – {outSec.toFixed(1)} วิ</span>}
          <button className="primary" disabled={a === null} onClick={add}>เพิ่มเป็นช็อต</button>
        </div>
      </div>
    </div>
  );
};

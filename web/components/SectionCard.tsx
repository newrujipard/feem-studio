import React, { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { SectionDef } from '../../src/shared/templates';
import type { Project, SectionState, Placement } from '../../src/shared/types';
import { thumbSrc } from '../api';
import { TrimSlider } from './TrimSlider';
import { FieldsPanel } from './FieldsPanel';

export const PRESET_LABEL: Record<string, string> = {
  none: 'ไม่มีตัวหนังสือ', collage: 'คอลลาจชมพู', hookBox: 'กรอบข้อความ', typewriter: 'พิมพ์ทีละตัว', placeTag: 'ป้ายร้าน',
  lookLabel: 'ป้าย Look', stackLines: 'ซ้อนทีละบรรทัด', popupBox: 'กล่อง Pop-up', closingCard: 'การ์ดปิด 📍', bigWords: 'คำใหญ่เด้ง',
  searchBox: 'ช่องค้นหา', beforeAfter: 'Before / After', placeTitle: 'หัวข้อสถานที่', itemLabel: 'ป้ายชื่อ + แบรนด์', tipLabel: 'Tip / Day',
  priceFire: 'ราคา 🔥', serifTitle: 'Title serif',
  productTitle: 'ชื่อสินค้าตัวเส้นขอบ', caption: 'คำบรรยายเล็ก', lookWith: 'LOOK + ใส่คู่กับ', neonFrame: 'กรอบนีออน', buyChannels: 'ช่องทางซื้อ',
};

export const SectionCard: React.FC<{
  project: Project; def: SectionDef; s: SectionState; label: string; selected: string | null;
  onChange: (s: SectionState) => void; onSeek: () => void;
}> = ({ project, def, s, label, selected, onChange, onSeek }) => {
  const { setNodeRef, isOver } = useDroppable({ id: `drop:${s.sectionId}` });
  const [open, setOpen] = useState<number | null>(null);
  const clips = new Map(project.clips.map(c => [c.id, c]));
  const setPl = (i: number, pl: Placement | null) => {
    const next = [...s.placements];
    if (pl) next[i] = pl; else next.splice(i, 1);
    onChange({ ...s, placements: next });
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...s.placements]; const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange({ ...s, placements: next });
  };
  return (
    <div className={`section ${s.enabled ? '' : 'off'}`}>
      <header>
        <button className="seek" data-testid={`seek-${s.sectionId}`} onClick={onSeek} title="ดูส่วนนี้ในพรีวิว">▶ {label}</button>
        {def.optional && <label className="switch"><input type="checkbox" checked={s.enabled} onChange={e => onChange({ ...s, enabled: e.target.checked })} /> ใช้</label>}
        {def.presets.length > 1 && (
          <select value={s.presetId} onChange={e => onChange({ ...s, presetId: e.target.value })}>
            {def.presets.map(p => <option key={p} value={p}>{PRESET_LABEL[p] ?? p}</option>)}
          </select>
        )}
      </header>
      {s.enabled && (
        <>
          {s.notes && (s.notes.shots.length > 0 || s.notes.vo || s.notes.visual.length > 0) && (
            <div className="notes" data-testid={`notes-${s.sectionId}`}>
              {s.notes.visual.map((v, i) => <div key={`v${i}`} className="visual">🎬 {v}</div>)}
              {s.notes.shots.map((t, i) => <label key={`s${i}`} className="shot"><input type="checkbox" /> {t}</label>)}
              {s.notes.vo && <div className="vo">“{s.notes.vo}”</div>}
              {s.targetSec ? (
                <div className="timing">⏱ ≈ {s.targetSec} วิ ตามบทพากย์ <button onClick={() => onChange({ ...s, targetSec: null })}>ไม่ใช้</button></div>
              ) : null}
            </div>
          )}
          <FieldsPanel def={def} s={s} onChange={onChange} />
          <div ref={setNodeRef} data-testid={`drop-${s.sectionId}`} className={`drop ${isOver ? 'over' : ''}`}>
            {s.placements.length === 0 && <span className="muted">ลากช็อตมาวางตรงนี้</span>}
            {s.placements.map((pl, i) => {
              const c = clips.get(pl.clipId);
              if (!c) return null;
              return (
                <div key={i} data-testid="placed" className={`placed ${open === i ? 'open' : ''}`}>
                  <img src={thumbSrc(project.id, c)} alt="" style={{ transform: pl.mirror ? 'scaleX(-1)' : undefined }} onClick={() => setOpen(open === i ? null : i)} />
                  <div className="tools">
                    <button title="เลื่อนซ้าย" onClick={() => move(i, -1)}>‹</button>
                    <button title="กลับภาพ (เซลฟี่)" className={pl.mirror ? 'on' : ''} onClick={() => setPl(i, { ...pl, mirror: !pl.mirror })}>↔</button>
                    <button title="เลื่อนขวา" onClick={() => move(i, 1)}>›</button>
                    <button title="เอาออก" onClick={() => setPl(i, null)}>×</button>
                  </div>
                  {open === i && <TrimSlider clip={c} pl={pl} onChange={x => setPl(i, x)} />}
                </div>
              );
            })}
            {selected && <button className="add" onClick={() => onChange({ ...s, placements: [...s.placements, { clipId: selected, inSec: 0, outSec: null, mirror: false }] })}>+ ใส่ช็อตที่เลือก</button>}
          </div>
        </>
      )}
    </div>
  );
};

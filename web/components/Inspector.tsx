import React from 'react';
import type { Placement, Project, SectionState, ShotLook } from '../../src/shared/types';
import { ShotTools, type ShotTab } from './ShotTools';
import { defsFor } from '../../src/shared/templates';
import { FPS, type Timeline } from '../../src/shared/timeline';
import { suggestions, type ShotRef } from '../../src/shared/edit';
import type { Candidate } from '../../src/shared/types';
import { frameSrc } from '../api';
import { aiSuggestions, seenAt } from '../../src/shared/vision';
import { PRESET_LABEL } from '../labels';
import { FieldsPanel } from './FieldsPanel';
import type { Selection } from './Timeline';

const Notes: React.FC<{ s: SectionState }> = ({ s }) =>
  s.notes && (s.notes.shots.length || s.notes.vo || s.notes.visual.length) ? (
    <div className="notes" data-testid={`notes-${s.sectionId}`}>
      {s.notes.visual.map((v, i) => <div key={`v${i}`} className="visual">🎬 {v}</div>)}
      {s.notes.shots.map((t, i) => <label key={`s${i}`} className="shot"><input type="checkbox" /> {t}</label>)}
      {s.notes.vo && <div className="vo">“{s.notes.vo}”</div>}
    </div>
  ) : null;

export const Inspector: React.FC<{
  project: Project; timeline: Timeline; selection: Selection; selectedBin: string | null;
  onSection: (s: SectionState) => void; onTrim: (r: ShotRef, sec: number) => void; onReplace: (r: ShotRef, c: Pick<Candidate, 'clipId' | 'inSec' | 'outSec'>) => void;
  onRemove: (r: ShotRef) => void; onMirror: (r: ShotRef) => void; onSwap: (a: string, b: string) => void; onAddSelected: (sectionId: string) => void;
  onPatch: (r: ShotRef, patch: Partial<Placement>) => void; onLookAll: (look: ShotLook) => void;
}> = ({ project, timeline, selection, selectedBin, onSection, onTrim, onReplace, onRemove, onMirror, onSwap, onAddSelected, onPatch, onLookAll }) => {
  const [tab, setTab] = React.useState<ShotTab>('base');
  const wanted = selection?.kind === 'shot' ? selection.tab : undefined;
  React.useEffect(() => { if (wanted) setTab(wanted); }, [selection]);
  const defs = [...defsFor(project).values()];
  const label = (id: string) => project.sections.find(s => s.sectionId === id)?.label ?? defs.find(d => d.id === id)?.label ?? id;
  if (!selection) {
    return (
      <aside className="inspector empty">
        <h3>แก้ไข</h3>
        <p>กด <b>✨ Autocut</b> ด้านบนเพื่อให้ระบบตัดร่างแรกจากฟุตเทจทั้งหมด แล้วแตะบล็อกบนไทม์ไลน์เพื่อเปลี่ยนช็อต ตัดความยาว หรือแก้ตัวหนังสือ</p>
      </aside>
    );
  }
  if (selection.kind === 'free') return null;
  const s = project.sections.find(x => x.sectionId === (selection.kind === 'shot' ? selection.ref.sectionId : selection.sectionId))!;
  const def = defs.find(d => d.id === s.sectionId)!;

  if (selection.kind === 'shot') {
    const r = selection.ref;
    const pl = s.placements[r.index];
    const shot = timeline.shots.find(x => x.sectionId === r.sectionId && x.index === r.index);
    if (!pl || !shot) return <aside className="inspector" />;
    const clip = project.clips.find(c => c.id === pl.clipId)!;
    const len = shot.durationInFrames / FPS;
    const seen = seenAt(project, pl.clipId, pl.inSec);
    const ai = project.clips.some(c => c.vision?.shots.length);
    const sugg: { clipId: string; inSec: number; outSec: number; title?: string }[] = ai
      ? aiSuggestions(project, r, 12).map(c => ({ clipId: c.clipId, inSec: c.inSec, outSec: c.outSec, title: `${c.desc}${c.outfit ? ` · ชุด: ${c.outfit}` : ''} · ${c.quality}/5` }))
      : suggestions(project, r, 12);
    return (
      <aside className="inspector" data-testid="inspector-shot">
        <h3>{label(s.sectionId)} · ช็อต {r.index + 1}{pl.freeze ? ' · ค้างภาพ' : ''}</h3>
        <div className="tabs-row">
          {([['base', 'ช็อต'], ['picture', 'ปรับภาพ'], ['speed', 'ความเร็ว/เสียง'], ['transition', 'ทรานซิชัน']] as [ShotTab, string][]).map(([k, l]) => (
            <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)} data-testid={`tab-${k}`}>{l}</button>
          ))}
        </div>
        {tab !== 'base' ? <ShotTools tab={tab} pl={pl} onPatch={patch => onPatch(r, patch)} onLookAll={onLookAll} /> : <>
        <div className="row">
          <img className="big" src={frameSrc(project.id, clip, pl.inSec + 0.4)} style={{ transform: pl.mirror ? 'scaleX(-1)' : undefined }} alt="" />
          <div className="col">
            <div className="muted small">{clip.sourceName}<br />เริ่ม {pl.inSec.toFixed(1)}s</div>
            <label>ยาว {len.toFixed(1)} วิ
              <input type="range" min={0.3} max={Math.max(0.5, Math.min(pl.limitSec ?? clip.durationSec, clip.durationSec) - pl.inSec)} step={0.1} value={len}
                onChange={e => onTrim(r, Number(e.target.value))} data-testid="len-slider" />
            </label>
            <div className="btns">
              <button className={pl.mirror ? 'on' : ''} onClick={() => onMirror(r)}>↔ กลับภาพ</button>
              <button onClick={() => onRemove(r)}>🗑 ลบ</button>
            </div>
          </div>
        </div>
        {(pl.reason || seen) && (
          <div className="ai-note" data-testid="ai-note">
            {pl.reason && <span><b>🤖 ทำไมเลือกช็อตนี้:</b> {pl.reason}</span>}
            {seen && <span><b>AI เห็น:</b> {seen.desc}{seen.outfit ? ` · ชุด: ${seen.outfit}` : ''} · สวย {seen.quality}/5</span>}
          </div>
        )}
        <h4>เปลี่ยนช็อต <span className="muted small">({ai ? 'AI เรียงชุดเดียวกันและช็อตสวยขึ้นก่อน' : 'ชุดเดียวกันขึ้นก่อน'})</span></h4>
        <div className="sugg">
          {sugg.length === 0 && <p className="muted small">ไม่มีช็อตอื่นเหลือ</p>}
          {sugg.map(c => {
            const cc = project.clips.find(x => x.id === c.clipId)!;
            return (
              <button key={`${c.clipId}@${c.inSec}`} data-testid="suggestion" onClick={() => onReplace(r, c)} title={('title' in c && c.title) || `${cc.sourceName} ${c.inSec}s`}>
                <img src={frameSrc(project.id, cc, (c.inSec + c.outSec) / 2)} alt="" />
              </button>
            );
          })}
        </div>
        <Notes s={s} />
        </>}
      </aside>
    );
  }

  const looks = defs.filter(d => d.group && d.id !== s.sectionId && project.sections.some(x => x.sectionId === d.id && x.enabled)).map(d => d.id);
  return (
    <aside className="inspector" data-testid="inspector-section">
      <h3>{label(s.sectionId)}</h3>
      {<label className="switch"><input type="checkbox" checked={s.enabled} onChange={e => onSection({ ...s, enabled: e.target.checked })} /> ใช้ส่วนนี้</label>}
      {def.presets.length > 1 && (
        <label>สไตล์ตัวหนังสือ
          <select value={s.presetId} onChange={e => onSection({ ...s, presetId: e.target.value })}>
            {def.presets.map(p => <option key={p} value={p}>{PRESET_LABEL[p] ?? p}</option>)}
          </select>
        </label>
      )}
      <FieldsPanel def={def} s={s} onChange={onSection} />
      {s.targetSec ? <div className="timing">⏱ ≈ {s.targetSec} วิ ตามบทพากย์ <button onClick={() => onSection({ ...s, targetSec: null })}>ไม่ใช้</button></div> : null}
      {def.group && looks.length > 0 && (
        <label>สลับช็อตทั้งหมดกับ
          <select value="" onChange={e => e.target.value && onSwap(s.sectionId, e.target.value)}>
            <option value="">เลือก…</option>
            {looks.map(id => <option key={id} value={id}>{label(id)}</option>)}
          </select>
        </label>
      )}
      {selectedBin && <button className="secondary" onClick={() => onAddSelected(s.sectionId)}>+ ใส่ช็อตที่เลือกไว้ลงส่วนนี้</button>}
      <p className="muted small">{s.placements.length} ช็อต · ลากช็อตจากแผงฟุตเทจมาวางบนปุ่มชื่อส่วนด้านล่างได้</p>
      <Notes s={s} />
    </aside>
  );
};

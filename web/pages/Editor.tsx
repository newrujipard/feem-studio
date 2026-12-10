import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { Player, type PlayerRef } from '@remotion/player';
import type { BodyFont, Project, SectionState } from '../../src/shared/types';
import { buildTimeline, FPS } from '../../src/shared/timeline';
import { targetSecFor } from '../../src/shared/templates';
import { moveShot, removeShot, replaceShot, swapSections, trimShot, type ShotRef } from '../../src/shared/edit';
import { FeemReel } from '../../remotion/FeemReel';
import { api, previewSrc, TYPE_LABEL } from '../api';
import { FootageBin } from '../components/FootageBin';
import { ScriptPanel } from '../components/ScriptPanel';
import { RenderButton } from '../components/RenderButton';
import { Timeline, type Selection } from '../components/Timeline';
import { Inspector } from '../components/Inspector';
import { placementFor } from '../selection';
import { AiSettings } from '../components/AiSettings';

export const Editor: React.FC<{ id: string }> = ({ id }) => {
  const [project, setProject] = useState<Project | null>(null);
  const [selectedBin, setSelectedBin] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [saveError, setSaveError] = useState('');
  const [left, setLeft] = useState<'footage' | 'script'>('footage');
  const [showStyle, setShowStyle] = useState(false);
  const [showExport, setShowExport] = useState(false);
  const [busy, setBusy] = useState('');
  const playerRef = useRef<PlayerRef>(null);
  const timer = useRef<number>();
  const latest = useRef<Project | null>(null);
  const past = useRef<Project[]>([]), future = useRef<Project[]>([]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => { api.get(id).then(p => { latest.current = p; setProject(p); }); }, [id]);

  const flush = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current);
    if (!latest.current) return false;
    setStatus('saving');
    try { await api.save(latest.current); setStatus('saved'); setSaveError(''); return true; }
    catch (e: any) { setStatus('error'); setSaveError(String(e?.message ?? e)); return false; }
  }, []);
  const commit = useCallback((next: Project, record = true) => {
    if (record && latest.current) { past.current.push(latest.current); if (past.current.length > 60) past.current.shift(); future.current = []; }
    latest.current = next; setProject(next);
    window.clearTimeout(timer.current); timer.current = window.setTimeout(flush, 800);
  }, [flush]);
  const update = useCallback((fn: (p: Project) => Project) => { if (latest.current) commit(fn(latest.current)); }, [commit]);
  /** state that came from the server (import, script, autocut): becomes the new base, keeps undo */
  const adopt = (p: Project) => { if (latest.current) past.current.push(latest.current); latest.current = p; setProject(p); };
  const undo = () => { const p = past.current.pop(); if (p && latest.current) { future.current.push(latest.current); commit(p, false); } };
  const redo = () => { const p = future.current.pop(); if (p && latest.current) { past.current.push(latest.current); commit(p, false); } };

  const timeline = useMemo(() => (project ? buildTimeline(project, previewSrc(project.id)) : null), [project]);
  if (!project || !timeline) return <div className="loading">กำลังเปิด…</div>;

  const addTo = (sectionId: string, key: string) => update(p => {
    const pl = placementFor(p, key);
    return pl ? { ...p, sections: p.sections.map(s => (s.sectionId === sectionId ? { ...s, enabled: true, placements: [...s.placements, pl] } : s)) } : p;
  });
  const setSection = (s: SectionState) => update(p => ({ ...p, sections: p.sections.map(x => (x.sectionId === s.sectionId ? s : x)) }));
  const onDragEnd = (e: DragEndEvent) => {
    const sectionId = e.over ? String(e.over.id).replace(/^drop:/, '') : null;
    if (sectionId) addTo(sectionId, String(e.active.id));
  };
  const runAutocut = async () => {
    const filled = project.sections.some(s => s.placements.length);
    if (filled && !confirm(project.script?.text ? 'ตัดใหม่ทั้งหมดตามโครงสคริปต์? ช็อตที่จัดไว้ตอนนี้จะถูกแทนที่ (กดย้อนกลับได้)' : 'ตัดใหม่ทั้งหมด? ช็อตที่จัดไว้ตอนนี้จะถูกแทนที่ (กดย้อนกลับได้)')) return;
    setBusy('กำลังตัดร่างแรก…');
    try {
      if (!(await flush())) return;
      const r = await api.autocut(project.id, filled);
      if ('jobId' in r) {
        for (;;) {
          const st = await api.autocutStatus(r.jobId);
          setBusy(st.stage === 'look' ? `🤖 AI กำลังดูคลิป ${st.progress}/${st.total}…` : st.stage === 'match' ? '🤖 AI กำลังเลือกช็อตตามสคริปต์…' : 'กำลังเตรียมฟุตเทจ…');
          if (st.done) {
            if (st.error) throw new Error(st.error);
            if (st.project) adopt(st.project);
            if (st.warning) alert(st.warning);
            break;
          }
          await new Promise(res => setTimeout(res, 1000));
        }
      } else adopt(r);
      setSelection(null);
    }
    catch (e: any) { alert(`Autocut ไม่สำเร็จ: ${e.message}`); }
    finally { setBusy(''); }
  };
  const [lo, hi] = targetSecFor(project.reviewType);

  return (
    <div className="editor dark">
      <div className="topbar">
        <a href="#/" className="back">‹</a>
        <input className="title" value={project.name} onChange={e => update(p => ({ ...p, name: e.target.value }))} />
        <span className="muted small">{TYPE_LABEL[project.reviewType]}</span>
        <button className="autocut" onClick={runAutocut} disabled={!!busy || !project.clips.length}>✨ Autocut</button>
        {busy && <span className="muted small">{busy}</span>}
        <span className={`status ${status}`} title={saveError}>{status === 'saving' ? 'กำลังบันทึก…' : status === 'error' ? '⚠ บันทึกไม่สำเร็จ' : 'บันทึกแล้ว'}</span>
        <button className="icon" title="ย้อนกลับ" onClick={undo} disabled={!past.current.length}>↶</button>
        <button className="icon" title="ทำซ้ำ" onClick={redo} disabled={!future.current.length}>↷</button>
        <div className="style-wrap">
          <button className="ghost" onClick={() => setShowStyle(!showStyle)}>ตั้งค่า</button>
          {showStyle && (
            <div className="popover">
              <label>ฟอนต์
                <select value={project.style.bodyFont} onChange={e => update(p => ({ ...p, style: { ...p.style, bodyFont: e.target.value as BodyFont } }))}>
                  <option value="Mali">Mali (กลม น่ารัก)</option>
                  <option value="IBM Plex Sans Thai Looped">IBM Plex Thai Looped (เรียบ)</option>
                </select>
              </label>
              <label>สีรอง <input type="color" value={project.style.accent} onChange={e => update(p => ({ ...p, style: { ...p.style, accent: e.target.value } }))} /></label>
              <label><input type="checkbox" checked={project.audio.keepOriginal} onChange={e => update(p => ({ ...p, audio: { ...p.audio, keepOriginal: e.target.checked } }))} /> เก็บเสียงจริงในคลิป</label>
              <AiSettings />
              {project.audio.keepOriginal && <label>ความดัง <input type="range" min={0} max={1} step={0.05} value={project.audio.volume} onChange={e => update(p => ({ ...p, audio: { ...p.audio, volume: Number(e.target.value) } }))} /></label>}
            </div>
          )}
        </div>
        <div className="style-wrap">
          <button className="export" onClick={() => setShowExport(!showExport)}>Export</button>
          {showExport && <div className="popover"><RenderButton projectId={project.id} disabled={timeline.durationInFrames === 0} beforeRender={flush} /></div>}
        </div>
      </div>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="workspace">
          <aside className="side">
            <div className="tabs">
              <button className={left === 'footage' ? 'on' : ''} onClick={() => setLeft('footage')}>ฟุตเทจ</button>
              <button className={left === 'script' ? 'on' : ''} onClick={() => setLeft('script')}>สคริปต์{project.script ? ' ✓' : ''}</button>
            </div>
            {left === 'footage'
              ? <FootageBin project={project} selected={selectedBin} onSelect={setSelectedBin}
                  onImported={p => { if (latest.current) latest.current = { ...latest.current, clips: p.clips }; setProject(prev => prev && { ...prev, clips: p.clips }); }} />
              : <ScriptPanel project={project} beforeApply={flush} onClose={() => setLeft('footage')} onApplied={adopt} />}
          </aside>
          <main className="stage">
            <div className="player" data-testid="preview">
              {timeline.durationInFrames > 0
                ? <Player ref={playerRef} component={FeemReel as any} inputProps={{ timeline }} durationInFrames={timeline.durationInFrames}
                    compositionWidth={1080} compositionHeight={1920} fps={FPS} controls clickToPlay style={{ height: '100%', aspectRatio: '9 / 16' }} acknowledgeRemotionLicense />
                : <div className="empty">นำเข้าฟุตเทจ แล้วกด ✨ Autocut</div>}
            </div>
            <div className="meta">
              <span>ยาว {(timeline.durationInFrames / FPS).toFixed(1)} วิ <span className="muted">(เป้า {lo}–{hi})</span></span>
              {timeline.warnings.filter(w => !w.startsWith('ยาว')).map(w => <span key={w} className="warn-chip">{w}</span>)}
            </div>
          </main>
          <Inspector project={project} timeline={timeline} selection={selection} selectedBin={selectedBin}
            onSection={setSection} onTrim={(r, sec) => update(p => trimShot(p, r, sec))}
            onReplace={(r, c) => update(p => replaceShot(p, r, c))}
            onRemove={(r: ShotRef) => { update(p => removeShot(p, r)); setSelection(null); }}
            onMirror={r => update(p => ({ ...p, sections: p.sections.map(s => (s.sectionId === r.sectionId ? { ...s, placements: s.placements.map((pl, i) => (i === r.index ? { ...pl, mirror: !pl.mirror } : pl)) } : s)) }))}
            onSwap={(a, b) => update(p => swapSections(p, a, b))} onAddSelected={sid => selectedBin && addTo(sid, selectedBin)} />
        </div>
        <Timeline project={project} timeline={timeline} playerRef={playerRef} selection={selection} onSelect={s => { setSelection(s); if (s && s.kind !== 'shot') { const o = timeline.overlays.find(x => x.sectionId === s.sectionId); if (o) { playerRef.current?.pause(); playerRef.current?.seekTo(o.fromFrame + Math.min(20, o.durationInFrames - 1)); } } }}
          onTrim={(r, sec) => update(p => trimShot(p, r, sec))}
          onMove={(from, to) => { update(p => moveShot(p, from, to)); setSelection({ kind: 'shot', ref: to }); }} />
      </DndContext>
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import type { PlayerRef } from '@remotion/player';
import type { BodyFont, Project, SectionState } from '../../src/shared/types';
import { buildTimeline } from '../../src/shared/timeline';
import { api, previewSrc, TYPE_LABEL } from '../api';
import { FootageBin } from '../components/FootageBin';
import { StructureBoard } from '../components/StructureBoard';
import { PreviewPane } from '../components/PreviewPane';
import { RenderButton } from '../components/RenderButton';
import { ScriptPanel } from '../components/ScriptPanel';
import { placementFor } from '../selection';

export const Editor: React.FC<{ id: string }> = ({ id }) => {
  const [project, setProject] = useState<Project | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [showStyle, setShowStyle] = useState(false);
  const [showScript, setShowScript] = useState(false);
  const playerRef = useRef<PlayerRef>(null);
  const timer = useRef<number>();
  const latest = useRef<Project | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => { api.get(id).then(p => { latest.current = p; setProject(p); }); }, [id]);

  const [saveError, setSaveError] = useState('');
  const flush = useCallback(async (): Promise<boolean> => {
    window.clearTimeout(timer.current);
    if (!latest.current) return false;
    setStatus('saving');
    try { await api.save(latest.current); setStatus('saved'); setSaveError(''); return true; }
    catch (e: any) { setStatus('error'); setSaveError(String(e?.message ?? e)); return false; }
  }, []);

  const update = useCallback((fn: (p: Project) => Project) => {
    setProject(prev => {
      if (!prev) return prev;
      const next = fn(prev);
      latest.current = next;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 800);
      return next;
    });
  }, [flush]);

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
  const seek = (sectionId: string) => {
    const o = timeline.overlays.find(x => x.sectionId === sectionId);
    if (o) { playerRef.current?.pause(); playerRef.current?.seekTo(o.fromFrame + Math.min(20, o.durationInFrames - 1)); }
  };

  return (
    <div className="editor">
      <div className="topbar">
        <a href="#/" className="back">‹ งานทั้งหมด</a>
        <input className="title" value={project.name} onChange={e => update(p => ({ ...p, name: e.target.value }))} />
        <span className="muted">{TYPE_LABEL[project.reviewType]}</span>
        <span className={`status ${status}`} title={saveError}>{status === 'saving' ? 'กำลังบันทึก…' : status === 'error' ? '⚠ บันทึกไม่สำเร็จ' : 'บันทึกแล้ว'}</span>
        <button className={`secondary ${project.script ? 'has' : ''}`} onClick={() => setShowScript(!showScript)}>สคริปต์</button>
        <div className="style-wrap">
          <button className="secondary" onClick={() => setShowStyle(!showStyle)}>ตั้งค่าสไตล์</button>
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
              {project.audio.keepOriginal && (
                <label>ความดัง <input type="range" min={0} max={1} step={0.05} value={project.audio.volume} onChange={e => update(p => ({ ...p, audio: { ...p.audio, volume: Number(e.target.value) } }))} /></label>
              )}
            </div>
          )}
        </div>
      </div>
      {showScript && <ScriptPanel project={project} beforeApply={flush} onClose={() => setShowScript(false)}
        onApplied={p => { latest.current = p; setProject(p); }} />}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="cols">
          <FootageBin project={project} selected={selected} onSelect={setSelected} onImported={p => { if (latest.current) latest.current = { ...latest.current, clips: p.clips }; setProject(prev => prev && { ...prev, clips: p.clips }); }} />
          <StructureBoard project={project} selected={selected} onSection={setSection} onSeek={seek} onAddSelected={id => selected && addTo(id, selected)} />
          <PreviewPane timeline={timeline} reviewType={project.reviewType} playerRef={playerRef}>
            <RenderButton projectId={project.id} disabled={timeline.durationInFrames === 0} beforeRender={flush} />
          </PreviewPane>
        </div>
      </DndContext>
    </div>
  );
};

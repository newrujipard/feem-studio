import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { Player, type PlayerRef } from '@remotion/player';
import type { BodyFont, Project, SectionState } from '../../src/shared/types';
import { buildTimeline, FPS } from '../../src/shared/timeline';
import { targetSecFor } from '../../src/shared/templates';
import { addText, duplicateShot, freezeAt, lookToAll, moveShot, removeShot, removeText, replaceShot, setShot, splitShot, swapSections, trimLeft, trimRight, trimShot, updateText, type ShotRef } from '../../src/shared/edit';
import { Toolbar, type Tool } from '../components/Toolbar';
import { TextPanel } from '../components/TextPanel';
import { FontSelect } from '../components/FontSelect';
import { useUserFonts } from '../userFonts';
import { usePlayerFrame } from '../usePlayerFrame';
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

  const userFonts = useUserFonts();
  const timeline = useMemo(() => (project ? { ...buildTimeline(project, previewSrc(project.id)), fonts: userFonts.timelineFonts } : null), [project, userFonts.fonts]);
  const frame = usePlayerFrame(playerRef, !!timeline && timeline.durationInFrames > 0);

  // the shot the tools act on: the selected one if the playhead is on it, else the one under the playhead
  const target = (): { ref: ShotRef; at: number } | null => {
    if (!timeline) return null;
    const inside = (x: typeof timeline.shots[number]) => frame >= x.fromFrame && frame < x.fromFrame + x.durationInFrames;
    const chosen = selection?.kind === 'shot' ? timeline.shots.find(x => x.sectionId === selection.ref.sectionId && x.index === selection.ref.index) : undefined;
    const sh = chosen && inside(chosen) ? chosen : timeline.shots.find(inside);
    return sh ? { ref: { sectionId: sh.sectionId!, index: sh.index! }, at: (frame - sh.fromFrame) / FPS } : null;
  };
  const selectedShot = (): ShotRef | null => (selection?.kind === 'shot' ? selection.ref : target()?.ref ?? null);
  const act = (fn: (p: Project, t: { ref: ShotRef; at: number }) => Project) => { const t = target(); if (t) update(p => fn(p, t)); };
  const tools: Tool[] = [
    { id: 'split', icon: '✂', label: 'แยก', keys: '⌘B', run: () => act((p, t) => splitShot(p, t.ref, t.at)) },
    { id: 'left', icon: '⇤', label: 'ลบซ้าย', keys: 'Q', run: () => act((p, t) => trimLeft(p, t.ref, t.at)) },
    { id: 'right', icon: '⇥', label: 'ลบขวา', keys: 'W', run: () => act((p, t) => trimRight(p, t.ref, t.at)) },
    { id: 'delete', icon: '🗑', label: 'ลบ', keys: 'Delete', run: () => deleteSelected() },
    { id: 'duplicate', icon: '⧉', label: 'ทำซ้ำ', keys: '⌘D', run: () => { const r = selectedShot(); if (r) update(p => duplicateShot(p, r)); } },
    { id: 'freeze', icon: '❄', label: 'ค้างภาพ', keys: 'F', run: () => act((p, t) => freezeAt(p, t.ref, t.at)) },
    { id: 'mirror', icon: '↔', label: 'กลับภาพ', keys: 'M', run: () => { const r = selectedShot(); if (r) update(p => setShot(p, r, { mirror: !p.sections.find(s => s.sectionId === r.sectionId)!.placements[r.index].mirror })); } },
    { id: 'picture', icon: '🎨', label: 'ปรับภาพ', run: () => { const r = selectedShot(); if (r) setSelection({ kind: 'shot', ref: r, tab: 'picture' }); } },
    { id: 'speed', icon: '⏩', label: 'ความเร็ว', run: () => { const r = selectedShot(); if (r) setSelection({ kind: 'shot', ref: r, tab: 'speed' }); } },
    { id: 'text', icon: 'T', label: 'ข้อความ', keys: 'T', run: () => addFreeText() },
  ].map(t => ({ ...t, disabled: !timeline || timeline.durationInFrames === 0 }));
  function deleteSelected() {
    if (selection?.kind === 'free') { update(p => removeText(p, selection.id)); setSelection(null); return; }
    if (selection?.kind === 'shot') { update(p => removeShot(p, selection.ref)); setSelection(null); }
  }
  function addFreeText() {
    if (!latest.current) return;
    const next = addText(latest.current, frame / FPS);
    commit(next);
    setSelection({ kind: 'free', id: next.texts!.at(-1)!.id });
  }
  const keysRef = useRef<(e: KeyboardEvent) => void>(() => {});
  keysRef.current = (e: KeyboardEvent) => {
    const el = e.target as HTMLElement;
    if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)) return;
    const cmd = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
    const p = playerRef.current, total = timeline?.durationInFrames ?? 0;
    const seek = (f: number) => { p?.pause(); p?.seekTo(Math.max(0, Math.min(total - 1, f))); };
    const run = (id: string) => tools.find(t => t.id === id)?.run();
    if (k === ' ') { if (p) (p.isPlaying() ? p.pause() : p.play()); }
    else if (k === 'arrowleft') seek(frame - (e.shiftKey ? FPS : 1));
    else if (k === 'arrowright') seek(frame + (e.shiftKey ? FPS : 1));
    else if (cmd && k === 'z') { if (e.shiftKey) redo(); else undo(); }
    else if (cmd && k === 'b') run('split');
    else if (cmd && k === 'd') run('duplicate');
    else if (cmd) return;
    else if (k === 's') run('split');
    else if (k === 'q') run('left');
    else if (k === 'w') run('right');
    else if (k === 'f') run('freeze');
    else if (k === 'm') run('mirror');
    else if (k === 't') run('text');
    else if (k === 'delete' || k === 'backspace') deleteSelected();
    else return;
    e.preventDefault();
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => keysRef.current(e);
    addEventListener('keydown', h);
    return () => removeEventListener('keydown', h);
  }, []);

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
                <FontSelect value={project.style.bodyFont} fonts={userFonts.fonts} onAdd={userFonts.add} onChange={f => update(p => ({ ...p, style: { ...p.style, bodyFont: f as BodyFont } }))} />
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
          {selection?.kind === 'free' && project.texts?.find(t => t.id === selection.id)
            ? <TextPanel t={project.texts.find(t => t.id === selection.id)!} total={timeline.durationInFrames / FPS} fonts={userFonts.fonts} onAddFont={userFonts.add}
                onChange={patch => update(p => updateText(p, selection.id, patch))} onRemove={() => { update(p => removeText(p, selection.id)); setSelection(null); }} />
            : <Inspector project={project} timeline={timeline} selection={selection} selectedBin={selectedBin}
            onSection={setSection} onTrim={(r, sec) => update(p => trimShot(p, r, sec))}
            onReplace={(r, c) => update(p => replaceShot(p, r, c))}
            onRemove={(r: ShotRef) => { update(p => removeShot(p, r)); setSelection(null); }}
            onMirror={r => update(p => ({ ...p, sections: p.sections.map(s => (s.sectionId === r.sectionId ? { ...s, placements: s.placements.map((pl, i) => (i === r.index ? { ...pl, mirror: !pl.mirror } : pl)) } : s)) }))}
            onSwap={(a, b) => update(p => swapSections(p, a, b))} onAddSelected={sid => selectedBin && addTo(sid, selectedBin)}
            onPatch={(r, patch) => update(p => setShot(p, r, patch))} onLookAll={look => update(p => lookToAll(p, look))} />}
        </div>
        <Timeline project={project} timeline={timeline} playerRef={playerRef} selection={selection} tools={<Toolbar tools={tools} />}
          onMoveText={(id, fromSec) => update(p => updateText(p, id, { fromSec }))}
          onSelect={s => { setSelection(s); if (s && (s.kind === 'section' || s.kind === 'text')) { const o = timeline.overlays.find(x => x.sectionId === s.sectionId); if (o) { playerRef.current?.pause(); playerRef.current?.seekTo(o.fromFrame + Math.min(20, o.durationInFrames - 1)); } } }}
          onTrim={(r, sec) => update(p => trimShot(p, r, sec))}
          onMove={(from, to) => { update(p => moveShot(p, from, to)); setSelection({ kind: 'shot', ref: to }); }} />
      </DndContext>
    </div>
  );
};

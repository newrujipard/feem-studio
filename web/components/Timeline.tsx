import React, { useEffect, useRef, useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import type { PlayerRef } from '@remotion/player';
import type { Project } from '../../src/shared/types';
import { defsFor } from '../../src/shared/templates';
import { FPS, type Timeline as TL } from '../../src/shared/timeline';
import { frameSrc } from '../api';
import { PRESET_LABEL } from '../labels';
import type { ShotRef } from '../../src/shared/edit';
import type { ShotTab } from './ShotTools';
import { usePlayerFrame } from '../usePlayerFrame';

export type Selection = { kind: 'shot'; ref: ShotRef; tab?: ShotTab } | { kind: 'text'; sectionId: string } | { kind: 'section'; sectionId: string } | { kind: 'free'; id: string } | null;

const SECTION_HUE = ['#F7B8CF', '#9AD3F5', '#FFE27A', '#C9B6F2', '#A8E6CF', '#FFC09F', '#B5EAD7', '#E2C2FF', '#FFDAC1', '#C7CEEA'];
const fmt = (sec: number) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;

const Chip: React.FC<{ id: string; label: string; color: string; empty: boolean; off: boolean; active: boolean; onClick: () => void }> = ({ id, label, color, empty, off, active, onClick }) => {
  const { setNodeRef, isOver } = useDroppable({ id: `drop:${id}` });
  return (
    <button ref={setNodeRef} data-testid={`chip-${id}`} onClick={onClick}
      className={`chip ${empty ? 'empty' : ''} ${off ? 'off' : ''} ${active ? 'active' : ''} ${isOver ? 'over' : ''}`} style={{ borderColor: color }}>
      <span className="dot" style={{ background: color }} />{label}
    </button>
  );
};

export const Timeline: React.FC<{
  project: Project; timeline: TL; playerRef: React.RefObject<PlayerRef>; selection: Selection; onSelect: (s: Selection) => void;
  onTrim: (ref: ShotRef, sec: number) => void; onMove: (from: ShotRef, to: ShotRef) => void;
  onMoveText: (id: string, fromSec: number) => void; tools?: React.ReactNode;
}> = ({ project, timeline, playerRef, selection, onSelect, onTrim, onMove, onMoveText, tools }) => {
  const [pps, setPps] = useState(70);
  const frame = usePlayerFrame(playerRef, timeline.durationInFrames > 0);
  const [textDrag, setTextDrag] = useState<{ id: string; startX: number; from: number; dx: number } | null>(null);
  const [drag, setDrag] = useState<{ kind: 'trim' | 'move'; ref: ShotRef; startX: number; dx: number } | null>(null);
  const tracks = useRef<HTMLDivElement>(null);
  const defs = defsFor(project);
  const color = (id: string) => SECTION_HUE[Math.max(0, project.sections.findIndex(s => s.sectionId === id)) % SECTION_HUE.length];
  const label = (id: string) => project.sections.find(s => s.sectionId === id)?.label ?? defs.get(id)?.label ?? id;

  useEffect(() => {
    if (!textDrag) return;
    const move = (e: PointerEvent) => setTextDrag(d => (d ? { ...d, dx: e.clientX - d.startX } : d));
    const up = (e: PointerEvent) => {
      const d = textDrag; setTextDrag(null);
      if (Math.abs(e.clientX - d.startX) > 4) onMoveText(d.id, Math.max(0, Math.round((d.from + (e.clientX - d.startX) / pps) * 10) / 10));
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up, { once: true });
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  }, [textDrag?.id]);

  const total = timeline.durationInFrames / FPS;
  const width = Math.max(600, (total + 2) * pps);
  const seekAt = (clientX: number) => {
    const r = tracks.current!.getBoundingClientRect();
    const sec = Math.max(0, (clientX - r.left + tracks.current!.scrollLeft - 8) / pps);
    playerRef.current?.pause(); playerRef.current?.seekTo(Math.min(timeline.durationInFrames - 1, Math.round(sec * FPS)));
  };

  // pointer drag: trim (right handle) or move (block body)
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => setDrag(d => (d ? { ...d, dx: e.clientX - d.startX } : d));
    const up = (e: PointerEvent) => {
      const d = drag;
      setDrag(null);
      const shot = timeline.shots.find(s => s.sectionId === d.ref.sectionId && s.index === d.ref.index);
      if (!shot) return;
      if (d.kind === 'trim') onTrim(d.ref, Math.max(0.1, shot.durationInFrames / FPS + (e.clientX - d.startX) / pps));
      else if (Math.abs(e.clientX - d.startX) > 6) {
        const x = (shot.fromFrame / FPS + (e.clientX - d.startX) / pps + shot.durationInFrames / FPS / 2) * FPS;
        const target = timeline.shots.find(s => x >= s.fromFrame && x < s.fromFrame + s.durationInFrames) ?? timeline.shots.at(-1)!;
        const after = x > target.fromFrame + target.durationInFrames / 2;
        let index = target.index! + (after ? 1 : 0);
        if (target.sectionId === d.ref.sectionId && d.ref.index < index) index--;
        onMove(d.ref, { sectionId: target.sectionId!, index });
      }
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up, { once: true });
    return () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
  }, [drag?.ref.sectionId, drag?.ref.index, drag?.kind]);

  const ticks = Array.from({ length: Math.ceil(total) + 2 }, (_, i) => i);
  const sel = (s: TL['shots'][number]) => selection?.kind === 'shot' && selection.ref.sectionId === s.sectionId && selection.ref.index === s.index;

  return (
    <div className="timeline">
      {tools}
      <div className="tl-bar">
        <span className="time">{fmt(frame / FPS)} / {fmt(total)}</span>
        <div className="chips">
          {project.sections.map(s => (
            <Chip key={s.sectionId} id={s.sectionId} label={label(s.sectionId)} color={color(s.sectionId)} empty={!s.placements.length} off={!s.enabled}
              active={(selection?.kind === 'section' || selection?.kind === 'text') && selection.sectionId === s.sectionId}
              onClick={() => onSelect({ kind: 'section', sectionId: s.sectionId })} />
          ))}
        </div>
        <div className="zoom"><button onClick={() => setPps(p => Math.max(20, p / 1.4))}>−</button><button onClick={() => setPps(p => Math.min(300, p * 1.4))}>+</button></div>
      </div>
      <div className="tl-scroll" ref={tracks}>
        <div className="tl-inner" style={{ width }}>
          <div className="ruler" onClick={e => seekAt(e.clientX)}>
            {ticks.map(t => <span key={t} style={{ left: 8 + t * pps }}>{t % 2 === 0 ? fmt(t) : '·'}</span>)}
          </div>
          <div className="track video" data-testid="track-video" onClick={e => { if (e.target === e.currentTarget) seekAt(e.clientX); }}>
            {timeline.shots.map(s => {
              const clip = project.clips.find(c => c.id === s.clipId)!;
              const ref = { sectionId: s.sectionId!, index: s.index! };
              const dragging = drag && drag.ref.sectionId === ref.sectionId && drag.ref.index === ref.index;
              const w = s.durationInFrames / FPS * pps + (dragging && drag!.kind === 'trim' ? drag!.dx : 0);
              const first = timeline.shots.find(x => x.sectionId === s.sectionId) === s;
              return (
                <div key={`${s.sectionId}-${s.index}`} data-testid="block" className={`block ${sel(s) ? 'sel' : ''} ${dragging && drag!.kind === 'move' ? 'moving' : ''}`}
                  style={{ left: 8 + s.fromFrame / FPS * pps + (dragging && drag!.kind === 'move' ? drag!.dx : 0), width: Math.max(8, w - 2), borderTopColor: color(s.sectionId!),
                    backgroundImage: `url(${frameSrc(project.id, clip, (s.trimStartFrame / FPS) + 0.4)})`, transform: s.mirror ? 'scaleX(-1)' : undefined }}
                  onPointerDown={e => { if ((e.target as HTMLElement).dataset.handle) return; onSelect({ kind: 'shot', ref }); setDrag({ kind: 'move', ref, startX: e.clientX, dx: 0 }); }}>
                  {first && <span className="sec" style={{ background: color(s.sectionId!), transform: s.mirror ? 'scaleX(-1)' : undefined }}>{label(s.sectionId!)}</span>}
                  <span className="dur" style={{ transform: s.mirror ? 'scaleX(-1)' : undefined }}>{(s.durationInFrames / FPS).toFixed(1)}s</span>
                  <span className="handle" data-handle="1" data-testid="trim-handle" onPointerDown={e => { e.stopPropagation(); onSelect({ kind: 'shot', ref }); setDrag({ kind: 'trim', ref, startX: e.clientX, dx: 0 }); }} />
                </div>
              );
            })}
            {timeline.transitions.map((t, i) => <span key={i} className="tr" title={t.id} style={{ left: 8 + (t.atFrame + t.durationInFrames / 2) / FPS * pps - 9 }}>⋈</span>)}
            {timeline.shots.slice(1).map(s => (
              <button key={`cut-${s.sectionId}-${s.index}`} className="cutpoint" title="เลือกทรานซิชัน" data-testid="cutpoint"
                style={{ left: 8 + s.fromFrame / FPS * pps - 9 }} onClick={() => onSelect({ kind: 'shot', ref: { sectionId: s.sectionId!, index: s.index! }, tab: 'transition' })} />
            ))}
          </div>
          <div className="track text" data-testid="track-text">
            {timeline.overlays.filter(o => o.presetId !== 'none').map(o => {
              const txt = Object.values(o.fields).find(v => v?.trim()) ?? PRESET_LABEL[o.presetId] ?? o.presetId;
              const active = selection?.kind === 'text' && selection.sectionId === o.sectionId;
              return (
                <div key={o.sectionId} data-testid={`textbar-${o.sectionId}`} className={`bar ${active ? 'sel' : ''}`} onClick={() => onSelect({ kind: 'text', sectionId: o.sectionId })}
                  style={{ left: 8 + o.fromFrame / FPS * pps, width: Math.max(16, o.durationInFrames / FPS * pps - 2) }}>
                  {o.presetId === 'lookLabel' || o.presetId === 'lookWith' ? `Look ${o.index} · ${txt}` : txt.split('\n')[0]}
                </div>
              );
            })}
          </div>
          <div className="track free" data-testid="track-free">
            {(timeline.texts ?? []).map(t => {
              const dragging = textDrag?.id === t.id;
              return (
                <div key={t.id} data-testid="free-bar" className={`fbar ${selection?.kind === 'free' && selection.id === t.id ? 'sel' : ''}`}
                  style={{ left: 8 + t.fromFrame / FPS * pps + (dragging ? textDrag!.dx : 0), width: Math.max(16, t.durationInFrames / FPS * pps - 2) }}
                  onPointerDown={e => { onSelect({ kind: 'free', id: t.id }); setTextDrag({ id: t.id, startX: e.clientX, from: t.fromFrame / FPS, dx: 0 }); }}>
                  T {t.text.split('\n')[0]}
                </div>
              );
            })}
          </div>
          <div className="track audio">
            {project.audio.keepOriginal && timeline.shots.map(s => (
              <div key={`a-${s.sectionId}-${s.index}`} className={`wave ${s.volume === 1 ? 'loud' : ''}`}
                style={{ left: 8 + s.fromFrame / FPS * pps, width: Math.max(4, s.durationInFrames / FPS * pps - 2) }} />
            ))}
          </div>
          <div className="playhead" style={{ left: 8 + frame / FPS * pps }} />
        </div>
      </div>
    </div>
  );
};

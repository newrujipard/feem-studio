import React from 'react';
import type { Placement, ShotLook } from '../../src/shared/types';
import { allTransitionIds, type TransitionId } from '../../src/shared/templates';
import { FILTERS } from '../../remotion/look';
import { TRANSITION_LABEL } from '../labels';

export type ShotTab = 'base' | 'picture' | 'speed' | 'transition';
const DEFAULT_LOOK: ShotLook = { scale: 1, x: 0, y: 0, brightness: 1, contrast: 1, saturation: 1, warmth: 0 };

const Slider: React.FC<{ label: string; value: number; min: number; max: number; step: number; fmt?: (v: number) => string; onChange: (v: number) => void; testid?: string }> =
  ({ label, value, min, max, step, fmt, onChange, testid }) => (
    <label className="slider">
      <span>{label}<b>{fmt ? fmt(value) : value}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={e => onChange(Number(e.target.value))} data-testid={testid} />
    </label>
  );
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Picture (zoom, position, colour, filters), speed & sound, and the transition into this shot. */
export const ShotTools: React.FC<{ tab: ShotTab; pl: Placement; onPatch: (patch: Partial<Placement>) => void; onLookAll: (look: ShotLook) => void }> =
  ({ tab, pl, onPatch, onLookAll }) => {
    const look = { ...DEFAULT_LOOK, ...pl.look };
    const setLook = (patch: Partial<ShotLook>) => onPatch({ look: { ...look, ...patch } });
    if (tab === 'picture') return (
      <div className="tools" data-testid="tools-picture">
        <h4>ซูม / ครอป</h4>
        <Slider label="ซูม" value={look.scale} min={1} max={3} step={0.05} fmt={v => `${v.toFixed(2)}×`} onChange={v => setLook({ scale: v })} testid="zoom" />
        <Slider label="เลื่อนซ้าย-ขวา" value={look.x} min={-40} max={40} step={1} fmt={v => `${v}%`} onChange={v => setLook({ x: v })} />
        <Slider label="เลื่อนขึ้น-ลง" value={look.y} min={-40} max={40} step={1} fmt={v => `${v}%`} onChange={v => setLook({ y: v })} />
        <h4>ฟิลเตอร์</h4>
        <div className="filters">
          {FILTERS.map(f => (
            <button key={f.name} className={(look.filter ?? 'ปกติ') === f.name ? 'on' : ''} data-testid={`filter-${f.name}`}
              onClick={() => setLook({ ...f.look, filter: f.name })}>
              <span className="swatch" style={{ filter: `brightness(${f.look.brightness}) contrast(${f.look.contrast}) saturate(${f.look.saturation}) sepia(${Math.max(0, f.look.warmth) * 0.5})` }} />{f.name}
            </button>
          ))}
        </div>
        <h4>ปรับสี</h4>
        <Slider label="ความสว่าง" value={look.brightness} min={0.5} max={1.5} step={0.01} fmt={pct} onChange={v => setLook({ brightness: v, filter: undefined })} />
        <Slider label="คอนทราสต์" value={look.contrast} min={0.5} max={1.5} step={0.01} fmt={pct} onChange={v => setLook({ contrast: v, filter: undefined })} />
        <Slider label="ความสดของสี" value={look.saturation} min={0} max={2} step={0.01} fmt={pct} onChange={v => setLook({ saturation: v, filter: undefined })} />
        <Slider label="โทนอุ่น-เย็น" value={look.warmth} min={-1} max={1} step={0.05} fmt={v => (v > 0 ? `อุ่น ${Math.round(v * 100)}` : v < 0 ? `เย็น ${Math.round(-v * 100)}` : '0')} onChange={v => setLook({ warmth: v, filter: undefined })} />
        <div className="btns">
          <button onClick={() => onLookAll(look)} data-testid="look-all">ใช้สีนี้กับทุกช็อต</button>
          <button onClick={() => onPatch({ look: undefined })}>รีเซ็ต</button>
        </div>
      </div>
    );
    if (tab === 'speed') {
      const sp = pl.speed ?? 1, vol = pl.volume;
      return (
        <div className="tools" data-testid="tools-speed">
          <h4>ความเร็ว</h4>
          <div className="chips-row">
            {[0.5, 0.75, 1, 1.5, 2, 3].map(v => <button key={v} className={sp === v ? 'on' : ''} data-testid={`speed-${v}`} onClick={() => onPatch({ speed: v === 1 ? undefined : v })}>{v}×</button>)}
          </div>
          <Slider label="ปรับละเอียด" value={sp} min={0.25} max={4} step={0.05} fmt={v => `${v.toFixed(2)}×`} onChange={v => onPatch({ speed: v === 1 ? undefined : v })} />
          {pl.freeze !== undefined && <Slider label="ค้างภาพนาน" value={pl.freeze} min={0.3} max={5} step={0.1} fmt={v => `${v.toFixed(1)} วิ`} onChange={v => onPatch({ freeze: v })} />}
          <h4>เสียงของช็อตนี้</h4>
          <div className="chips-row">
            <button className={vol === undefined ? 'on' : ''} onClick={() => onPatch({ volume: undefined })}>ตามโปรเจกต์</button>
            <button className={vol === 0 ? 'on' : ''} onClick={() => onPatch({ volume: 0 })} data-testid="mute">🔇 ปิดเสียง</button>
            <button className={vol === 1 ? 'on' : ''} onClick={() => onPatch({ volume: 1 })}>🔊 เต็ม</button>
          </div>
          <Slider label="ระดับเสียง" value={vol ?? 0.3} min={0} max={1} step={0.05} fmt={pct} onChange={v => onPatch({ volume: v })} />
        </div>
      );
    }
    if (tab === 'transition') return (
      <div className="tools" data-testid="tools-transition">
        <h4>ทรานซิชันก่อนเข้าช็อตนี้</h4>
        <div className="trans-grid">
          <button className={pl.transition === undefined ? 'on' : ''} onClick={() => onPatch({ transition: undefined })}>ตามแบบ (อัตโนมัติ)</button>
          {(['cut', ...allTransitionIds()] as TransitionId[]).map(t => (
            <button key={t} className={pl.transition === t ? 'on' : ''} data-testid={`trans-${t}`} onClick={() => onPatch({ transition: t })}>{TRANSITION_LABEL[t] ?? t}</button>
          ))}
        </div>
      </div>
    );
    return null;
  };

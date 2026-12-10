import React from 'react';
import type { FreeText, TextStyle } from '../../src/shared/types';
import { FontSelect } from './FontSelect';
import type { UserFont } from '../userFonts';

const COLORS = ['#FFFFFF', '#2B2226', '#F7B8CF', '#E2558B', '#FFE27A', '#9AD3F5', '#C9B6F2', '#A8E6CF'];
const STYLES: [TextStyle, string][] = [['outline', 'ขอบดำ'], ['box', 'กล่องขาว'], ['shadow', 'เงา'], ['plain', 'ธรรมดา']];

/** Edit a free text layer: words, font, size, colour, look, where and when. */
export const TextPanel: React.FC<{ t: FreeText; total: number; fonts: UserFont[]; onAddFont: (f: File) => Promise<UserFont>;
  onChange: (patch: Partial<FreeText>) => void; onRemove: () => void }> = ({ t, total, fonts, onAddFont, onChange, onRemove }) => (
  <aside className="inspector" data-testid="inspector-free-text">
    <h3>ข้อความ</h3>
    <textarea rows={3} value={t.text} onChange={e => onChange({ text: e.target.value })} data-testid="free-text-input" style={{ fontFamily: `"${t.font}", sans-serif` }} />
    <label>ฟอนต์ <FontSelect value={t.font} fonts={fonts} onAdd={onAddFont} onChange={font => onChange({ font })} /></label>
    <label className="slider"><span>ขนาด<b>{t.size}</b></span><input type="range" min={28} max={200} value={t.size} onChange={e => onChange({ size: Number(e.target.value) })} /></label>
    <div className="colors">
      {COLORS.map(c => <button key={c} className={t.color.toUpperCase() === c ? 'on' : ''} style={{ background: c }} onClick={() => onChange({ color: c })} aria-label={c} />)}
      <input type="color" value={t.color} onChange={e => onChange({ color: e.target.value })} />
    </div>
    <div className="chips-row">{STYLES.map(([s, l]) => <button key={s} className={t.style === s ? 'on' : ''} onClick={() => onChange({ style: s })}>{l}</button>)}</div>
    <h4>ตำแหน่ง</h4>
    <div className="chips-row">
      {([['บน', 18], ['กลาง', 50], ['ล่าง', 78]] as const).map(([l, y]) => <button key={l} onClick={() => onChange({ x: 50, y })}>{l}</button>)}
    </div>
    <label className="slider"><span>ซ้าย-ขวา<b>{t.x}%</b></span><input type="range" min={5} max={95} value={t.x} onChange={e => onChange({ x: Number(e.target.value) })} /></label>
    <label className="slider"><span>บน-ล่าง<b>{t.y}%</b></span><input type="range" min={5} max={95} value={t.y} onChange={e => onChange({ y: Number(e.target.value) })} /></label>
    <h4>เวลา</h4>
    <label className="slider"><span>เริ่มที่<b>{t.fromSec.toFixed(1)} วิ</b></span><input type="range" min={0} max={Math.max(0.1, total - 0.3)} step={0.1} value={t.fromSec} onChange={e => onChange({ fromSec: Number(e.target.value) })} /></label>
    <label className="slider"><span>ยาว<b>{t.durSec.toFixed(1)} วิ</b></span><input type="range" min={0.3} max={Math.max(0.5, total)} step={0.1} value={t.durSec} onChange={e => onChange({ durSec: Number(e.target.value) })} /></label>
    <div className="btns"><button onClick={onRemove} data-testid="free-text-delete">🗑 ลบข้อความ</button></div>
  </aside>
);

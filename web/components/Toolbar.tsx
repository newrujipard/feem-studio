import React, { useState } from 'react';

export interface Tool { id: string; icon: string; label: string; keys?: string; disabled?: boolean; on?: boolean; run: () => void }

export const SHORTCUTS: [string, string][] = [
  ['Space', 'เล่น / หยุด'], ['← →', 'ถอย / เดินหน้า 1 เฟรม'], ['Shift + ← →', 'ถอย / เดินหน้า 1 วินาที'],
  ['⌘B หรือ S', 'แยกคลิปตรงเส้นเวลา'], ['Q', 'ลบส่วนซ้ายของเส้นเวลา'], ['W', 'ลบส่วนขวาของเส้นเวลา'],
  ['Delete', 'ลบช็อต / ข้อความที่เลือก'], ['⌘D', 'ทำซ้ำช็อต'], ['F', 'ค้างภาพ 1 วิ'], ['M', 'กลับภาพซ้าย-ขวา'],
  ['T', 'เพิ่มข้อความ'], ['⌘Z / ⇧⌘Z', 'ย้อนกลับ / ทำซ้ำ'],
];

/** CapCut-style tool row above the timeline. */
export const Toolbar: React.FC<{ tools: Tool[] }> = ({ tools }) => {
  const [help, setHelp] = useState(false);
  return (
    <div className="tl-tools" data-testid="toolbar">
      {tools.map(t => (
        <button key={t.id} className={`tool ${t.on ? 'on' : ''}`} disabled={t.disabled} onClick={t.run} data-testid={`tool-${t.id}`}
          title={t.keys ? `${t.label} (${t.keys})` : t.label}>
          <span className="ico">{t.icon}</span><span className="lbl">{t.label}</span>
        </button>
      ))}
      <span className="grow" />
      <div className="style-wrap">
        <button className="tool" onClick={() => setHelp(!help)} title="คีย์ลัด"><span className="ico">⌨</span><span className="lbl">คีย์ลัด</span></button>
        {help && (
          <div className="popover keys">
            {SHORTCUTS.map(([k, d]) => <div key={k}><kbd>{k}</kbd><span>{d}</span></div>)}
          </div>
        )}
      </div>
    </div>
  );
};

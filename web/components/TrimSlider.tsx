import React from 'react';
import type { Clip, Placement } from '../../src/shared/types';

const MIN = 0.3;
export const TrimSlider: React.FC<{ clip: Clip; pl: Placement; onChange: (pl: Placement) => void }> = ({ clip, pl, onChange }) => {
  if (clip.kind === 'still') {
    return <label className="trim">ยาว <input type="number" min={MIN} step={0.1} value={pl.outSec ?? ''} placeholder="อัตโนมัติ"
      onChange={e => onChange({ ...pl, inSec: 0, outSec: e.target.value ? Math.max(MIN, Number(e.target.value)) : null })} /> วิ</label>;
  }
  const d = clip.durationSec;
  const auto = pl.outSec == null;
  return (
    <div className="trim">
      <label>เริ่ม {pl.inSec.toFixed(1)}s
        <input type="range" min={0} max={Math.max(0, d - MIN)} step={0.1} value={pl.inSec}
          onChange={e => { const v = Number(e.target.value); onChange({ ...pl, inSec: v, outSec: pl.outSec == null ? null : Math.max(pl.outSec, v + MIN) }); }} />
      </label>
      <label><input type="checkbox" checked={auto} onChange={e => onChange({ ...pl, outSec: e.target.checked ? null : Math.min(d, pl.inSec + 1.5) })} /> ความยาวอัตโนมัติ</label>
      {!auto && (
        <label>จบ {pl.outSec!.toFixed(1)}s
          <input type="range" min={pl.inSec + MIN} max={d} step={0.1} value={pl.outSec!} onChange={e => onChange({ ...pl, outSec: Number(e.target.value) })} />
        </label>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import { api } from '../api';

export const RenderButton: React.FC<{ projectId: string; disabled: boolean; beforeRender: () => Promise<boolean> }> = ({ projectId, disabled, beforeRender }) => {
  const [state, setState] = useState<{ progress?: number; file?: string; error?: string } | null>(null);
  const go = async () => {
    setState({ progress: 0 });
    if (!(await beforeRender())) { setState({ error: 'บันทึกงานล่าสุดไม่สำเร็จ เลยยังไม่เจนคลิป (กันไม่ให้ได้คลิปเวอร์ชันเก่า) ลองแก้ช่องที่ผิดแล้วกดใหม่' }); return; }
    let jobId: string;
    try { ({ jobId } = await api.render(projectId)); } catch (e: any) { setState({ error: String(e?.message ?? e) }); return; }
    const es = new EventSource(`/api/render/${jobId}`);
    es.onmessage = e => {
      const d = JSON.parse(e.data);
      setState(d);
      if (d.done || d.error) es.close();
    };
    es.onerror = () => { es.close(); setState(s => (s?.file || s?.error ? s : { error: 'ขาดการเชื่อมต่อกับตัวเจนคลิป' })); };
  };
  const busy = state && !state.file && !state.error;
  return (
    <div className="render">
      <button className="primary big" disabled={disabled || !!busy} onClick={go}>เจนคลิป</button>
      {busy && <div className="bar"><div style={{ width: `${Math.round((state!.progress ?? 0) * 100)}%` }} /><span>{Math.round((state!.progress ?? 0) * 100)}%</span></div>}
      {state?.error && <p className="warn">เจนไม่สำเร็จ: {state.error}</p>}
      {state?.file && (
        <div className="done">
          <p>เสร็จแล้ว ✦</p>
          <button className="secondary" onClick={() => api.reveal(state.file!)}>เปิดโฟลเดอร์</button>
        </div>
      )}
    </div>
  );
};

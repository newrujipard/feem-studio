import React, { useEffect, useState } from 'react';
import { api, type AppSettings } from '../api';

/** Gemini key + model: the AI's "eyes" for Autocut. The key is saved on this Mac and never shown again. */
export const AiSettings: React.FC = () => {
  const [s, setS] = useState<AppSettings | null>(null);
  const [key, setKey] = useState('');
  const [msg, setMsg] = useState('');
  const [ver, setVer] = useState('');
  useEffect(() => {
    api.settings().then(setS).catch(() => {});
    api.version().then(v => setVer(v.date ? `${v.commit} · ${new Date(v.date).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}` : v.message)).catch(() => {});
  }, []);
  if (!s) return null;
  const save = async (body: { geminiKey?: string; geminiModel?: string }) => {
    try { setS(await api.saveSettings(body)); setKey(''); setMsg(body.geminiKey === '' ? 'ลบ key แล้ว' : 'บันทึกแล้ว'); }
    catch (e: any) { setMsg(e.message); }
  };
  return (
    <div className="ai-settings" data-testid="ai-settings">
      <b>🤖 AI ดูคลิป (Gemini)</b>
      {s.hasGeminiKey
        ? <span className="muted small">ใส่ key แล้ว ({s.keyHint}) · Autocut จะให้ AI ดูคลิปจริงก่อนเลือกช็อต <button className="link" onClick={() => save({ geminiKey: '' })}>ลบ key</button></span>
        : <span className="muted small">ยังไม่ได้ใส่ key — Autocut จะเลือกจากสีอย่างเดียว · สร้าง key ฟรีที่ aistudio.google.com</span>}
      <div className="row">
        <input type="password" placeholder={s.hasGeminiKey ? 'วาง key ใหม่ถ้าจะเปลี่ยน' : 'วาง Gemini API key'} value={key} onChange={e => setKey(e.target.value)} autoComplete="off" data-testid="gemini-key" />
        <button className="secondary" disabled={!key.trim()} onClick={() => save({ geminiKey: key })}>บันทึก</button>
      </div>
      <label>รุ่น
        <select value={s.geminiModel} onChange={e => save({ geminiModel: e.target.value })}>
          {s.models.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
      </label>
      {s.hasGeminiKey && <button className="secondary" data-testid="test-gemini" onClick={async () => {
        setMsg('กำลังทดสอบ…');
        try { const r = await api.testGemini(); setMsg(r.modelFound ? '✅ ต่อ Gemini ได้ พร้อมใช้' : '⚠ ต่อได้ แต่ key นี้ไม่มีรุ่นที่เลือก — ลองเปลี่ยนรุ่น'); }
        catch (e: any) { setMsg(`❌ ${e.message}`); }
      }}>ทดสอบการเชื่อมต่อ</button>}
      {msg && <span className="small" data-testid="ai-msg">{msg}</span>}
      {ver && <span className="muted small" data-testid="version">เวอร์ชัน {ver}</span>}
    </div>
  );
};

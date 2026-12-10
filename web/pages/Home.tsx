import React, { useEffect, useState } from 'react';
import type { ReviewType } from '../../src/shared/types';
import { api, TYPE_LABEL, type ProjectSummary } from '../api';

const ICON: Record<ReviewType, string> = { fashion: '👗', clinic: '✨', food: '🍜', product: '🛍️', lifestyle: '🎀' };

export const Home: React.FC = () => {
  const [list, setList] = useState<ProjectSummary[]>([]);
  const [name, setName] = useState('');
  const [type, setType] = useState<ReviewType | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const reload = () => api.list().then(setList).catch(e => setErr(String(e.message)));
  useEffect(() => { reload(); }, []);
  const shown = list.filter(p => !q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()));
  const rename = async (id: string, name: string) => {
    setEditing(null);
    const cur = list.find(p => p.id === id);
    if (!name.trim() || name.trim() === cur?.name) return;
    try { await api.rename(id, name.trim()); await reload(); } catch (e: any) { setErr(e.message); }
  };
  const duplicate = async (id: string) => {
    setBusy(id);
    try { await api.duplicate(id); await reload(); } catch (e: any) { setErr(e.message); } finally { setBusy(null); }
  };
  const remove = async (p: ProjectSummary) => {
    if (!confirm(`ลบงาน "${p.name}" ?\n\nงานตัดต่อและฟุตเทจที่แปลงไว้ในโปรแกรมจะถูกลบ (กู้คืนไม่ได้)\nไฟล์ต้นฉบับในโฟลเดอร์ที่ถ่ายมา และคลิปที่ Export แล้ว ไม่หาย`)) return;
    setBusy(p.id);
    try { await api.remove(p.id); await reload(); } catch (e: any) { setErr(e.message); } finally { setBusy(null); }
  };

  const create = async () => {
    if (!name.trim() || !type) return;
    const p = await api.create(name, type);
    location.hash = `#/p/${p.id}`;
  };

  return (
    <div className="home">
      <h1 className="brand">Feem Studio <span>✦</span></h1>
      <section className="card new">
        <h2>คลิปใหม่</h2>
        <input placeholder="ชื่องาน" value={name} onChange={e => setName(e.target.value)} />
        <div className="types">
          {(Object.keys(TYPE_LABEL) as ReviewType[]).map(t => (
            <button key={t} className={`type ${type === t ? 'on' : ''}`} onClick={() => setType(t)}>
              <span className="ico">{ICON[t]}</span>{TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <button className="primary" disabled={!name.trim() || !type} onClick={create}>สร้าง</button>
      </section>
      {err && <p className="warn">{err}</p>}
      {list.length > 0 && (
        <section className="card">
          <div className="list-head">
            <h2>งานที่ทำไว้ <span className="muted small">{list.length} งาน</span></h2>
            {list.length > 5 && <input className="search" placeholder="ค้นหางาน…" value={q} onChange={e => setQ(e.target.value)} data-testid="search" />}
          </div>
          <ul className="projects grid">
            {shown.map(p => (
              <li key={p.id} data-testid="project-row" className={busy === p.id ? 'busy' : ''}>
                <a href={`#/p/${p.id}`} className="cover" style={p.cover ? { backgroundImage: `url(${p.cover})` } : undefined}>{!p.cover && <span>{ICON[p.reviewType]}</span>}</a>
                <div className="info">
                  {editing === p.id
                    ? <input autoFocus defaultValue={p.name} data-testid="rename-input" onKeyDown={e => { if (e.key === 'Enter') rename(p.id, (e.target as HTMLInputElement).value); if (e.key === 'Escape') setEditing(null); }}
                        onBlur={e => rename(p.id, e.target.value)} />
                    : <a href={`#/p/${p.id}`}><b>{p.name}</b></a>}
                  <span className="muted small">{ICON[p.reviewType]} {TYPE_LABEL[p.reviewType]} · {p.clips} คลิป · {new Date(p.updatedAt).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                </div>
                <div className="row-actions">
                  <button title="เปลี่ยนชื่อ" onClick={() => setEditing(p.id)} data-testid="rename">✎</button>
                  <button title="ทำสำเนา" onClick={() => duplicate(p.id)} data-testid="duplicate">⧉</button>
                  <button title="ลบงาน" className="danger" onClick={() => remove(p)} data-testid="delete">🗑</button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

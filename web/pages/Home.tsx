import React, { useEffect, useState } from 'react';
import type { ReviewType } from '../../src/shared/types';
import { api, TYPE_LABEL, type ProjectSummary } from '../api';

const ICON: Record<ReviewType, string> = { fashion: '👗', clinic: '✨', food: '🍜', product: '🛍️', lifestyle: '🎀' };

export const Home: React.FC = () => {
  const [list, setList] = useState<ProjectSummary[]>([]);
  const [name, setName] = useState('');
  const [type, setType] = useState<ReviewType | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => { api.list().then(setList).catch(e => setErr(String(e.message))); }, []);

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
          <h2>งานที่ทำไว้</h2>
          <ul className="projects">
            {list.map(p => (
              <li key={p.id}><a href={`#/p/${p.id}`}><b>{p.name}</b><span>{ICON[p.reviewType]} {TYPE_LABEL[p.reviewType]} · {new Date(p.updatedAt).toLocaleString('th-TH')}</span></a></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

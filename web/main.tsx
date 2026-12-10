import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Home } from './pages/Home';
import { Editor } from './pages/Editor';
import { loadFonts } from '../remotion/fonts';
import './styles.css';

loadFonts();

const route = () => /^#\/p\/([\w-]+)/.exec(location.hash)?.[1] ?? null;

const App: React.FC = () => {
  const [id, setId] = useState(route());
  useEffect(() => { const f = () => setId(route()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return id ? <Editor id={id} /> : <Home />;
};

createRoot(document.getElementById('root')!).render(<App />);

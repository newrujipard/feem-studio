import { mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { projectsDir } from './paths';
import { DEFAULT_ACCENT, type Project, type ReviewType, type SectionState } from '../shared/types';
import { sectionsFromTemplate } from '../shared/templates';

const fileFor = (id: string) => join(projectsDir(), `${id}.json`);

function sectionsFor(_type: ReviewType): SectionState[] {
  return sectionsFromTemplate(_type);
}

/** ISO timestamp strictly after `prev` (guards against same-millisecond saves). */
function nextStamp(prev?: string): string {
  let now = new Date();
  if (prev && now.toISOString() <= prev) now = new Date(Date.parse(prev) + 1);
  return now.toISOString();
}

async function writeAtomic(p: Project): Promise<void> {
  await mkdir(projectsDir(), { recursive: true });
  const target = fileFor(p.id);
  const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(p, null, 2));
  await rename(tmp, target);
}

export async function createProject(name: string, type: ReviewType): Promise<Project> {
  const stamp = nextStamp();
  const p: Project = {
    id: randomUUID(), name, reviewType: type, createdAt: stamp, updatedAt: stamp,
    clips: [], sections: sectionsFor(type),
    audio: { keepOriginal: true, volume: 0.3 },
    style: { bodyFont: 'Mali', accent: DEFAULT_ACCENT },
  };
  await writeAtomic(p);
  return p;
}

export async function saveProject(p: Project): Promise<void> {
  await writeAtomic({ ...p, updatedAt: nextStamp(p.updatedAt) });
}

export async function loadProject(id: string): Promise<Project> {
  if (!/^[\w-]+$/.test(id)) throw new Error('bad project id');
  return JSON.parse(await readFile(fileFor(id), 'utf8')) as Project;
}

export async function listProjects(): Promise<Pick<Project, 'id' | 'name' | 'reviewType' | 'updatedAt'>[]> {
  let names: string[] = [];
  try { names = await readdir(projectsDir()); } catch { return []; }
  const out = [];
  for (const n of names.filter(n => n.endsWith('.json'))) {
    try {
      const p = JSON.parse(await readFile(join(projectsDir(), n), 'utf8')) as Project;
      out.push({ id: p.id, name: p.name, reviewType: p.reviewType, updatedAt: p.updatedAt });
    } catch { /* skip unreadable */ }
  }
  return out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

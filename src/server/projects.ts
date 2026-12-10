import { copyFile, link, mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { mediaDir, projectsDir, studioRoot } from './paths';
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

export interface ProjectRow { id: string; name: string; reviewType: ReviewType; updatedAt: string; clips: number; cover?: string }

export async function listProjects(): Promise<ProjectRow[]> {
  let names: string[] = [];
  try { names = await readdir(projectsDir()); } catch { return []; }
  const out: ProjectRow[] = [];
  for (const n of names.filter(n => n.endsWith('.json'))) {
    try {
      const p = JSON.parse(await readFile(join(projectsDir(), n), 'utf8')) as Project;
      const first = p.clips.find(c => c.thumbPath);
      out.push({ id: p.id, name: p.name, reviewType: p.reviewType, updatedAt: p.updatedAt, clips: p.clips.length,
        ...(first ? { cover: `/media/${relative(join(studioRoot(), 'Media'), first.thumbPath).split('\\').join('/')}` } : {}) });
    } catch { /* skip unreadable */ }
  }
  return out.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export async function renameProject(id: string, name: string): Promise<Project> {
  const p = await loadProject(id);
  await saveProject({ ...p, name });
  return loadProject(id);
}

/** Same files without using more disk: hard links where possible, real copies otherwise. */
async function linkTree(from: string, to: string): Promise<void> {
  await mkdir(to, { recursive: true });
  for (const e of await readdir(from, { withFileTypes: true })) {
    const a = join(from, e.name), b = join(to, e.name);
    if (e.isDirectory()) await linkTree(a, b);
    else await link(a, b).catch(() => copyFile(a, b));
  }
}

export async function duplicateProject(id: string): Promise<Project> {
  const p = await loadProject(id);
  const copyId = randomUUID();
  const oldDir = mediaDir(id), newDir = mediaDir(copyId);
  try { await linkTree(oldDir, newDir); } catch (e: any) { if (e?.code !== 'ENOENT') throw e; }
  const move = (path: string) => (path.startsWith(oldDir) ? newDir + path.slice(oldDir.length) : path);
  const stamp = nextStamp();
  const copy: Project = {
    ...p, id: copyId, name: `${p.name} (สำเนา)`, createdAt: stamp, updatedAt: stamp,
    clips: p.clips.map(c => ({ ...c, normalizedPath: move(c.normalizedPath), proxyPath: move(c.proxyPath), thumbPath: move(c.thumbPath),
      ...(c.segments ? { segments: c.segments.map(sg => ({ ...sg, thumbPath: move(sg.thumbPath) })) } : {}) })),
  };
  await writeAtomic(copy);
  return copy;
}

/** Deletes the project and its converted footage (the original files Feem shot are never touched). */
export async function deleteProject(id: string): Promise<void> {
  await loadProject(id); // throws if it does not exist
  await rm(fileFor(id));
  await rm(mediaDir(id), { recursive: true, force: true });
}

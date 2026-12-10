import { randomUUID } from 'node:crypto';
import type { Clip } from '../shared/types';
import { importFolder } from './importer';
import { loadProject, saveProject } from './projects';

export interface ImportJob { id: string; projectId: string; total: number; finished: number; ignored: string[]; done?: boolean; error?: string }

const jobs = new Map<string, ImportJob>();
const running = new Map<string, ImportJob>();       // projectId → running job (one import per project)
const writes = new Map<string, Promise<void>>();     // projectId → serialized clip appends

export const getImportJob = (id: string) => jobs.get(id);
export const runningImport = (projectId: string) => running.get(projectId);

/** Append a clip to the saved project as soon as it is ready, one write at a time per project. */
function appendClip(projectId: string, clip: Clip): Promise<void> {
  const next = (writes.get(projectId) ?? Promise.resolve()).then(async () => {
    const p = await loadProject(projectId);
    if (!p.clips.some(c => c.id === clip.id)) await saveProject({ ...p, clips: [...p.clips, clip] });
  });
  writes.set(projectId, next.catch(() => {}));
  return next;
}

/** Starts (or joins) the import for a project; resolves once the file count is known. */
export function startImport(projectId: string, folder: string): Promise<ImportJob> {
  const existing = running.get(projectId);
  if (existing) return Promise.resolve(existing);
  const job: ImportJob = { id: randomUUID(), projectId, total: 0, finished: 0, ignored: [] };
  jobs.set(job.id, job);
  running.set(projectId, job);
  return new Promise(resolve => {
    importFolder(projectId, folder, (done) => { job.finished = done; }, {
      onStart: total => { job.total = total; resolve(job); },
      onClip: clip => appendClip(projectId, clip),
    })
      .then(r => { job.ignored = r.ignored; job.finished = job.total; job.done = true; })
      .catch(e => { job.error = String(e?.message ?? e); resolve(job); })
      .finally(() => running.delete(projectId));
  });
}

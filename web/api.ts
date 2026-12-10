import type { Clip, Project, ReviewType } from '../src/shared/types';

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
  return res.json();
}
const send = (method: string, body?: unknown) => ({ method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });

export interface StripInfo { url: string; cols: number; count: number; tileW: number; tileH: number }
export interface ImportStatus { total: number; finished: number; ignored: string[]; done?: boolean; error?: string }
export interface AiStatus { stage: 'measure' | 'look' | 'match' | 'done'; done: boolean; progress: number; total: number; warning?: string; error?: string; project?: Project }
export interface AppSettings { hasGeminiKey: boolean; keyHint?: string; geminiModel: string; models: string[] }
export type ProjectSummary = Pick<Project, 'id' | 'name' | 'reviewType' | 'updatedAt'> & { clips: number; cover?: string };
export const api = {
  list: () => fetch('/api/projects').then(r => j<ProjectSummary[]>(r)),
  create: (name: string, reviewType: ReviewType) => fetch('/api/projects', send('POST', { name, reviewType })).then(r => j<Project>(r)),
  get: (id: string) => fetch(`/api/projects/${id}`).then(r => j<Project>(r)),
  rename: (id: string, name: string) => fetch(`/api/projects/${id}/rename`, send('POST', { name })).then(r => j<Project>(r)),
  duplicate: (id: string) => fetch(`/api/projects/${id}/duplicate`, send('POST')).then(r => j<Project>(r)),
  remove: (id: string) => fetch(`/api/projects/${id}`, send('DELETE')).then(r => j<{ ok: true }>(r)),
  save: (p: Project) => fetch(`/api/projects/${p.id}`, send('PUT', p)).then(r => j<Project>(r)),
  pickFolder: () => fetch('/api/pick-folder', send('POST')).then(r => j<{ folder?: string; cancelled?: boolean }>(r)),
  importFolder: (id: string, folder: string) => fetch(`/api/projects/${id}/import`, send('POST', { folder })).then(r => j<{ jobId: string }>(r)),
  runningImport: (id: string) => fetch(`/api/projects/${id}/import`).then(r => j<{ jobId?: string }>(r)),
  importStatus: (jobId: string) => fetch(`/api/import/${jobId}`).then(r => j<ImportStatus>(r)),
  applyScript: (id: string, body: { text?: string; name?: string; base64?: string }) => fetch(`/api/projects/${id}/script`, send('POST', body)).then(r => j<Project>(r)),
  strip: (id: string, clipId: string) => fetch(`/api/projects/${id}/clips/${clipId}/strip`).then(r => j<StripInfo>(r)),
  addSegment: (id: string, clipId: string, inSec: number, outSec: number) => fetch(`/api/projects/${id}/clips/${clipId}/segments`, send('POST', { inSec, outSec })).then(r => j<Project>(r)),
  /** a Project when done at once (no AI key), or a job to follow while the AI watches the footage */
  autocut: (id: string, replace: boolean) => fetch(`/api/projects/${id}/autocut`, send('POST', { replace })).then(r => j<Project | { jobId: string; ai: true }>(r)),
  autocutStatus: (jobId: string) => fetch(`/api/autocut/${jobId}`).then(r => j<AiStatus>(r)),
  version: () => fetch('/api/version').then(r => j<{ commit: string; date: string; message: string }>(r)),
  testGemini: () => fetch('/api/settings/test', send('POST')).then(r => j<{ ok: true; modelFound: boolean }>(r)),
  settings: () => fetch('/api/settings').then(r => j<AppSettings>(r)),
  saveSettings: (s: { geminiKey?: string; geminiModel?: string }) => fetch('/api/settings', send('PUT', s)).then(r => j<AppSettings>(r)),
  render: (id: string) => fetch(`/api/projects/${id}/render`, send('POST')).then(r => j<{ jobId: string }>(r)),
  reveal: (file: string) => fetch('/api/reveal', send('POST', { file })),
};

export const previewSrc = (projectId: string) => (c: Clip) => `/media/${projectId}/${c.id}/${c.kind === 'video' ? 'proxy.mp4' : 'normalized.jpg'}`;
export const thumbSrc = (projectId: string, c: Clip) => `/media/${projectId}/${c.id}/thumb.jpg`;
export const frameSrc = (projectId: string, c: Clip, t: number) => `/api/projects/${projectId}/clips/${c.id}/frame?t=${(Math.round(t * 2) / 2).toFixed(1)}`;
export const segThumbSrc = (projectId: string, c: Clip, thumbPath: string) => `/media/${projectId}/${c.id}/${thumbPath.split('/').pop()}`;
export const TYPE_LABEL: Record<ReviewType, string> = { fashion: 'ลองชุด / ร้านเสื้อผ้า', clinic: 'คลินิก / บิวตี้', food: 'อาหาร / คาเฟ่', product: 'สินค้าแบรนด์ออนไลน์', lifestyle: 'ไลฟ์สไตล์ / Vlog' };

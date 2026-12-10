import { mkdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { randomUUID } from 'node:crypto';
import { renderMedia, selectComposition } from '@remotion/renderer';
import { buildTimeline } from '../shared/timeline';
import { exportsDir, studioRoot } from './paths';
import { loadProject } from './projects';
import { getBundle, browserExecutable } from './bundle';
import { mediaBaseUrl } from './mediaServer';
import { fontsDir, listFonts } from './fonts';

/** Encoding settings for every export: H.264 SDR BT.709 (tagged), AAC audio. */
export const RENDER_OPTS = { codec: 'h264', crf: 18, pixelFormat: 'yuv420p', audioCodec: 'aac', colorSpace: 'bt709' } as const;

export interface RenderJob { id: string; projectId: string; progress: number; done?: boolean; file?: string; error?: string }

const jobs = new Map<string, RenderJob>();
let queue: Promise<void> = Promise.resolve();

export const getJob = (id: string): RenderJob | undefined => jobs.get(id);

/** Letters (any script, incl. Thai marks), digits, space, . _ - only. */
export const safeName = (s: string): string => s.replace(/[^\p{L}\p{M}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() || 'Feem Reel';

const stamp = (d = new Date()) => {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}${z(d.getMinutes())}`;
};

async function run(job: RenderJob): Promise<void> {
  const p = await loadProject(job.projectId);
  const mediaRoot = join(studioRoot(), 'Media');
  const base = await mediaBaseUrl(mediaRoot);
  const toUrl = (f: string) => `${base}/${relative(mediaRoot, f).split('\\').join('/').split('/').map(encodeURIComponent).join('/')}`;
  const timeline = buildTimeline(p, c => toUrl(c.normalizedPath));
  timeline.fonts = (await listFonts()).map(f => ({ family: f.family, src: toUrl(join(fontsDir(), f.file)) }));
  if (timeline.durationInFrames === 0) throw new Error('ยังไม่มีช็อตในคลิป');
  const serveUrl = await getBundle();
  const inputProps = { timeline };
  const composition = await selectComposition({ serveUrl, id: 'FeemReel', inputProps, browserExecutable: browserExecutable() });
  await mkdir(exportsDir(), { recursive: true });
  const file = join(exportsDir(), `${safeName(p.name)} ${stamp()}.mp4`);
  await renderMedia({
    serveUrl, composition, inputProps, ...RENDER_OPTS, outputLocation: file, browserExecutable: browserExecutable(),
    onProgress: ({ progress }) => { job.progress = progress; },
  });
  job.progress = 1; job.file = file; job.done = true;
}

export function startRender(projectId: string): string {
  const job: RenderJob = { id: randomUUID(), projectId, progress: 0 };
  jobs.set(job.id, job);
  queue = queue.then(() => run(job).catch(e => { job.error = String(e?.message ?? e); }));
  return job.id;
}

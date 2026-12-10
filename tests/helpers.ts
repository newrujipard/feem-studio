import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

export const FIXTURES = join(__dirname, 'fixtures', 'gen');
export function ensureFixtures(): string {
  execFileSync(join(__dirname, 'fixtures', 'make-fixtures.sh'), { stdio: 'ignore' });
  return FIXTURES;
}
export function ffprobeJson(file: string): any {
  return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]).toString());
}
export function videoStream(file: string): any {
  return ffprobeJson(file).streams.find((s: any) => s.codec_type === 'video');
}
/** Mean luma (0–255) of the frame at `t` seconds. */
export function meanLuma(file: string, t = 0.5): number {
  const out = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1',
    '-vf', 'scale=64:-1,format=gray', '-f', 'rawvideo', '-']);
  return out.reduce((a, b) => a + b, 0) / out.length;
}

import { createServer, type Server } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
/** Minimal static file server (supports Range) for feeding media to the renderer in tests. */
export function serveDir(dir: string): Promise<{ url: string; server: Server }> {
  const server = createServer((req, res) => {
    const file = join(dir, decodeURIComponent((req.url || '/').split('?')[0]));
    let size: number;
    try { size = statSync(file).size; } catch { res.statusCode = 404; return res.end(); }
    const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    const start = m && m[1] ? Number(m[1]) : 0, end = m && m[2] ? Number(m[2]) : size - 1;
    res.writeHead(m ? 206 : 200, { 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', ...(m ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}) });
    createReadStream(file, { start, end }).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${(server.address() as any).port}`, server })));
}

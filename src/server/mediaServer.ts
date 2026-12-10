import { createServer, type Server } from 'node:http';
import { createReadStream, statSync } from 'node:fs';
import { normalize, join, sep } from 'node:path';

let started: Promise<string> | null = null;
let server: Server | null = null;

/** Private loopback server that streams files under `root` (with Range) for the renderer. Returns its base URL. */
export function mediaBaseUrl(root: string): Promise<string> {
  started ??= new Promise(resolve => {
    server = createServer((req, res) => {
      const rel = decodeURIComponent((req.url || '/').split('?')[0]);
      const file = normalize(join(root, rel));
      if (!file.startsWith(normalize(root) + sep)) { res.statusCode = 403; return res.end(); }
      let size: number;
      try { size = statSync(file).size; } catch { res.statusCode = 404; return res.end(); }
      const m = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
      const start = m && m[1] ? Number(m[1]) : 0, end = m && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
      res.writeHead(m ? 206 : 200, { 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'Access-Control-Allow-Origin': '*',
        ...(m ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}) });
      createReadStream(file, { start, end }).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server!.address() as any).port}`));
  });
  return started;
}

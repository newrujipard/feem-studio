import express from 'express';
import type { AddressInfo } from 'node:net';

/** A stand-in for the Gemini API (files upload + generateContent) that records what it was asked. */
export async function fakeGemini(opts: { describe?: (n: number) => unknown; match?: (prompt: string) => unknown; rateLimitFirst?: boolean; dropChunk?: number } = {}, listenPort = 0) {
  const app = express();
  const log = { uploads: 0, bytes: 0, chunks: 0, offsets: [] as number[], generate: [] as { model: string; prompt: string; withFile: boolean }[], deleted: 0, polls: 0, modelLists: 0 };
  const received = new Map<string, number>();
  let dropped = 0;
  let limited = !opts.rateLimitFirst;
  let files = 0;
  const state = new Map<string, number>();
  const keyOk = (req: express.Request) => req.header('x-goog-api-key') === 'good-key';
  const bad = (res: express.Response) => res.status(400).json({ error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } });
  app.post('/upload/v1beta/files', express.json(), (req, res) => {
    if (!keyOk(req)) return bad(res);
    res.setHeader('x-goog-upload-url', `http://127.0.0.1:${port}/upload-session/${++files}`).json({});
  });
  app.post('/upload-session/:n', express.raw({ type: '*/*', limit: '500mb' }), (req, res) => {
    // a flaky network: kill the connection on the given chunk once
    if (opts.dropChunk !== undefined && log.chunks === opts.dropChunk && dropped++ === 0) { req.socket.destroy(); return; }
    const have = received.get(req.params.n) ?? 0;
    if (req.header('x-goog-upload-command') === 'query') return res.setHeader('x-goog-upload-size-received', String(have)).setHeader('x-goog-upload-status', 'active').json({});
    const offset = Number(req.header('x-goog-upload-offset'));
    if (offset !== have) return res.status(400).json({ error: { message: `bad offset ${offset}, have ${have}` } });
    const body = req.body as Buffer;
    received.set(req.params.n, have + body.length);
    log.chunks++; log.offsets.push(offset); log.bytes += body.length;
    if (!/finalize/.test(req.header('x-goog-upload-command') ?? '')) return res.setHeader('x-goog-upload-status', 'active').json({});
    log.uploads++;
    const name = `files/f${req.params.n}`; state.set(name, 0);
    res.setHeader('x-goog-upload-status', 'final').json({ file: { name, uri: `https://fake/${name}`, mimeType: req.header('content-type'), state: 'PROCESSING' } });
  });
  app.get('/v1beta/models', (req, res) => { if (!keyOk(req)) return bad(res); log.modelLists++; res.json({ models: [{ name: 'models/gemini-3.8-flash' }, { name: 'models/gemini-3.5-flash-lite' }] }); });
  app.get('/v1beta/files/:id', (req, res) => {
    if (!keyOk(req)) return bad(res);
    const name = `files/${req.params.id}`; const n = (state.get(name) ?? 0) + 1; state.set(name, n); log.polls++;
    res.json({ name, uri: `https://fake/${name}`, state: n >= 2 ? 'ACTIVE' : 'PROCESSING' });
  });
  app.delete('/v1beta/files/:id', (req, res) => { log.deleted++; res.json({}); });
  app.post('/v1beta/models/:call', express.json({ limit: '50mb' }), (req, res) => {
    if (!keyOk(req)) return bad(res);
    if (!limited) { limited = true; return res.status(429).json({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'quota', details: [{ '@type': 'type.googleapis.com/google.rpc.RetryInfo', retryDelay: '0.05s' }] } }); }
    const [model] = req.params.call.split(':');
    const parts = req.body.contents[0].parts as any[];
    const prompt = parts.filter(p => p.text).map(p => p.text).join('\n');
    const withFile = parts.some(p => p.file_data || p.fileData || p.inline_data || p.inlineData);
    log.generate.push({ model, prompt, withFile });
    const out = withFile ? (opts.describe ?? (() => ({ shots: [] })))(log.generate.filter(g => g.withFile).length) : (opts.match ?? (() => ({ sections: [] })))(prompt);
    res.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(out) }] } }], usageMetadata: { promptTokenCount: 1000, candidatesTokenCount: 100 } });
  });
  const server = app.listen(listenPort, '127.0.0.1');
  await new Promise(r => server.once('listening', r));
  const port = (server.address() as AddressInfo).port;
  return { url: `http://127.0.0.1:${port}`, log, close: () => new Promise(r => server.close(r)) };
}

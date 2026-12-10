import { describe, it, expect, afterEach } from 'vitest';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Gemini, GeminiError } from '../src/server/gemini';
import { fakeGemini } from './helpers/fakeGemini';

let close: (() => Promise<unknown>) | null = null;
afterEach(async () => { await close?.(); close = null; });
const file = () => { const f = join(mkdtempSync(join(tmpdir(), 'g-')), 'v.mp4'); writeFileSync(f, Buffer.alloc(1234, 7)); return f; };

describe('Gemini client', () => {
  it('uploads a video, waits until it is ready, asks for JSON, then deletes the upload', async () => {
    const g0 = await fakeGemini({ describe: () => ({ shots: [{ inSec: 0, outSec: 2 }] }) }); close = g0.close;
    const g = new Gemini('good-key', 'gemini-3.8-flash', g0.url, 10);
    const up = await g.upload(file(), 'video/mp4');
    expect(g0.log.bytes).toBe(1234);
    expect(g0.log.polls).toBeGreaterThanOrEqual(2);
    const out = await g.json([{ file: up }, { text: 'describe' }], { type: 'OBJECT' });
    expect(out).toEqual({ shots: [{ inSec: 0, outSec: 2 }] });
    expect(g0.log.generate[0]).toMatchObject({ model: 'gemini-3.8-flash', withFile: true });
    await g.remove(up);
    expect(g0.log.deleted).toBe(1);
  });
  it('waits and retries when the free quota says "slow down"', async () => {
    const g0 = await fakeGemini({ rateLimitFirst: true, match: () => ({ sections: [] }) }); close = g0.close;
    const out = await new Gemini('good-key', 'm', g0.url, 10).json([{ text: 'x' }], { type: 'OBJECT' });
    expect(out).toEqual({ sections: [] });
  });
  it('explains a wrong key in Thai', async () => {
    const g0 = await fakeGemini(); close = g0.close;
    const e = await new Gemini('nope', 'm', g0.url, 10).json([{ text: 'x' }], {}).catch(x => x);
    expect(e).toBeInstanceOf(GeminiError);
    expect(e.message).toMatch(/API key ไม่ถูกต้อง/);
  });
});

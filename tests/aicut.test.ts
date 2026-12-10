import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, statSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { ensureFixtures } from './helpers';
import { fakeGemini } from './helpers/fakeGemini';

let app: any, folder: string, root: string, gem: Awaited<ReturnType<typeof fakeGemini>>;
const SCRIPT = '🎬 ภาพ: เปิดด้วยช็อตเดินเข้ากล้อง\nสวัสดีค่า\nLOOK 1 – RED TOP\nVO\nลุคแรกเสื้อแดง\nLOOK 2 – BLUE SKIRT\nVO\nลุคสองกระโปรงฟ้า\n🎬 ภาพ: รวมช็อตโพส\nไปตำกันนะคะ';

async function waitJob(jobId: string) {
  for (let i = 0; i < 600; i++) {
    const st = (await request(app).get(`/api/autocut/${jobId}`).expect(200)).body;
    if (st.done) return st;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('autocut timeout');
}

beforeAll(async () => {
  root = process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-ai-'));
  folder = ensureFixtures();
  gem = await fakeGemini({
    // every clip: two shots, the first one beautiful
    describe: n => ({ shots: [
      { inSec: 0, outSec: 1, desc: `ช็อตสวย ${n}`, outfit: n % 2 ? 'เสื้อแดง' : 'กระโปรงฟ้า', kind: 'full', action: 'เดิน', feem: true, quality: 5 },
      { inSec: 1, outSec: 1.9, desc: `ช็อตเบลอ ${n}`, outfit: '', kind: 'other', action: '', feem: false, quality: 1 },
    ] }),
    // the editor model picks the first shot of the first clip for every part
    match: prompt => ({ sections: ['hook', 'look1', 'look2', 'outro'].map(sectionId => ({ sectionId, shots: [{ id: /\n(\S+) \|/.exec(prompt)![1], inSec: 0, outSec: 1, reason: `เลือกให้ ${sectionId}` }] })) }),
  });
  process.env.GEMINI_BASE_URL = gem.url;
  process.env.FEEM_GEMINI_POLL_MS = '5';
  app = (await import('../src/server/app')).createApp();
});
afterAll(async () => { delete process.env.GEMINI_BASE_URL; await gem.close(); });

describe('settings', () => {
  it('keeps the Gemini key on this Mac only: never sent back, file readable by the owner only', async () => {
    expect((await request(app).get('/api/settings').expect(200)).body).toEqual({ hasGeminiKey: false, geminiModel: 'gemini-3.8-flash', models: expect.any(Array) });
    await request(app).put('/api/settings').send({ geminiKey: '  good-key  ' }).expect(200);
    const s = (await request(app).get('/api/settings').expect(200)).body;
    expect(s).toMatchObject({ hasGeminiKey: true, keyHint: '…-key' });
    expect(JSON.stringify(s)).not.toContain('good-key');
    expect(statSync(join(root, 'settings.json')).mode & 0o077).toBe(0);
    expect(JSON.parse(readFileSync(join(root, 'settings.json'), 'utf8')).geminiKey).toBe('good-key');
    await request(app).put('/api/settings').send({ geminiModel: 'not-a-model' }).expect(400);
  });
  it('tests the connection with the saved key and says if the chosen model is there', async () => {
    expect((await request(app).post('/api/settings/test').expect(200)).body).toEqual({ ok: true, modelFound: true });
  });
});

describe('AI autocut (Gemini watches the footage)', () => {
  it('watches every clip once, then lets the editor model pick shots for each script part, with reasons', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'ai', reviewType: 'fashion' })).body;
    const { jobId } = (await request(app).post(`/api/projects/${c.id}/import`).send({ folder }).expect(202)).body;
    for (let i = 0; i < 600 && !(await request(app).get(`/api/import/${jobId}`)).body.done; i++) await new Promise(r => setTimeout(r, 250));
    await request(app).post(`/api/projects/${c.id}/script`).send({ text: SCRIPT }).expect(200);

    const start = (await request(app).post(`/api/projects/${c.id}/autocut`).send({}).expect(202)).body;
    const st = await waitJob(start.jobId);
    expect(st.error).toBeUndefined();
    const p = st.project;
    const videos = p.clips.filter((x: any) => x.kind === 'video').length;
    expect(gem.log.uploads).toBe(videos);                       // each video uploaded once …
    expect(gem.log.deleted).toBe(videos);                       // … and removed from Google afterwards
    expect(p.clips.every((x: any) => x.vision?.shots?.length > 0)).toBe(true);
    const matchCalls = gem.log.generate.filter(g => !g.withFile);
    expect(matchCalls).toHaveLength(1);
    expect(matchCalls[0].prompt).toContain('ลุคแรกเสื้อแดง');
    for (const id of ['hook', 'look1', 'look2', 'outro']) {
      const s = p.sections.find((x: any) => x.sectionId === id);
      expect(s.placements[0].reason).toBe(`เลือกให้ ${id}`);
    }

    // starting over: no new uploads (what was seen is remembered), one new matching call
    const again = await waitJob((await request(app).post(`/api/projects/${c.id}/autocut`).send({ replace: true }).expect(202)).body.jobId);
    expect(again.error).toBeUndefined();
    expect(gem.log.uploads).toBe(videos);
    expect(gem.log.generate.filter(g => !g.withFile)).toHaveLength(2);
  }, 300000);

  it('falls back to the colour-based draft and says why when the key is wrong', async () => {
    await request(app).put('/api/settings').send({ geminiKey: 'bad' }).expect(200);
    const c = (await request(app).post('/api/projects').send({ name: 'ai-bad', reviewType: 'fashion' })).body;
    const { jobId } = (await request(app).post(`/api/projects/${c.id}/import`).send({ folder }).expect(202)).body;
    for (let i = 0; i < 600 && !(await request(app).get(`/api/import/${jobId}`)).body.done; i++) await new Promise(r => setTimeout(r, 250));
    await request(app).post(`/api/projects/${c.id}/script`).send({ text: SCRIPT }).expect(200);
    const st = await waitJob((await request(app).post(`/api/projects/${c.id}/autocut`).send({}).expect(202)).body.jobId);
    expect(st.warning).toMatch(/API key ไม่ถูกต้อง/);
    expect(st.project.sections.filter((s: any) => s.enabled).every((s: any) => s.placements.length > 0)).toBe(true);
    await request(app).put('/api/settings').send({ geminiKey: '' }).expect(200);
    expect((await request(app).get('/api/settings')).body.hasGeminiKey).toBe(false);
  }, 300000);
});

describe('version', () => {
  it('tells which version is running (from git), so we can see an update arrived', async () => {
    const v = (await request(app).get('/api/version').expect(200)).body;
    expect(v.commit).toMatch(/^[0-9a-f]{7}$/);
    expect(typeof v.date).toBe('string');
  });
});

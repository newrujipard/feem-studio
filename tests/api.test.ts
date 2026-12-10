import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { ensureFixtures } from './helpers';

let app: any;
async function importAndWait(id: string, folder: string) {
  const { jobId } = (await request(app).post(`/api/projects/${id}/import`).send({ folder }).expect(202)).body;
  for (let i = 0; i < 600; i++) {
    const st = (await request(app).get(`/api/import/${jobId}`).expect(200)).body;
    expect(st.total).toBeGreaterThan(0);
    if (st.done || st.error) return st;
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('import timeout');
}
let folder: string;
beforeAll(async () => {
  process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-api-'));
  folder = ensureFixtures();
  app = (await import('../src/server/app')).createApp();
});

describe('api', () => {
  it('CRUD round-trip', async () => {
    const c = await request(app).post('/api/projects').send({ name: 'House of Aren', reviewType: 'fashion' }).expect(201);
    expect(c.body.sections[1].sectionId).toBe('hook');
    const list = await request(app).get('/api/projects').expect(200);
    expect(list.body.map((p: any) => p.id)).toContain(c.body.id);
    const put = await request(app).put(`/api/projects/${c.body.id}`).send({ ...c.body, name: 'ใหม่' }).expect(200);
    expect(put.body.name).toBe('ใหม่');
    expect((await request(app).get(`/api/projects/${c.body.id}`).expect(200)).body.name).toBe('ใหม่');
    await request(app).get('/api/projects/nope').expect(404);
  });

  it('creates the new product and lifestyle types', async () => {
    for (const reviewType of ['product', 'lifestyle']) {
      const r = await request(app).post('/api/projects').send({ name: reviewType, reviewType }).expect(201);
      expect(r.body.sections[0].sectionId).toBe(reviewType === 'product' ? 'hook' : 'intro');
    }
  });

  it('applies a script sent as a file or as pasted text', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'script', reviewType: 'fashion' })).body;
    const base64 = require('node:fs').readFileSync(join(__dirname, 'fixtures/scripts/deardarling.textClipping')).toString('base64');
    const r = await request(app).post(`/api/projects/${c.id}/script`).send({ name: 'scriptCutevery.textClipping', base64 }).expect(200);
    const look1 = r.body.sections.find((s: any) => s.sectionId === 'look1');
    expect(look1.fields.brand).toBe('Shenzhen Top');
    expect(look1.notes.shots).toHaveLength(2);
    expect(r.body.script.caption).toMatch(/ตรุษจีน/);
    const again = (await request(app).get(`/api/projects/${c.id}`)).body;
    expect(again.sections.find((s: any) => s.sectionId === 'look2').fields.brand).toBe('Wuhan Pleated Maxi Skirt');
    const t = await request(app).post(`/api/projects/${c.id}/script`).send({ text: 'LOOK 1 - OLV\nVO\nสวย' }).expect(200);
    expect(t.body.sections.find((s: any) => s.sectionId === 'look1').fields.brand).toBe('OLV');
    await request(app).post(`/api/projects/${c.id}/script`).send({ name: 'x.pdf', base64: 'eA==' }).expect(400);
  });

  it('serves a filmstrip and adds a hand-picked shot to a clip', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'strip', reviewType: 'fashion' })).body;
    await importAndWait(c.id, join(folder, 'multi'));
    const clip = (await request(app).get(`/api/projects/${c.id}`)).body.clips[0];
    expect(clip.segments).toHaveLength(3);
    const strip = (await request(app).get(`/api/projects/${c.id}/clips/${clip.id}/strip`).expect(200)).body;
    expect(strip).toMatchObject({ cols: 10, count: 8 });
    await request(app).get(strip.url).expect(200);
    const p = (await request(app).post(`/api/projects/${c.id}/clips/${clip.id}/segments`).send({ inSec: 5, outSec: 6.5 }).expect(200)).body;
    const segs = p.clips[0].segments;
    expect(segs).toHaveLength(4);
    expect(segs.find((x: any) => x.manual)).toMatchObject({ inSec: 5, outSec: 6.5 });
    await request(app).get(`/media/${c.id}/${clip.id}/${segs.find((x: any) => x.manual).thumbPath.split('/').pop()}`).expect(200);
    await request(app).post(`/api/projects/${c.id}/clips/${clip.id}/segments`).send({ inSec: 5, outSec: 5.1 }).expect(400);
    await request(app).post(`/api/projects/${c.id}/clips/nope/segments`).send({ inSec: 1, outSec: 2 }).expect(404);
  }, 120000);

  it('autocut drafts the reel from imported footage and a script', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'auto', reviewType: 'fashion' })).body;
    await importAndWait(c.id, folder);
    await request(app).post(`/api/projects/${c.id}/script`).send({ text: '🎬 ภาพ: เปิดคลิป\nสวัสดีค่า\nLOOK 1 - A\nVO\nลุคแรก\nLOOK 2 - B\nVO\nลุคสอง\n🎬 ภาพ: เล่นกับแมว\nเหมียว\n🎬 ภาพ: บ๊ายบาย\nบาย' }).expect(200);
    const p = (await request(app).post(`/api/projects/${c.id}/autocut`).send({}).expect(200)).body;
    expect(p.clips.every((x: any) => x.candidates?.length > 0)).toBe(true);
    const filled = p.sections.filter((s: any) => s.placements.length).map((s: any) => s.sectionId);
    expect(filled).toEqual(expect.arrayContaining(['hook', 'look1', 'look2']));
    const t = (await request(app).get(`/api/projects/${c.id}/timeline`)).body;
    expect(t.durationInFrames).toBeGreaterThan(0);
    expect(p.sections.filter((s: any) => s.enabled).map((s: any) => s.sectionId)).toEqual(['hook', 'look1', 'look2', 'scene1', 'outro']);
    // the user switches a part on by hand (saved fine, script-only parts included) …
    const edited = { ...p, sections: p.sections.map((s: any) => (s.sectionId === 'tour' ? { ...s, enabled: true } : s)) };
    await request(app).put(`/api/projects/${c.id}`).send(edited).expect(200);
    // … "start over" (replace) goes back to the script's structure: same result (deterministic), not stacked
    const q = (await request(app).post(`/api/projects/${c.id}/autocut`).send({ replace: true }).expect(200)).body;
    expect(q.sections.find((s: any) => s.sectionId === 'tour').enabled).toBe(false);
    expect(q.sections.map((s: any) => s.placements)).toEqual(p.sections.map((s: any) => s.placements));
  }, 300000);

  it('serves a small frame of a clip at any second (cached)', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'frame', reviewType: 'food' })).body;
    await importAndWait(c.id, join(folder, 'multi'));
    const clip = (await request(app).get(`/api/projects/${c.id}`)).body.clips[0];
    const r = await request(app).get(`/api/projects/${c.id}/clips/${clip.id}/frame?t=3.2`).expect(200);
    expect(r.headers['content-type']).toMatch(/jpeg/);
    await request(app).get(`/api/projects/${c.id}/clips/${clip.id}/frame?t=99`).expect(200);
    await request(app).get(`/api/projects/${c.id}/clips/${clip.id}/frame?t=abc`).expect(400);
  }, 120000);

  it('rejects bad reviewType', async () => {
    await request(app).post('/api/projects').send({ name: 'x', reviewType: 'cars' }).expect(400);
  });

  it('PUT with unknown sectionId → 400', async () => {
    const c = await request(app).post('/api/projects').send({ name: 'x', reviewType: 'food' }).expect(201);
    const bad = { ...c.body, sections: [...c.body.sections, { sectionId: 'look9', enabled: true, presetId: 'none', placements: [], fields: {} }] };
    await request(app).put(`/api/projects/${c.body.id}`).send(bad).expect(400);
  });

  it('import returns clips for fixture folder and stores them', async () => {
    const c = await request(app).post('/api/projects').send({ name: 'imp', reviewType: 'fashion' }).expect(201);
    const r = await importAndWait(c.body.id, folder);
    expect(r.finished).toBe(5);
    expect(r.ignored).toContain('IMG_0001.AAE');
    const p = (await request(app).get(`/api/projects/${c.body.id}`)).body;
    expect(p.clips.length).toBe(5);
    await importAndWait(c.body.id, folder);
    expect((await request(app).get(`/api/projects/${c.body.id}`)).body.clips.length).toBe(5); // no duplicates
    const t = (await request(app).get(`/api/projects/${c.body.id}/timeline`).expect(200)).body;
    expect(t.durationInFrames).toBe(0);
    const clip = p.clips[0];
    await request(app).get(`/media/${c.body.id}/${clip.id}/thumb.jpg`).expect(200);
  });

  it('a second import of the same project while one runs joins the running job', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'twice', reviewType: 'food' })).body;
    const a = (await request(app).post(`/api/projects/${c.id}/import`).send({ folder }).expect(202)).body.jobId;
    const b = (await request(app).post(`/api/projects/${c.id}/import`).send({ folder }).expect(202)).body.jobId;
    expect(b).toBe(a);
    let st: any;
    do { await new Promise(r => setTimeout(r, 250)); st = (await request(app).get(`/api/import/${a}`)).body; } while (!st.done && !st.error);
    expect((await request(app).get(`/api/projects/${c.id}`)).body.clips.length).toBe(5);
  }, 300000);

  it('PUT keeps server-side clips (an autosave cannot drop clips added by a running import)', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'keep', reviewType: 'food' })).body;
    await importAndWait(c.id, folder);
    const put = await request(app).put(`/api/projects/${c.id}`).send({ ...c, clips: [] }).expect(200);
    expect(put.body.clips.length).toBe(5);
  }, 300000);

  it('render job reaches done and file exists', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'งาน ทดสอบ/1', reviewType: 'fashion' })).body;
    await importAndWait(c.id, folder);
    const { clips } = (await request(app).get(`/api/projects/${c.id}`)).body;
    const h264 = clips.find((x: any) => x.sourceName === 'h264-4s.mp4');
    const p = (await request(app).get(`/api/projects/${c.id}`)).body;
    p.sections.find((s: any) => s.sectionId === 'hook').placements = [{ clipId: h264.id, inSec: 0, outSec: null, mirror: false }];
    await request(app).put(`/api/projects/${c.id}`).send(p).expect(200);
    const t = (await request(app).get(`/api/projects/${c.id}/timeline`)).body;
    expect(t.shots[0].src).toMatch(new RegExp(`^/media/${c.id}/${h264.id}/proxy\\.mp4$`));
    const { jobId } = (await request(app).post(`/api/projects/${c.id}/render`).expect(202)).body;
    let st: any;
    for (let i = 0; i < 240; i++) {
      st = (await request(app).get(`/api/render/${jobId}`).set('Accept', 'application/json')).body;
      if (st.done || st.error) break;
      await new Promise(r => setTimeout(r, 500));
    }
    expect(st.error).toBeUndefined();
    expect(st.done).toBe(true);
    expect(existsSync(st.file)).toBe(true);
    expect(st.file).toMatch(/งาน ทดสอบ1 \d{4}-\d{2}-\d{2} \d{4}\.mp4$/);
  }, 300000);

  it('accepts a shot trimmed to exactly the 0.3s minimum (float-safe)', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'trim', reviewType: 'fashion' })).body;
    c.sections[1].placements = [{ clipId: 'x', inSec: 0.4, outSec: 0.7, mirror: false }];
    await request(app).put(`/api/projects/${c.id}`).send(c).expect(200);
    c.sections[1].placements = [{ clipId: 'x', inSec: 0.4, outSec: 0.6, mirror: false }];
    await request(app).put(`/api/projects/${c.id}`).send(c).expect(400);
  });

  it('server refuses non-localhost Host header', async () => {
    await request(app).get('/api/projects').set('Host', 'evil.example.com').expect(403);
  });
});

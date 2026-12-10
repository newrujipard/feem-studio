import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { ensureFixtures } from './helpers';

let app: any, root: string, folder: string;
beforeAll(async () => {
  root = process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-manage-'));
  folder = ensureFixtures();
  app = (await import('../src/server/app')).createApp();
});
async function imported(name: string) {
  const c = (await request(app).post('/api/projects').send({ name, reviewType: 'fashion' })).body;
  const { jobId } = (await request(app).post(`/api/projects/${c.id}/import`).send({ folder: join(folder, 'multi') }).expect(202)).body;
  for (let i = 0; i < 600 && !(await request(app).get(`/api/import/${jobId}`)).body.done; i++) await new Promise(r => setTimeout(r, 200));
  return (await request(app).get(`/api/projects/${c.id}`)).body;
}

describe('managing old work', () => {
  it('lists projects with a cover picture and how many clips and seconds they have', async () => {
    const p = await imported('ปก');
    const row = (await request(app).get('/api/projects').expect(200)).body.find((x: any) => x.id === p.id);
    expect(row).toMatchObject({ name: 'ปก', clips: 1, cover: expect.stringMatching(new RegExp(`^/media/${p.id}/`)) });
  }, 120000);

  it('renames', async () => {
    const c = (await request(app).post('/api/projects').send({ name: 'เก่า', reviewType: 'food' })).body;
    await request(app).post(`/api/projects/${c.id}/rename`).send({ name: '  ใหม่  ' }).expect(200);
    expect((await request(app).get(`/api/projects/${c.id}`)).body.name).toBe('ใหม่');
    await request(app).post(`/api/projects/${c.id}/rename`).send({ name: ' ' }).expect(400);
  });

  it('duplicates with its own copy of the footage (deleting the original leaves the copy working)', async () => {
    const p = await imported('ต้นฉบับ');
    const copy = (await request(app).post(`/api/projects/${p.id}/duplicate`).expect(201)).body;
    expect(copy.id).not.toBe(p.id);
    expect(copy.name).toBe('ต้นฉบับ (สำเนา)');
    expect(copy.clips[0].proxyPath).toContain(copy.id);
    await request(app).delete(`/api/projects/${p.id}`).expect(200);
    expect(existsSync(copy.clips[0].proxyPath)).toBe(true);
    expect(existsSync(join(root, 'Media', p.id))).toBe(false);
    await request(app).get(`/api/projects/${p.id}`).expect(404);
    expect((await request(app).get('/api/projects')).body.some((x: any) => x.id === p.id)).toBe(false);
  }, 120000);

  it('will not delete what does not exist, or a bad id', async () => {
    await request(app).delete('/api/projects/nope-0000').expect(404);
    await request(app).delete('/api/projects/..%2F..%2Fsettings').expect(404);
  });
});

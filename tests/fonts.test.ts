import { describe, it, expect, beforeAll } from 'vitest';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';

let app: any, root: string;
const MALI = join(__dirname, '..', 'assets', 'fonts', 'mali-thai-600-normal.woff2');
beforeAll(async () => {
  root = process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-fonts-'));
  app = (await import('../src/server/app')).createApp();
});

describe('my fonts (kept on this Mac only)', () => {
  it('adds a font file, lists it by its family name, serves it to the preview, removes it', async () => {
    expect((await request(app).get('/api/fonts').expect(200)).body).toEqual([]);
    const base64 = readFileSync(MALI).toString('base64');
    const added = (await request(app).post('/api/fonts').send({ name: 'ฟอนต์ ของฉัน.woff2', base64 }).expect(201)).body;
    expect(added).toMatchObject({ family: expect.stringMatching(/^Mali/), thai: true });
    const list = (await request(app).get('/api/fonts').expect(200)).body;
    expect(list).toHaveLength(1);
    expect(existsSync(join(root, 'Media', '_fonts', list[0].file))).toBe(true);
    await request(app).get(`/media/_fonts/${encodeURIComponent(list[0].file)}`).expect(200);
    await request(app).delete(`/api/fonts/${encodeURIComponent(list[0].file)}`).expect(200);
    expect((await request(app).get('/api/fonts')).body).toEqual([]);
  });
  it('refuses files that are not fonts, and paths outside the font folder', async () => {
    await request(app).post('/api/fonts').send({ name: 'x.ttf', base64: Buffer.from('not a font').toString('base64') }).expect(400);
    await request(app).post('/api/fonts').send({ name: 'x.exe', base64: readFileSync(MALI).toString('base64') }).expect(400);
    await request(app).delete('/api/fonts/..%2F..%2Fsettings.json').expect(400);
  });
});

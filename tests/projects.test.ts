import { describe, it, expect, beforeEach } from 'vitest';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let mod: typeof import('../src/server/projects');
let paths: typeof import('../src/server/paths');

beforeEach(async () => {
  process.env.FEEM_STUDIO_ROOT = mkdtempSync(join(tmpdir(), 'fs-'));
  mod = await import('../src/server/projects');
  paths = await import('../src/server/paths');
});

describe('projects', () => {
  it('create then load round-trips', async () => {
    const p = await mod.createProject('House of Aren', 'fashion');
    const q = await mod.loadProject(p.id);
    expect(q).toEqual(p);
    expect(q.audio).toEqual({ keepOriginal: true, volume: 0.3 });
    expect(q.style.accent).toBe('#F7B8CF');
    expect(q.sections.map(s => s.sectionId)[1]).toBe('hook');
  });
  it('save bumps updatedAt', async () => {
    const p = await mod.createProject('a', 'food');
    await new Promise(r => setTimeout(r, 5));
    await mod.saveProject({ ...p, name: 'b' });
    const q = await mod.loadProject(p.id);
    expect(q.name).toBe('b');
    expect(q.updatedAt > p.updatedAt).toBe(true);
  });
  it('list sorts newest first', async () => {
    const a = await mod.createProject('a', 'food');
    await new Promise(r => setTimeout(r, 5));
    const b = await mod.createProject('b', 'clinic');
    const l = await mod.listProjects();
    expect(l.map(x => x.id)).toEqual([b.id, a.id]);
    expect(Object.keys(l[0]).sort()).toEqual(['clips', 'id', 'name', 'reviewType', 'updatedAt']); // + cover once it has footage
  });
  it('save is atomic', async () => {
    const p = await mod.createProject('a', 'food');
    const dir = paths.projectsDir();
    expect(readdirSync(dir).some(f => f.endsWith('.tmp'))).toBe(false);
    writeFileSync(join(dir, `${p.id}.json.tmp`), '{corrupt');
    const q = await mod.loadProject(p.id);
    expect(q.name).toBe('a');
    const l = await mod.listProjects();
    expect(l).toHaveLength(1);
  });
});

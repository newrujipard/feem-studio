import { describe, it, expect, beforeAll } from 'vitest';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, copyFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The Desktop launcher updates the app from GitHub before opening it. Here "GitHub" is a local bare repo,
// npm is a stub that logs what it was asked to do, and the server start is skipped.
const ROOT = join(__dirname, '..');
const LAUNCHER = join(ROOT, 'install', 'Feem Studio.command');
let home: string, origin: string, work: string, app: string, stub: string, log: string;
const git = (cwd: string, ...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd }).toString().trim();
const commit = (msg: string, files: Record<string, string>) => {
  for (const [f, c] of Object.entries(files)) { mkdirSync(join(work, f, '..'), { recursive: true }); writeFileSync(join(work, f), c); }
  git(work, 'add', '-A'); git(work, 'commit', '-qm', msg); git(work, 'push', '-q', 'origin', 'HEAD:main');
  return git(work, 'rev-parse', 'HEAD');
};
const launch = (env: Record<string, string> = {}) => {
  writeFileSync(log, '');
  const out = execFileSync('bash', [LAUNCHER], { env: { ...process.env, HOME: home, PATH: `${stub}:${process.env.PATH}`, FEEM_NO_START: '1', NPM_LOG: log, ...env } }).toString();
  return { out, npm: readFileSync(log, 'utf8').trim().split('\n').filter(Boolean) };
};

beforeAll(() => {
  const t = mkdtempSync(join(tmpdir(), 'fs-upd-'));
  home = join(t, 'home'); origin = join(t, 'origin.git'); work = join(t, 'work'); stub = join(t, 'bin'); log = join(t, 'npm.log');
  mkdirSync(home); mkdirSync(stub); mkdirSync(join(home, 'Desktop'));
  execFileSync('git', ['init', '-q', '--bare', '-b', 'main', origin]);
  execFileSync('git', ['clone', '-q', origin, work]);
  writeFileSync(join(stub, 'npm'), '#!/bin/bash\necho "$*" >> "$NPM_LOG"\n[ "$*" = "run build" ] && [ -n "$FAIL_BUILD" ] && exit 1\nexit 0\n');
  chmodSync(join(stub, 'npm'), 0o755);
  mkdirSync(join(work, 'install'), { recursive: true });
  copyFileSync(LAUNCHER, join(work, 'install', 'Feem Studio.command'));
  commit('A', { 'package-lock.json': '{"v":1}', 'web/app.txt': 'a' });
  app = join(home, 'Applications', 'Feem Studio', 'app');
  mkdirSync(join(app, '..'), { recursive: true });
  execFileSync('git', ['clone', '-q', '-b', 'main', origin, app]);
});

describe('Desktop launcher keeps the app up to date', () => {
  it('pulls a new version, reinstalls packages when they changed, rebuilds, refreshes the Desktop icon', () => {
    const b = commit('B', { 'package-lock.json': '{"v":2}', 'web/app.txt': 'b' });
    const { out, npm } = launch();
    expect(git(app, 'rev-parse', 'HEAD')).toBe(b);
    expect(npm).toEqual(['ci', 'run build']);
    expect(out).toContain('อัปเดตเป็นเวอร์ชันใหม่แล้ว');
    expect(existsSync(join(home, 'Desktop', 'Feem Studio.command'))).toBe(true);
  });
  it('does nothing extra when already up to date', () => {
    expect(launch().npm).toEqual([]);
  });
  it('only rebuilds when the packages did not change', () => {
    const c = commit('C', { 'web/app.txt': 'c' });
    expect(launch().npm).toEqual(['run build']);
    expect(git(app, 'rev-parse', 'HEAD')).toBe(c);
  });
  it('goes back to the working version if the new one fails to build', () => {
    const c = git(app, 'rev-parse', 'HEAD');
    commit('D (broken)', { 'web/app.txt': 'd' });
    const { out, npm } = launch({ FAIL_BUILD: '1' });
    expect(out).toContain('อัปเดตไม่สำเร็จ');
    expect(git(app, 'rev-parse', 'HEAD')).toBe(c);
    expect(npm.filter(x => x === 'run build').length).toBe(2); // failed new build, then rebuilt the old one
  });
  it('still opens offline', () => {
    rmSync(origin, { recursive: true, force: true });
    const { out } = launch();
    expect(out).toContain('ไม่ได้เช็กอัปเดต');
  });
});

import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const ROOT = join(__dirname, '..');
const sh = (cmd: string, args: string[], env: Record<string, string> = {}) =>
  execFileSync(cmd, args, { cwd: ROOT, env: { ...process.env, ...env } }).toString();

describe('installer', () => {
  it('shellcheck is clean', () => {
    sh('shellcheck', ['install/install.sh', 'install/bootstrap.sh', 'install/Feem Studio.command', 'scripts/package.sh', 'tests/fixtures/make-fixtures.sh']);
  });
  it('install.sh --dry-run lists the steps', () => {
    const out = sh('bash', ['install/install.sh', '--dry-run'], { FEEM_FORCE_PLATFORM: 'Darwin', FEEM_WEB_DIR: join(ROOT, 'web') });
    for (const step of ['brew install node@22 ffmpeg-full', 'zscale', 'xattr -dr com.apple.quarantine', 'npm ci --omit=dev', 'ensureBrowser', 'Feem Studio.command', 'Projects', 'Exports'])
      expect(out).toContain(step);
  });
  it('install.sh --in-place (from GitHub) builds the web UI itself and copies nothing', () => {
    const out = sh('bash', ['install/install.sh', '--dry-run', '--in-place'], { FEEM_FORCE_PLATFORM: 'Darwin', FEEM_WEB_DIR: '/nonexistent' });
    expect(out).toContain('npm ci');
    expect(out).toContain('npm run build');
    expect(out).not.toContain('--omit=dev');
    expect(out).not.toContain('rsync');
  });
  it('bootstrap.sh gets the app from GitHub, then installs it in place', () => {
    const out = sh('bash', ['install/bootstrap.sh', '--dry-run'], { FEEM_FORCE_PLATFORM: 'Darwin' });
    expect(out).toContain('git clone');
    expect(out).toContain('https://github.com/newrujipard/feem-studio.git');
    expect(out).toContain('install.sh --in-place');
  });
  it('launcher points the app at ffmpeg-full', () => {
    const cmd = require('node:fs').readFileSync(join(ROOT, 'install', 'Feem Studio.command'), 'utf8');
    expect(cmd).toContain('brew --prefix ffmpeg-full');
    expect(cmd).toContain('FFMPEG_PATH');
    expect(cmd).toContain('FFPROBE_PATH');
  });
  it('refuses to install without a built web UI', () => {
    expect(() => sh('bash', ['install/install.sh', '--dry-run'], { FEEM_FORCE_PLATFORM: 'Darwin', FEEM_WEB_DIR: '/nonexistent' })).toThrow();
  });
  it('refuses to run on non-mac without dry-run', () => {
    expect(() => sh('bash', ['install/install.sh'], { FEEM_FORCE_PLATFORM: 'Linux' })).toThrow();
  });
  it('package.sh builds a zip with installer and built web', () => {
    const zip = sh('bash', ['scripts/package.sh']).trim().split('\n').pop()!;
    const list = sh('unzip', ['-Z1', zip]);
    for (const f of ['FeemStudio/install/install.sh', 'FeemStudio/install/Feem Studio.command', 'FeemStudio/install/README-TH.md',
      'FeemStudio/dist/web/index.html', 'FeemStudio/package-lock.json', 'FeemStudio/remotion/FeemReel.tsx', 'FeemStudio/assets/fonts/mali-thai-400-normal.woff2'])
      expect(list).toContain(f);
    expect(list).not.toContain('node_modules/');
    expect(list).not.toContain('.superpowers/');
  }, 120000);
});

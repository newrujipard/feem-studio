import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

export const FIXTURES = join(__dirname, 'fixtures', 'gen');
export function ensureFixtures(): string {
  execFileSync(join(__dirname, 'fixtures', 'make-fixtures.sh'), { stdio: 'ignore' });
  return FIXTURES;
}
export function ffprobeJson(file: string): any {
  return JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file]).toString());
}
export function videoStream(file: string): any {
  return ffprobeJson(file).streams.find((s: any) => s.codec_type === 'video');
}
/** Mean luma (0–255) of the frame at `t` seconds. */
export function meanLuma(file: string, t = 0.5): number {
  const out = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', file, '-frames:v', '1',
    '-vf', 'scale=64:-1,format=gray', '-f', 'rawvideo', '-']);
  return out.reduce((a, b) => a + b, 0) / out.length;
}

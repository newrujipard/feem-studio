import { bundle } from '@remotion/bundler';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..');
let cached: Promise<string> | null = null;

/** Bundles the Remotion project once per process (fonts served from assets/). */
export function getBundle(): Promise<string> {
  cached ??= bundle({ entryPoint: join(ROOT, 'remotion', 'index.ts'), publicDir: join(ROOT, 'assets') });
  return cached;
}
export const browserExecutable = (): string | null => process.env.REMOTION_BROWSER || null;

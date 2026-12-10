import { chmod, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { studioRoot } from './paths';
import { DEFAULT_GEMINI_MODEL, GEMINI_MODELS } from './gemini';

export interface Settings { geminiKey?: string; geminiModel?: string }
const file = () => join(studioRoot(), 'settings.json');

export async function loadSettings(): Promise<Settings> {
  try { return JSON.parse(await readFile(file(), 'utf8')); } catch { return {}; }
}

/** Saves settings readable by this Mac user only (the file holds the Gemini key). */
export async function saveSettings(s: Settings): Promise<void> {
  await mkdir(studioRoot(), { recursive: true });
  await writeFile(file(), JSON.stringify(s, null, 2), { mode: 0o600 });
  await chmod(file(), 0o600);
}

/** What the screen may see: whether a key is set and its last 4 characters, never the key. */
export function publicSettings(s: Settings) {
  return {
    hasGeminiKey: !!s.geminiKey, ...(s.geminiKey ? { keyHint: `…${s.geminiKey.slice(-4)}` } : {}),
    geminiModel: s.geminiModel ?? DEFAULT_GEMINI_MODEL, models: GEMINI_MODELS,
  };
}

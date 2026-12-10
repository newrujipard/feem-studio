import { defineConfig } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'fs-e2e-'));
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 300_000,
  use: { baseURL: 'http://127.0.0.1:4799', viewport: { width: 1440, height: 900 },
    launchOptions: process.env.REMOTION_BROWSER ? { executablePath: process.env.REMOTION_BROWSER } : {} },
  webServer: [{ command: 'npx tsx tests/helpers/fakeGeminiServer.ts', url: 'http://127.0.0.1:4798/v1beta/files/x', timeout: 60_000, reuseExistingServer: false }, {
    command: 'npm run build && npx tsx src/server/main.ts',
    url: 'http://127.0.0.1:4799/api/projects', timeout: 180_000, reuseExistingServer: false,
    env: { PORT: '4799', FEEM_STUDIO_ROOT: root, REMOTION_BROWSER: process.env.REMOTION_BROWSER ?? '', GEMINI_BASE_URL: 'http://127.0.0.1:4798', FEEM_GEMINI_POLL_MS: '20' },
  }],
});

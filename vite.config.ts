import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { join } from 'node:path';

export default defineConfig({
  root: join(__dirname, 'web'),
  plugins: [react()],
  build: { outDir: join(__dirname, 'dist', 'web'), emptyOutDir: true, chunkSizeWarningLimit: 4000 },
  server: { proxy: { '/api': 'http://127.0.0.1:4747', '/media': 'http://127.0.0.1:4747', '/fonts': 'http://127.0.0.1:4747' } },
});

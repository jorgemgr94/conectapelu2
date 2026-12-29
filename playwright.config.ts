import 'dotenv/config';
import { defineConfig } from '@playwright/test';

const { hostname } = new URL(process.env.DATABASE_URL ?? 'postgres://missing');
if (!['127.0.0.1', 'localhost'].includes(hostname)) {
  throw new Error('Browser tests write data. They only run against local Supabase.');
}

const port = 3200;

export default defineConfig({
  testDir: 'e2e',
  timeout: 30_000,
  workers: 2,
  reporter: 'list',
  outputDir: 'node_modules/.cache/playwright',
  use: { baseURL: `http://127.0.0.1:${port}`, locale: 'es-MX', trace: 'retain-on-failure' },
  webServer: {
    command: `node node_modules/next/dist/bin/next start -p ${port}`,
    url: `http://127.0.0.1:${port}/login`,
  },
});

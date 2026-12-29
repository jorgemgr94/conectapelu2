import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      // Next.js resolves this marker itself; outside the bundler it only needs to exist.
      'server-only': fromRoot('./src/test/server-only.ts'),
      '@': fromRoot('./src'),
    },
  },
  test: {
    // Database files open their own pools; keep the total below PostgreSQL's connection limit.
    maxWorkers: 4,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary', 'html'],
      // Every server entry point and rule counts, including files no test imports.
      include: ['src/app/actions/**', 'src/app/auth/**', 'src/lib/**', 'src/server/**'],
      exclude: ['src/**/*.test.ts'],
      // Raise these with each change; never lower them to make a change pass.
      thresholds: { branches: 50, functions: 71, lines: 65, statements: 65 },
    },
    projects: [
      {
        extends: true,
        test: {
          name: 'unit',
          include: ['src/**/*.test.ts'],
          exclude: ['src/**/*.db.test.ts'],
        },
      },
      {
        extends: true,
        test: {
          name: 'db',
          include: ['src/**/*.db.test.ts'],
          globalSetup: ['src/test/global-setup.ts'],
          setupFiles: ['src/test/setup-db.ts'],
        },
      },
    ],
  },
});

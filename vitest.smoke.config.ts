import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['scripts/smoke/**/*.test.ts'],
    fileParallelism: false,
    testTimeout: 30000,
  },
  resolve: {
    alias: {
      '@briqs/services': resolve(__dirname, 'packages/services/src'),
      '@briqs/db': resolve(__dirname, 'packages/db/src'),
    },
  },
});

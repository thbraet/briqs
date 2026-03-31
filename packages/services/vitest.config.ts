import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    exclude: ['dist/**', 'node_modules/**'],
    setupFiles: [],
    // Run test files serially to prevent database state conflicts between files
    fileParallelism: false,
    env: {
      DATABASE_URL: 'postgresql://postgres@127.0.0.1:5432/briqs',
    },
  },
});

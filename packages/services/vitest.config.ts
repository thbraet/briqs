import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: [],
    env: {
      DATABASE_URL: 'postgresql://postgres@127.0.0.1:5432/briqs',
    },
  },
});

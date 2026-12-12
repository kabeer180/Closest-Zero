import { defineConfig } from 'vitest/config';

// Unit tests cover pure TypeScript (engine, colour, imaging, services), so they
// run in Node without a browser. IndexedDB tests use fake-indexeddb.
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});

import { defineConfig } from 'vitest/config';

// Unit tests for pure TypeScript logic only (no React Native imports).
export default defineConfig({
  test: { include: ['src/**/*.test.ts'] },
});

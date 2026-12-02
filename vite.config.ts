import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative base so that the build works from any path on a static host.
  base: './',
  build: {
    target: 'es2022',
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.spec.ts'],
  },
});

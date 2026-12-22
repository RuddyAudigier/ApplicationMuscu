import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['legacy/**', 'node_modules/**', 'e2e/**', 'tests/e2e/**'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/**/*.d.ts', 'src/main.tsx', 'src/vite-env.d.ts'],
      reporter: ['text', 'lcov'],
      // Niveau actuel : à relever quand la couverture monte, jamais à baisser.
      thresholds: {
        lines: 68,
        branches: 59,
        functions: 62,
        statements: 67,
        'src/domain/**': { lines: 87, branches: 76 },
      },
    },
  },
});

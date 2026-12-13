import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const puerto = process.env.PORT || 3000;

export default defineConfig({
  plugins: [svelte()],
  server: { proxy: { '/api': `http://localhost:${puerto}` } },
  // Svelte 5 necesita la condición 'browser' para montar componentes en jsdom
  resolve: process.env.VITEST ? { conditions: ['browser'] } : {},
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
    setupFiles: ['tests/setup.js'],
    // `npm run test:coverage` (dev-inspector): LCOV en reports/unit/, subcarpeta propia porque
    // Vitest limpia su directorio y dev-inspector guarda sus corridas en reports/.
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{js,svelte}', 'server/**/*.js'],
      // Entradas de una línea (montaje y listen); su lógica está en App.svelte y app.js.
      exclude: ['src/main.js', 'server/server.js'],
      reporter: ['text-summary', 'lcov'],
      reportsDirectory: 'reports/unit',
    },
  },
});

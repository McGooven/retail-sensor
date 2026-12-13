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
  },
});

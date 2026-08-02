import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  preview: { allowedHosts: ['.trycloudflare.com'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Aurora Todo',
        short_name: 'Aurora',
        description: 'A local-first task manager with offline support.',
        theme_color: '#d95d32',
        background_color: '#f6f0e6',
        display: 'standalone',
        start_url: '/',
        icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
      workbox: { navigateFallbackDenylist: [/^\/api\//] },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)/ },
            { name: 'mantine', test: /node_modules\/@mantine/ },
            { name: 'data', test: /node_modules\/(@tanstack|zustand|localforage|zod)/ },
            { name: 'interactions', test: /node_modules\/(@dnd-kit|motion|fuse.js)/ },
          ],
        },
      },
    },
  },
  test: {
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/todos.ts', 'src/storage.ts', 'src/ui-store.ts'],
      thresholds: { branches: 90, functions: 100, lines: 95, statements: 95 },
    },
  },
});

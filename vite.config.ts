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
    minify: true,
    cssMinify: true,
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules\/(react|react-dom|scheduler)/ },
            { name: 'forms', test: /node_modules\/(@hookform|react-hook-form)/ },
            { name: 'validation', test: /node_modules\/zod/ },
            { name: 'storage', test: /node_modules\/localforage/ },
            { name: 'interactions', test: /node_modules\/@dnd-kit/ },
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
      include: ['src/todo-draft.ts', 'src/todos.ts', 'src/storage.ts'],
      thresholds: { branches: 90, functions: 100, lines: 95, statements: 95 },
    },
  },
});

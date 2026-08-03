import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const base = process.env.VITE_BASE_PATH ?? '/';

export default defineConfig({
  base,
  preview: { allowedHosts: ['.trycloudflare.com'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        id: base,
        scope: base,
        start_url: base,
        name: 'Aurora Todo',
        short_name: 'Aurora',
        description: 'A local-first task manager with search, drag ordering, and offline support.',
        lang: 'en',
        dir: 'ltr',
        categories: ['productivity', 'utilities'],
        theme_color: '#d95d32',
        background_color: '#fdfdfc',
        display: 'standalone',
        display_override: ['window-controls-overlay', 'standalone'],
        orientation: 'any',
        prefer_related_applications: false,
        icons: [
          { src: `${base}pwa-192x192.png`, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: `${base}pwa-512x512.png`, sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: `${base}pwa-maskable-512x512.png`,
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        cleanupOutdatedCaches: true,
        globIgnores: ['**/aurora-todo-source.zip'],
        clientsClaim: true,
        skipWaiting: true,
        navigateFallbackDenylist: [/\/api\//, /\/aurora-todo-source\.zip$/],
      },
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

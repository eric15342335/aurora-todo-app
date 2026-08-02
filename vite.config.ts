import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

function inlineCss(): Plugin {
  return {
    name: 'inline-css',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];
      if (html?.type !== 'asset' || typeof html.source !== 'string') return;

      let source = html.source;
      for (const [fileName, output] of Object.entries(bundle)) {
        if (output.type !== 'asset' || !fileName.endsWith('.css')) continue;
        const css = typeof output.source === 'string' ? output.source : new TextDecoder().decode(output.source);
        const link = `<link rel="stylesheet" crossorigin href="/${fileName}">`;
        if (!source.includes(link)) continue;
        source = source.replace(link, `<style>${css}</style>`);
        delete bundle[fileName];
      }
      html.source = source;
    },
  };
}

export default defineConfig(({ mode }) => ({
  preview: { allowedHosts: ['.trycloudflare.com'] },
  plugins: [
    ...(mode === 'test' ? [] : [preact()]),
    inlineCss(),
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
  test: {
    globals: true,
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json-summary'],
      include: ['src/todos.ts', 'src/storage.ts'],
      thresholds: { branches: 90, functions: 100, lines: 95, statements: 95 },
    },
  },
}));

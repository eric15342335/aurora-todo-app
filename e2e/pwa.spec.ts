import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { openApp } from './helpers.js';

test('provides accurate browser-specific manual installation guidance', async ({ browserName, page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Install Aurora' }).click();
  const dialog = page.getByRole('dialog', { name: 'Install Aurora' });
  await expect(dialog).toBeVisible();

  if (browserName === 'firefox') {
    await expect(dialog.locator('[data-install-method="firefox-desktop"]')).toBeVisible();
    await expect(dialog).toContainText('does not currently provide native manifest-based PWA installation');
  } else {
    await expect(dialog.locator('[data-install-method="browser-menu"]')).toBeVisible();
    await expect(dialog).toContainText('Install app or Add to Home screen');
  }
});

test('does not show the install action when already running as a standalone app', async ({ page }) => {
  await page.addInitScript(() => {
    const originalMatchMedia = globalThis.matchMedia.bind(globalThis);
    globalThis.matchMedia = (query: string) => {
      if (query !== '(display-mode: standalone)') return originalMatchMedia(query);
      return {
        matches: true,
        media: query,
        onchange: null,
        addEventListener: () => true,
        removeEventListener: () => true,
        addListener: () => true,
        removeListener: () => true,
        dispatchEvent: () => true,
      };
    };
  });
  await openApp(page);
  await expect(page.getByRole('button', { name: 'Install Aurora' })).toHaveCount(0);
});

test('downloads the source archive after the service worker controls the page', async ({ page }) => {
  await openApp(page);
  await page.waitForLoadState('load');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload({ waitUntil: 'networkidle' });
  }

  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Download Aurora source code' }).click(),
  ]);
  expect(await download.failure()).toBeNull();
  expect(download.suggestedFilename()).toBe('aurora-todo-source.zip');

  const downloadPath = await download.path();
  if (!downloadPath) throw new Error('Source archive did not produce a local download path');
  const archive = await readFile(downloadPath);

  expect(archive.byteLength).toBeGreaterThan(10_000);
  expect([...archive.subarray(0, 4)]).toEqual([80, 75, 3, 4]);
});

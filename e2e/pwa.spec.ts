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

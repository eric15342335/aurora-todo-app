import { expect, test } from '@playwright/test';

import { openApp, taskCard } from './helpers.js';

test.beforeEach(async ({ page }) => openApp(page));

test('reloads offline after the service worker controls the page', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Aurora', exact: true })).toBeVisible();
    await expect(taskCard(page, 'Plan your next task')).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

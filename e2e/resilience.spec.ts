import { expect, test } from '@playwright/test';

import { openApp, taskCard } from './helpers.js';

test.beforeEach(async ({ page }) => openApp(page));

test('reorders tasks by dragging and persists manual order', async ({ page }) => {
  const source = page.getByRole('button', { name: 'Reorder Try search and filters' });
  const target = taskCard(page, 'Plan your next task');
  const sourceBox = await source.boundingBox();
  const targetBox = await target.boundingBox();

  expect(sourceBox).not.toBeNull();
  expect(targetBox).not.toBeNull();
  if (sourceBox && targetBox) {
    await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 3, { steps: 12 });
    await page.mouse.up();
  }

  await expect(page.getByRole('article').first()).toHaveAccessibleName('Try search and filters');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('article').first()).toHaveAccessibleName('Try search and filters');
});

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

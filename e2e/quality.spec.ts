import { expect, test } from '@playwright/test';
import axe from 'axe-core';

import { openApp, taskCard } from './helpers.js';

test.beforeEach(async ({ page }) => openApp(page));

test('uses the readable heading font and has no horizontal overflow', async ({ page }) => {
  const metrics = await page.evaluate(() => {
    const brand = document.querySelector('.brand-name');
    const focusTitle = document.querySelector('.focus-title');
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      brandFont: brand ? getComputedStyle(brand).fontFamily : '',
      focusFont: focusTitle ? getComputedStyle(focusTitle).fontFamily : '',
    };
  });

  expect(metrics.overflow).toBeLessThanOrEqual(0);
  expect(metrics.brandFont).toContain('Source Serif 4 Variable');
  expect(metrics.focusFont).toContain('Source Serif 4 Variable');
});

test('keeps the task dialog inside the viewport', async ({ page }) => {
  await page.getByRole('button', { name: 'New task' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a task' });
  const box = await dialog.boundingBox();
  const viewport = page.viewportSize();

  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  if (box && viewport) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
    expect(box.y + box.height).toBeLessThanOrEqual(viewport.height);
  }
});

test('has no detectable WCAG A or AA violations in a real browser', async ({ page }) => {
  await page.addScriptTag({ content: axe.source });
  const result = await page.evaluate(async () => {
    const browserAxe = Reflect.get(globalThis, 'axe') as {
      run: (context: Document, options: object) => Promise<{ violations: unknown[] }>;
    };
    return browserAxe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });
  });

  expect(result.violations).toEqual([]);
});

test('persists the selected color scheme across reloads', async ({ page }) => {
  await page.getByRole('button', { name: 'Toggle color scheme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
});

test('serves application routes through the production fallback', async ({ page }) => {
  await page.goto('/tasks/today', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Aurora', exact: true })).toBeVisible();
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
});

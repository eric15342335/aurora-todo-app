import { expect, test } from '@playwright/test';
import axe from 'axe-core';

import { openApp, taskCard } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const shifts: number[] = [];
    Reflect.set(globalThis, '__auroraLayoutShifts', shifts);
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        const layoutShift = entry as PerformanceEntry & { hadRecentInput?: boolean; value?: number };
        if (!layoutShift.hadRecentInput && typeof layoutShift.value === 'number') shifts.push(layoutShift.value);
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await openApp(page);
});

test('uses stable system fonts, removes the banner, and has no layout shift or horizontal overflow', async ({
  page,
}) => {
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(() => {
    const brand = document.querySelector('.brand-name');
    const header = document.querySelector('.app-header');
    const toolbar = document.querySelector('.toolbar');
    const resourceNames = performance.getEntriesByType('resource').map(({ name }) => name);
    const shifts = Reflect.get(globalThis, '__auroraLayoutShifts') as number[];
    const headerBox = header?.getBoundingClientRect();
    const toolbarBox = toolbar?.getBoundingClientRect();

    return {
      bannerCount: [...document.querySelectorAll('h1, h2')].filter(({ textContent }) =>
        textContent?.includes('Tasks, clearly'),
      ).length,
      brandFont: brand ? getComputedStyle(brand).fontFamily : '',
      cls: shifts.reduce((total, value) => total + value, 0),
      fontRequests: resourceNames.filter((name) => /\.(?:woff2?|ttf|otf)(?:\?|$)/i.test(name)),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      toolbarGap: headerBox && toolbarBox ? toolbarBox.top - headerBox.bottom : Number.POSITIVE_INFINITY,
    };
  });

  expect(metrics.bannerCount).toBe(0);
  expect(metrics.brandFont).toContain('system-ui');
  expect(metrics.fontRequests).toEqual([]);
  expect(metrics.cls).toBeLessThanOrEqual(0.001);
  expect(metrics.overflow).toBeLessThanOrEqual(0);
  expect(metrics.toolbarGap).toBeLessThanOrEqual(1);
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
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
});

test('serves application routes through the production fallback', async ({ page }) => {
  await page.goto('/tasks/today', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Aurora', exact: true })).toBeVisible();
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
});

import { expect, test } from '@playwright/test';
import axe from 'axe-core';

import { openApp, taskCard } from './helpers.js';

test.beforeEach(async ({ page }) => openApp(page));

test('keeps the custom heading font stable and removes the large banner', async ({ page }) => {
  await page.addInitScript(() => {
    let cumulativeLayoutShift = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as (PerformanceEntry & { hadRecentInput: boolean; value: number })[]) {
        if (!entry.hadRecentInput) cumulativeLayoutShift += entry.value;
      }
    });
    observer.observe({ type: 'layout-shift', buffered: true });
    Object.defineProperty(globalThis, '__auroraCumulativeLayoutShift', {
      configurable: true,
      get: () => cumulativeLayoutShift,
    });
  });

  await page.reload({ waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  const metrics = await page.evaluate(() => {
    const brand = document.querySelector('.brand-name');
    const layoutShift: unknown = Reflect.get(globalThis, '__auroraCumulativeLayoutShift');
    return {
      bannerCount: document.querySelectorAll('.focus-title').length,
      brandFont: brand ? getComputedStyle(brand).fontFamily : '',
      fontReady: document.fonts.check('32px "Source Serif 4 Variable"'),
      layoutShift: typeof layoutShift === 'number' ? layoutShift : 0,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

  expect(metrics.overflow).toBeLessThanOrEqual(0);
  expect(metrics.bannerCount).toBe(0);
  expect(metrics.brandFont).toContain('Source Serif 4 Variable');
  expect(metrics.fontReady).toBe(true);
  expect(metrics.layoutShift).toBeLessThanOrEqual(0.01);
  await expect(page.getByText('Tasks, clearly.', { exact: true })).toHaveCount(0);
  await expect(page.locator('.progress-summary')).toBeVisible();
});

test('provides accessible project links and a downloadable source archive', async ({ page }) => {
  const github = page.getByRole('link', { name: 'View eric15342335 on GitHub' });
  const openAi = page.getByRole('link', { name: 'Read the GPT-5.6 Sol release on OpenAI' });
  const source = page.getByRole('link', { name: 'Download Aurora source code' });

  await expect(github).toHaveAttribute('href', 'https://github.com/eric15342335');
  await expect(github).toHaveAttribute('target', '_blank');
  await expect(github).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(openAi).toHaveAttribute('href', 'https://openai.com/index/gpt-5-6/');
  await expect(openAi).toHaveAttribute('target', '_blank');
  await expect(openAi).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(source).toHaveAttribute('href', '/aurora-todo-source.zip');
  await expect(source).toHaveAttribute('download', 'aurora-todo-source.zip');

  const archive = await page.request.get('/aurora-todo-source.zip');
  expect(archive.ok()).toBe(true);
  expect(archive.headers()['content-type']).toContain('application/zip');
  const archiveBody = await archive.body();
  expect(archiveBody.byteLength).toBeGreaterThan(10_000);

  await page.setViewportSize({ width: 320, height: 800 });
  await expect(github).toBeVisible();
  await expect(openAi).toBeVisible();
  await expect(source).toBeVisible();
  await expect(page.getByRole('button', { name: /Switch to (?:light|dark) theme/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New task' })).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('uses a slim, non-stacking input focus indicator', async ({ page }) => {
  const search = page.getByRole('textbox', { name: 'Search' });
  await search.focus();
  const focusStyle = await search.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      borderWidth: Number.parseFloat(style.borderWidth),
      boxShadow: style.boxShadow,
      outlineOffset: Number.parseFloat(style.outlineOffset),
      outlineWidth: Number.parseFloat(style.outlineWidth),
    };
  });

  expect(focusStyle.borderWidth).toBeLessThanOrEqual(1);
  expect(focusStyle.outlineWidth).toBeLessThanOrEqual(1);
  expect(focusStyle.outlineOffset).toBeLessThanOrEqual(1);
  expect(focusStyle.boxShadow).toBe('none');
});

test('uses a button-based due-date picker without a text input', async ({ page }) => {
  await page.getByRole('button', { name: 'New task' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a task' });
  const dueDate = dialog.getByRole('button', { name: 'Due date', exact: true });

  await expect(dueDate).toBeVisible();
  await expect(dialog.getByRole('textbox', { name: 'Due date', exact: true })).toHaveCount(0);
  await dueDate.focus();
  await expect(dueDate).toBeFocused();
  expect(await dueDate.evaluate((element) => element.tagName)).toBe('BUTTON');
  await dueDate.click();
  await expect(page.getByRole('dialog').filter({ hasText: /August 2026/ })).toBeVisible();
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
  await page.evaluate(() => localStorage.setItem('mantine-color-scheme', 'light'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
});

test('serves application routes through the production fallback', async ({ page }) => {
  await page.goto('/tasks/today', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Aurora', exact: true })).toBeVisible();
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
});

test('preserves controls and focus indicators in forced-colors mode', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.reload({ waitUntil: 'domcontentloaded' });

  const search = page.getByRole('textbox', { name: 'Search' });
  await expect(search).toBeVisible();
  await expect(page.getByRole('button', { name: 'New task' })).toBeVisible();
  await search.focus();
  const focus = await search.evaluate((element) => {
    const style = getComputedStyle(element);
    return { outlineStyle: style.outlineStyle, outlineWidth: Number.parseFloat(style.outlineWidth) };
  });
  expect(focus.outlineStyle).not.toBe('none');
  expect(focus.outlineWidth).toBeGreaterThanOrEqual(2);
});

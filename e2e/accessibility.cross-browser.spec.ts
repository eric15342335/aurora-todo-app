import { expect, test } from '@playwright/test';
import axe from 'axe-core';

import { openApp } from './helpers.js';

async function runAxe(page: import('@playwright/test').Page) {
  await page.addScriptTag({ content: axe.source });
  return page.evaluate(async () => {
    const browserAxe = Reflect.get(globalThis, 'axe') as {
      run: (context: Document, options: object) => Promise<{ violations: unknown[] }>;
    };
    return browserAxe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    });
  });
}

test('resolves the OS dark theme before application JavaScript and keeps the toggle synchronized', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => {
    try {
      localStorage.removeItem('mantine-color-scheme');
    } catch {
      // Storage can be disabled by browser privacy settings.
    }
  });
  await page.route('**/assets/index-*.js', (route) => route.abort());
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('data-resolved-color-scheme', 'dark');

  await page.unroute('**/assets/index-*.js');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'dark');
  const toggle = page.getByRole('button', { name: 'Switch to light theme' });
  await expect(toggle).toHaveAttribute('data-theme-icon', 'dark');

  await toggle.click();
  await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', 'light');
  await expect(page.getByRole('button', { name: 'Switch to dark theme' })).toHaveAttribute('data-theme-icon', 'light');
});

for (const scheme of ['light', 'dark'] as const) {
  test(`passes WCAG AA checks in the ${scheme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.evaluate(() => localStorage.setItem('mantine-color-scheme', 'auto'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-mantine-color-scheme', scheme);
    const result = await runAxe(page);
    expect(result.violations).toEqual([]);
  });
}

test('keeps text, controls, and keyboard focus usable at 200% text size', async ({ page }) => {
  await openApp(page);
  const sectionSize = await page
    .locator('.section-label')
    .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));
  expect(sectionSize).toBeGreaterThanOrEqual(14);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await expect(page.getByRole('textbox', { name: 'Search' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'New task' })).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);

  const search = page.getByRole('textbox', { name: 'Search' });
  await search.focus();
  const focus = await search.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      borderWidth: Number.parseFloat(style.borderWidth),
      boxShadow: style.boxShadow,
      outlineStyle: style.outlineStyle,
      outlineWidth: Number.parseFloat(style.outlineWidth),
    };
  });
  expect(focus.outlineStyle).not.toBe('none');
  expect(focus.outlineWidth).toBe(1);
  expect(focus.borderWidth).toBeLessThanOrEqual(1);
  expect(focus.boxShadow).toBe('none');
});

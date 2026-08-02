import { expect, test } from '@playwright/test';

import { openApp } from './helpers.js';

test('derives the indicator inset from layout without border rounding', async ({ page }) => {
  await openApp(page);

  const geometry = await page.evaluate(() => {
    const root = document.querySelector<HTMLElement>('.aurora-segmented-control');
    const indicator = document.querySelector<HTMLElement>('.aurora-segmented-control-indicator');
    const activeLabel = document.querySelector<HTMLElement>('.aurora-segmented-control-label[data-active]');

    if (!root || !indicator || !activeLabel) throw new Error('Segmented control geometry is unavailable');

    const rootStyle = getComputedStyle(root);
    const rootRect = root.getBoundingClientRect();
    const indicatorRect = indicator.getBoundingClientRect();
    const activeRect = activeLabel.getBoundingClientRect();
    const transform = new DOMMatrixReadOnly(indicator.style.transform);

    return {
      paddingBlockStart: Number.parseFloat(rootStyle.paddingBlockStart),
      borderBlockStartWidth: Number.parseFloat(rootStyle.borderBlockStartWidth),
      outlineWidth: Number.parseFloat(rootStyle.outlineWidth),
      targetInset: activeRect.top - rootRect.top,
      indicatorInset: transform.m42,
      alignmentOffset: Math.abs(indicatorRect.top - activeRect.top),
    };
  });

  expect(geometry.borderBlockStartWidth).toBe(0);
  expect(geometry.outlineWidth).toBeGreaterThan(0);
  expect(geometry.targetInset).toBeCloseTo(geometry.paddingBlockStart, 2);
  expect(geometry.indicatorInset).toBeCloseTo(geometry.paddingBlockStart, 2);
  expect(geometry.alignmentOffset).toBeLessThanOrEqual(0.01);
});

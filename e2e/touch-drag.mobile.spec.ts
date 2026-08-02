import { expect, type CDPSession, type Page, test } from '@playwright/test';

import { openApp } from './helpers.js';

interface Point {
  x: number;
  y: number;
}

function requireBox(box: Awaited<ReturnType<ReturnType<Page['getByRole']>['boundingBox']>>, label: string) {
  if (!box) throw new Error(`Could not measure ${label}`);
  return box;
}

async function dispatchTouch(
  client: CDPSession,
  type: 'touchStart' | 'touchMove' | 'touchEnd',
  point: Point,
): Promise<void> {
  await client.send('Input.dispatchTouchEvent', {
    type,
    touchPoints: type === 'touchEnd' ? [] : [{ ...point, radiusX: 1, radiusY: 1, force: 1, id: 1 }],
  });
}

test.beforeEach(async ({ page }) => openApp(page));

test('keeps the dragged task grab point aligned with a mobile touch and persists the drop', async ({
  page,
  context,
}) => {
  const sourceTitle = 'Try search and filters';
  const source = page.getByRole('button', { name: `Reorder ${sourceTitle}` });
  const card = page.getByRole('article', { name: sourceTitle, exact: true });
  const target = page.getByRole('article', { name: 'Plan your next task', exact: true });
  const sourceBox = requireBox(await source.boundingBox(), 'mobile drag handle');
  const cardBox = requireBox(await card.boundingBox(), 'mobile dragged task');
  const targetBox = requireBox(await target.boundingBox(), 'mobile drop target');
  const start: Point = { x: sourceBox.x + sourceBox.width / 2, y: sourceBox.y + sourceBox.height / 2 };
  const end: Point = { x: start.x + 120, y: targetBox.y + targetBox.height / 3 };
  const grabOffset = { x: start.x - cardBox.x, y: start.y - cardBox.y };
  const client = await context.newCDPSession(page);

  await dispatchTouch(client, 'touchStart', start);
  await dispatchTouch(client, 'touchMove', { x: start.x + 10, y: start.y - 8 });
  await expect(card).toHaveClass(/dragging/);
  await dispatchTouch(client, 'touchMove', end);
  await expect
    .poll(() =>
      card.evaluate(
        (element, { offset, touch }) => {
          const rect = element.getBoundingClientRect();
          return Math.max(Math.abs(rect.x + offset.x - touch.x), Math.abs(rect.y + offset.y - touch.y));
        },
        { offset: grabOffset, touch: end },
      ),
    )
    .toBeLessThanOrEqual(2);

  await dispatchTouch(client, 'touchEnd', end);
  await expect(page.getByRole('article').first()).toHaveAccessibleName(sourceTitle);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('article').first()).toHaveAccessibleName(sourceTitle);
});

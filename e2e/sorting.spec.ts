import { expect, type Page, test } from '@playwright/test';

import { createTask, openApp } from './helpers.js';

interface Point {
  x: number;
  y: number;
}

function requireBox(box: Awaited<ReturnType<ReturnType<Page['getByRole']>['boundingBox']>>, label: string) {
  if (!box) throw new Error(`Could not measure ${label}`);
  return box;
}

async function dragTask(
  page: Page,
  sourceTitle: string,
  targetTitle: string,
  targetPosition: 'top' | 'bottom',
): Promise<void> {
  const source = page.getByRole('button', { name: `Reorder ${sourceTitle}` });
  const target = page.getByRole('article', { name: targetTitle, exact: true });
  const sourceBox = requireBox(await source.boundingBox(), `${sourceTitle} drag handle`);
  const targetBox = requireBox(await target.boundingBox(), `${targetTitle} task`);
  const start: Point = { x: sourceBox.x + sourceBox.width / 2, y: sourceBox.y + sourceBox.height / 2 };
  const targetY =
    targetPosition === 'top' ? targetBox.y + targetBox.height * 0.25 : targetBox.y + targetBox.height * 0.75;

  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x + 8, start.y, { steps: 2 });
  await page.mouse.move(targetBox.x + targetBox.width / 2, targetY, { steps: 12 });
  await page.mouse.up();
}

async function expectOrder(page: Page, titles: string[]): Promise<void> {
  const articles = page.getByRole('article');
  await expect(articles).toHaveCount(titles.length);
  await Promise.all(titles.map((title, index) => expect(articles.nth(index)).toHaveAccessibleName(title)));
}

test.beforeEach(async ({ page }) => openApp(page));

test('moves the last task to the first position and persists manual order', async ({ page }) => {
  await dragTask(page, 'Try search and filters', 'Plan your next task', 'top');
  await expectOrder(page, ['Try search and filters', 'Plan your next task']);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expectOrder(page, ['Try search and filters', 'Plan your next task']);
});

test('moves the first task to the last position across a three-task list', async ({ page }) => {
  await createTask(page, { title: 'Review final ordering' });
  await expectOrder(page, ['Plan your next task', 'Try search and filters', 'Review final ordering']);

  await dragTask(page, 'Plan your next task', 'Review final ordering', 'bottom');
  await expectOrder(page, ['Try search and filters', 'Review final ordering', 'Plan your next task']);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expectOrder(page, ['Try search and filters', 'Review final ordering', 'Plan your next task']);
});

test('reorders tasks with keyboard arrows and persists manual order', async ({ page }) => {
  const handle = page.getByRole('button', { name: 'Reorder Plan your next task' });
  await handle.focus();
  await handle.press('ArrowDown');
  await expectOrder(page, ['Try search and filters', 'Plan your next task']);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expectOrder(page, ['Try search and filters', 'Plan your next task']);
});

test('does not rewrite manual order while another sort mode is selected', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Sort' }).selectOption('priority');
  await dragTask(page, 'Try search and filters', 'Plan your next task', 'top');
  await page.getByRole('combobox', { name: 'Sort' }).selectOption('manual');

  await expectOrder(page, ['Plan your next task', 'Try search and filters']);
});

import { expect, type Page, test } from '@playwright/test';

import { createTask, openApp, taskCard } from './helpers.js';

test.beforeEach(async ({ page }) => openApp(page));

interface DeletionFrame {
  motion: string;
  opacity: number;
  state: string;
  transform: string;
}

async function readDeletionFrame(id: string): Promise<DeletionFrame> {
  let item: HTMLElement | undefined;
  for (const element of document.querySelectorAll<HTMLElement>('[data-todo-motion-id]')) {
    if (element.dataset.todoMotionId === id) item = element;
  }
  if (!item) throw new Error(`Could not find deletion wrapper for ${id}`);

  await new Promise<void>((resolveStart, rejectStart) => {
    const timeout = globalThis.setTimeout(() => {
      observer.disconnect();
      rejectStart(new Error(`Deletion animation did not start for ${id}`));
    }, 1000);
    const observer = new MutationObserver(() => {
      if (item.dataset.deleteState !== 'exiting') return;
      observer.disconnect();
      globalThis.clearTimeout(timeout);
      resolveStart();
    });
    observer.observe(item, { attributes: true, attributeFilter: ['data-delete-state', 'data-delete-motion'] });
    if (item.dataset.deleteState === 'exiting') {
      observer.disconnect();
      globalThis.clearTimeout(timeout);
      resolveStart();
    }
  });

  const sampleFrame = (remainingFrames: number): Promise<DeletionFrame> =>
    new Promise((resolveFrame) => {
      requestAnimationFrame(() => {
        const style = getComputedStyle(item);
        const frame = {
          motion: item.dataset.deleteMotion ?? '',
          opacity: Number(style.opacity),
          state: item.dataset.deleteState ?? '',
          transform: style.transform,
        };
        const moved = frame.transform !== 'none' && frame.transform !== 'matrix(1, 0, 0, 1, 0, 0)';
        if (frame.opacity < 0.999 || moved || remainingFrames <= 1) {
          resolveFrame(frame);
          return;
        }
        resolveFrame(sampleFrame(remainingFrames - 1));
      });
    });

  return sampleFrame(12);
}

function observeDeletion(page: Page, todoId: string): Promise<DeletionFrame> {
  return page.evaluate(readDeletionFrame, todoId);
}

test('renders the stored task list and completion summary', async ({ page }) => {
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
  await expect(taskCard(page, 'Try search and filters')).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Task completion' })).toHaveAttribute('aria-valuenow', '50');
});

test('creates a task with due date, priority, notes, and tags and persists it after reload', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  const card = await createTask(page, {
    title: 'Publish stable release',
    notes: 'Verify the production checklist',
    priority: 'high',
    dueDate: '08/10/2026',
    tag: 'release',
  });

  await expect(card).toContainText('Verify the production checklist');
  await expect(card).toContainText('high');
  await expect(card).toContainText('Aug 10');
  await expect(card).toContainText('#release');
  await expect(page.getByText('Task added.')).toBeVisible();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(taskCard(page, 'Publish stable release')).toContainText('Aug 10');
  expect(errors).toEqual([]);
});

test('keeps invalid submissions open and exposes title validation', async ({ page }) => {
  await page.getByRole('button', { name: 'New task' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a task' });
  await dialog.getByRole('textbox', { name: 'Task', exact: true }).fill('x');
  await dialog.getByRole('button', { name: 'Add task' }).click();

  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Use at least 2 characters')).toBeVisible();
  await expect(taskCard(page, 'x')).toHaveCount(0);
});

test('opens and closes the task dialog from the keyboard and focuses search', async ({ page }) => {
  await page.keyboard.press('n');
  const dialog = page.getByRole('dialog', { name: 'Add a task' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();

  await page.keyboard.press('Control+k');
  await expect(page.getByRole('textbox', { name: 'Search' })).toBeFocused();
});

test('updates completion, progress, filters, and persisted state', async ({ page }) => {
  await page.getByRole('checkbox', { name: 'Complete Plan your next task' }).click();
  await expect(page.getByRole('checkbox', { name: 'Complete Plan your next task' })).toBeChecked();
  await expect(page.getByRole('progressbar', { name: 'Task completion' })).toHaveAttribute('aria-valuenow', '100');

  await page.getByText('Active', { exact: true }).click();
  await expect(page.getByRole('heading', { name: 'No tasks here' })).toBeVisible();

  await page.getByText('Done', { exact: true }).click();
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
  await expect(taskCard(page, 'Try search and filters')).toBeVisible();

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('checkbox', { name: 'Complete Plan your next task' })).toBeChecked();
});

async function observeDocumentOverflow(page: Page, todoId: string) {
  return page.evaluate(
    ({ id }) =>
      new Promise<{ horizontalIncrease: number; verticalIncrease: number }>((resolve) => {
        const root = document.documentElement;
        const baselineX = Math.max(0, root.scrollWidth - root.clientWidth);
        const baselineY = Math.max(0, root.scrollHeight - root.clientHeight);
        let maximumX = baselineX;
        let maximumY = baselineY;
        const startedAt = performance.now();

        const sample = () => {
          maximumX = Math.max(maximumX, root.scrollWidth - root.clientWidth);
          maximumY = Math.max(maximumY, root.scrollHeight - root.clientHeight);
          const item = document.querySelector(`[data-todo-motion-id="${id}"]`);
          if (!item || performance.now() - startedAt > 1000) {
            resolve({
              horizontalIncrease: maximumX - baselineX,
              verticalIncrease: maximumY - baselineY,
            });
            return;
          }
          requestAnimationFrame(sample);
        };

        requestAnimationFrame(sample);
      }),
    { id: todoId },
  );
}

test('animates a deleted task, closes the gap, and keeps it deleted after reload', async ({ page }) => {
  const remainingCard = taskCard(page, 'Try search and filters');
  const remainingStart = await remainingCard.boundingBox();
  if (!remainingStart) throw new Error('Could not measure the remaining task before deletion');

  const deletionFrame = observeDeletion(page, 'welcome');
  const overflowMeasurement = observeDocumentOverflow(page, 'welcome');
  await page.getByRole('button', { name: 'Delete Plan your next task' }).click();
  const [exitFrame, overflow] = await Promise.all([deletionFrame, overflowMeasurement]);
  const moved = exitFrame.transform !== 'none' && exitFrame.transform !== 'matrix(1, 0, 0, 1, 0, 0)';

  expect(exitFrame.state).toBe('exiting');
  expect(exitFrame.motion).toBe('dismiss');
  expect(exitFrame.opacity < 0.999 || moved).toBe(true);
  expect(overflow).toEqual({ horizontalIncrease: 0, verticalIncrease: 0 });
  await expect(taskCard(page, 'Plan your next task')).toHaveCount(0);
  await expect
    .poll(async () => {
      const box = await remainingCard.boundingBox();
      return box?.y ?? Number.POSITIVE_INFINITY;
    })
    .toBeLessThan(remainingStart.y);

  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(taskCard(page, 'Plan your next task')).toHaveCount(0);
  await expect(remainingCard).toBeVisible();
});

test('uses a fade-only deletion when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload({ waitUntil: 'domcontentloaded' });

  const deletionFrame = observeDeletion(page, 'quality');
  await page.getByRole('button', { name: 'Delete Try search and filters' }).click();
  const exitFrame = await deletionFrame;

  expect(exitFrame.state).toBe('exiting');
  expect(exitFrame.motion).toBe('fade');
  expect(exitFrame.opacity).toBeLessThan(0.999);
  expect(['', 'none', 'matrix(1, 0, 0, 1, 0, 0)']).toContain(exitFrame.transform);
  await expect(taskCard(page, 'Try search and filters')).toHaveCount(0);
});

test('supports fuzzy search and all task filters', async ({ page }) => {
  const search = page.getByRole('textbox', { name: 'Search' });
  await search.fill('filtrs');
  await expect(taskCard(page, 'Try search and filters')).toBeVisible();
  await expect(taskCard(page, 'Plan your next task')).toHaveCount(0);

  await search.clear();
  await page.getByText('Active', { exact: true }).click();
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
  await expect(taskCard(page, 'Try search and filters')).toHaveCount(0);

  await page.getByText('Done', { exact: true }).click();
  await expect(taskCard(page, 'Try search and filters')).toBeVisible();
  await expect(taskCard(page, 'Plan your next task')).toHaveCount(0);
});

test('sorts newly created tasks by priority', async ({ page }) => {
  await createTask(page, { title: 'Later low-priority task', priority: 'low' });
  await createTask(page, { title: 'Urgent final task', priority: 'high' });

  const articles = page.getByRole('article');
  await expect(articles.last()).toHaveAccessibleName('Urgent final task');
  await page.getByRole('combobox', { name: 'Sort' }).selectOption('priority');

  await expect(articles.nth(0)).toHaveAccessibleName('Plan your next task');
  await expect(articles.nth(1)).toHaveAccessibleName('Urgent final task');
  await expect(articles.last()).toHaveAccessibleName('Later low-priority task');
});

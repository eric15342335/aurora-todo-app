import { expect, test } from '@playwright/test';

import { createTask, openApp, taskCard } from './helpers.js';

test.beforeEach(async ({ page }) => openApp(page));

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

test('deletes a task and keeps it deleted after reload', async ({ page }) => {
  await page.getByRole('button', { name: 'Delete Try search and filters' }).click();
  await expect(taskCard(page, 'Try search and filters')).toHaveCount(0);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(taskCard(page, 'Try search and filters')).toHaveCount(0);
  await expect(taskCard(page, 'Plan your next task')).toBeVisible();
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

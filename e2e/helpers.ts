import { expect, type Locator, type Page } from '@playwright/test';

interface TaskInput {
  title: string;
  notes?: string;
  priority?: 'low' | 'medium' | 'high';
  dueDate?: string;
  tag?: string;
}

function normalizeDateInput(value: string): string {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[1]}-${match[2]}` : value;
}

export async function openApp(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Aurora', exact: true })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Plan your next task' })).toBeVisible();
}

export function taskCard(page: Page, title: string): Locator {
  return page.getByRole('article', { name: title, exact: true });
}

export async function createTask(page: Page, input: TaskInput): Promise<Locator> {
  await page.getByRole('button', { name: 'New task' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add a task' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: 'Task', exact: true }).fill(input.title);

  if (input.notes) await dialog.getByRole('textbox', { name: 'Notes', exact: true }).fill(input.notes);
  if (input.priority) await dialog.getByRole('combobox', { name: 'Priority' }).selectOption(input.priority);
  if (input.dueDate) {
    const dueDate = dialog.getByLabel('Due date', { exact: true });
    await dueDate.fill(normalizeDateInput(input.dueDate));
    await dueDate.press('Tab');
  }
  if (input.tag) {
    const tags = dialog.getByRole('textbox', { name: 'Tags', exact: true });
    await tags.fill(input.tag);
  }

  await dialog.getByRole('button', { name: 'Add task' }).click();
  await expect(dialog).toBeHidden();
  const card = taskCard(page, input.title);
  await expect(card).toBeVisible();
  return card;
}

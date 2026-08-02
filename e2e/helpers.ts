import { expect, type Locator, type Page } from '@playwright/test';

const monthNames = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

async function selectDueDate(page: Page, dialog: Locator, date: string): Promise<void> {
  const [month, day, year] = date.split('/').map(Number);
  const monthName = monthNames[month - 1];
  if (!monthName || !day || !year) throw new Error(`Unsupported due date: ${date}`);

  const trigger = dialog.getByRole('button', { name: 'Due date', exact: true });
  await trigger.click();
  await page.getByRole('button', { name: `${day} ${monthName} ${year}`, exact: true }).click();
}

interface TaskInput {
  title: string;
  notes?: string;
  priority?: 'low' | 'medium' | 'high';
  dueDate?: string;
  tag?: string;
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
  if (input.dueDate) await selectDueDate(page, dialog, input.dueDate);
  if (input.tag) {
    const tags = dialog.getByRole('combobox', { name: 'Tags', exact: true });
    await tags.fill(input.tag);
    await tags.press('Enter');
  }

  await dialog.getByRole('button', { name: 'Add task' }).click();
  await expect(dialog).toBeHidden();
  const card = taskCard(page, input.title);
  await expect(card).toBeVisible();
  return card;
}

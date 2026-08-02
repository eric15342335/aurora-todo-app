import { MantineProvider } from '@mantine/core';
import { Notifications, notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from './app';
import { seedTodos, type Todo } from './todos';
import { useUiStore } from './ui-store';

const repository = vi.hoisted(() => ({ read: vi.fn(), write: vi.fn() }));

vi.mock('./storage', () => ({ todoRepository: repository }));

let persistedTodos: Todo[];

function renderApp() {
  const queryClient = new QueryClient({
    defaultOptions: {
      mutations: { retry: false },
      queries: { retry: false, staleTime: Infinity },
    },
  });

  return render(
    <MantineProvider defaultColorScheme="light">
      <QueryClientProvider client={queryClient}>
        <Notifications />
        <App />
      </QueryClientProvider>
    </MantineProvider>,
  );
}

async function openTaskDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'New task' }));
  return screen.findByRole('dialog', { name: 'Add a task' });
}

describe('App', () => {
  beforeEach(() => {
    persistedTodos = structuredClone(seedTodos);
    repository.read.mockReset().mockImplementation(() => Promise.resolve(structuredClone(persistedTodos)));
    repository.write.mockReset().mockImplementation((todos: Todo[]) => {
      persistedTodos = structuredClone(todos);
      return Promise.resolve(structuredClone(todos));
    });
    notifications.clean();
    useUiStore.setState({ query: '', filter: 'all', sort: 'manual' });
  });

  it('loads persisted tasks and reports aggregate completion', async () => {
    renderApp();
    expect(await screen.findByRole('article', { name: 'Plan your next task' })).toBeVisible();
    expect(screen.getByRole('article', { name: 'Try search and filters' })).toBeVisible();
    expect(screen.getByRole('progressbar', { name: 'Task completion' })).toHaveAttribute('aria-valuenow', '50');
  });

  it('shows validation feedback and keeps the dialog open for a short title', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole('article', { name: 'Plan your next task' });
    const dialog = await openTaskDialog(user);

    await user.type(within(dialog).getByRole('textbox', { name: 'Task' }), 'x');
    await user.click(within(dialog).getByRole('button', { name: 'Add task' }));

    expect(await within(dialog).findByText('Use at least 2 characters')).toBeVisible();
    expect(dialog).toBeVisible();
    expect(repository.write).not.toHaveBeenCalled();
  });

  it('creates a task, closes the dialog, and renders the persisted result', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole('article', { name: 'Plan your next task' });
    const dialog = await openTaskDialog(user);

    await user.type(within(dialog).getByRole('textbox', { name: 'Task' }), 'Review release notes');
    await user.type(within(dialog).getByRole('textbox', { name: 'Notes' }), 'Before publishing');
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Priority' }), 'high');
    await user.click(within(dialog).getByRole('button', { name: 'Add task' }));

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a task' })).not.toBeInTheDocument());
    expect(await screen.findByRole('article', { name: 'Review release notes' })).toHaveTextContent('Before publishing');
    await waitFor(() => expect(repository.write).toHaveBeenCalledTimes(1));
    expect(persistedTodos.at(-1)).toMatchObject({
      title: 'Review release notes',
      notes: 'Before publishing',
      priority: 'high',
      completed: false,
      order: 2,
    });
  });

  it('supports new-task and search keyboard shortcuts', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole('article', { name: 'Plan your next task' });

    await user.keyboard('n');
    expect(await screen.findByRole('dialog', { name: 'Add a task' })).toBeVisible();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Add a task' })).not.toBeInTheDocument());

    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByRole('textbox', { name: 'Search' })).toHaveFocus();
  });

  it('searches, filters, and sorts the visible task list', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole('article', { name: 'Plan your next task' });

    await user.type(screen.getByRole('textbox', { name: 'Search' }), 'filtrs');
    expect(await screen.findByRole('article', { name: 'Try search and filters' })).toBeVisible();
    await waitFor(() => expect(screen.queryByRole('article', { name: 'Plan your next task' })).not.toBeInTheDocument());

    await user.clear(screen.getByRole('textbox', { name: 'Search' }));
    await user.click(screen.getByRole('radio', { name: 'Active' }));
    expect(await screen.findByRole('article', { name: 'Plan your next task' })).toBeVisible();
    expect(screen.queryByRole('article', { name: 'Try search and filters' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Done' }));
    expect(await screen.findByRole('article', { name: 'Try search and filters' })).toBeVisible();
    expect(screen.queryByRole('article', { name: 'Plan your next task' })).not.toBeInTheDocument();
  });

  it('toggles completion and updates progress optimistically', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole('article', { name: 'Plan your next task' });

    await user.click(screen.getByRole('checkbox', { name: 'Complete Plan your next task' }));
    await waitFor(() =>
      expect(screen.getByRole('progressbar', { name: 'Task completion' })).toHaveAttribute('aria-valuenow', '100'),
    );
    expect(persistedTodos.find(({ id }) => id === 'welcome')?.completed).toBe(true);
  });

  it('deletes a task and persists the remaining list', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByRole('article', { name: 'Try search and filters' });

    await user.click(screen.getByRole('button', { name: 'Delete Try search and filters' }));
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'Try search and filters' })).not.toBeInTheDocument(),
    );
    expect(persistedTodos.map(({ id }) => id)).toEqual(['welcome']);
  });

  it('restores the previous list and reports a storage failure', async () => {
    const user = userEvent.setup();
    repository.write.mockRejectedValueOnce(new Error('IndexedDB unavailable'));
    renderApp();
    await screen.findByRole('article', { name: 'Plan your next task' });

    await user.click(screen.getByRole('checkbox', { name: 'Complete Plan your next task' }));

    expect(await screen.findByText('Could not save')).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Complete Plan your next task' })).not.toBeChecked(),
    );
    expect(screen.getByRole('progressbar', { name: 'Task completion' })).toHaveAttribute('aria-valuenow', '50');
  });

  it('has no detectable WCAG A or AA violations', async () => {
    renderApp();
    await screen.findByRole('article', { name: 'Plan your next task' });

    const result = await act(() =>
      axe.run(document.body, {
        rules: { 'color-contrast': { enabled: false } },
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
      }),
    );

    expect(result.violations).toEqual([]);
  });
});

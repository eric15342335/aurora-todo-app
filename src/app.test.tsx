import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from './app';
import { todoRepository } from './storage';
import type { Todo } from './todos';
import { useUiStore } from './ui-store';

vi.mock('./storage', async () => {
  const actual = await vi.importActual('./todos');
  const { seedTodos } = actual as { seedTodos: Todo[] };
  return {
    todoRepository: {
      read: vi.fn(() => Promise.resolve(structuredClone(seedTodos))),
      write: vi.fn((todos: Todo[]) => Promise.resolve(todos)),
    },
  };
});

function renderApp() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MantineProvider>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </MantineProvider>,
  );
}

describe('App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useUiStore.setState({ query: '', filter: 'all', sort: 'manual' });
  });

  it('loads, searches, and filters tasks', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(await screen.findByText('Ship something delightfully over-engineered')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search'), 'quality');
    expect(screen.getByText('Make every quality gate green')).toBeInTheDocument();
    expect(screen.queryByText('Ship something delightfully over-engineered')).not.toBeInTheDocument();
  });

  it('supports search hotkeys and task mutations', async () => {
    const user = userEvent.setup();
    renderApp();
    await screen.findByText('Ship something delightfully over-engineered');

    await user.keyboard('{Control>}k{/Control}');
    expect(screen.getByLabelText('Search')).toHaveFocus();

    await user.click(screen.getByLabelText('Complete Ship something delightfully over-engineered'));
    const writeMock = vi.mocked(todoRepository.write);
    await waitFor(() => expect(writeMock).toHaveBeenCalled());
    expect(writeMock.mock.calls.at(-1)?.[0][0]?.completed).toBe(true);

    await user.click(screen.getByLabelText('Delete Make every quality gate green'));
    await waitFor(() => expect(writeMock.mock.calls.at(-1)?.[0]).toHaveLength(1));
  });

  it('has no detectable critical accessibility violations', async () => {
    const { container } = renderApp();
    await screen.findByText('Ship something delightfully over-engineered');

    const result = await axe.run(container, {
      rules: { 'color-contrast': { enabled: false } },
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] },
    });

    expect(result.violations).toEqual([]);
  });

  it('creates a schema-valid task through the modal', async () => {
    const user = userEvent.setup();
    renderApp();

    await user.click(await screen.findByRole('button', { name: 'New task' }));
    await user.type(await screen.findByLabelText('Task'), 'Review release notes');
    await user.type(screen.getByLabelText('Notes'), 'Before stand-up');
    await user.click(screen.getByRole('button', { name: 'Add task' }));

    const writeMock = vi.mocked(todoRepository.write);
    await waitFor(() => expect(writeMock).toHaveBeenCalledOnce());
    expect(writeMock.mock.calls[0]?.[0]).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ title: 'Review release notes', notes: 'Before stand-up', completed: false }),
      ]),
    );
  });
});

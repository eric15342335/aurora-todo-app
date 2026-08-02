import localforage from 'localforage';
import { afterEach, describe, expect, it } from 'vitest';

import { todoRepository } from './storage';
import { getProgress, patchTodo, reorderTodos, seedTodos, selectTodos, type Todo, todoDraftSchema } from './todos';

const store = localforage.createInstance({ name: 'aurora-todo', storeName: 'tasks' });

const makeTodo = (overrides: Partial<Todo>): Todo => ({
  id: 'id',
  title: 'A task',
  notes: '',
  priority: 'medium',
  dueAt: null,
  tags: [],
  completed: false,
  createdAt: '2026-08-02T00:00:00.000Z',
  order: 0,
  ...overrides,
});

afterEach(async () => store.clear());

describe('todo domain', () => {
  it('normalizes form input and applies search, filtering, and sorting', () => {
    expect(
      todoDraftSchema.parse({
        title: '  Plan release  ',
        notes: '  Confirm scope ',
        priority: 'high',
        dueAt: null,
        tags: ' Work, Focus, work, one, two, three ',
      }),
    ).toEqual({
      title: 'Plan release',
      notes: 'Confirm scope',
      priority: 'high',
      dueAt: null,
      tags: ['work', 'focus', 'work', 'one', 'two'],
    });

    const todos = [
      makeTodo({ id: 'low', title: 'Write docs', priority: 'low', order: 2, tags: ['writing'] }),
      makeTodo({ id: 'high', title: 'Fix release bug', priority: 'high', order: 0, dueAt: '2026-08-03' }),
      makeTodo({ id: 'done', title: 'Book room', completed: true, order: 1, dueAt: '2026-08-02' }),
    ];

    expect(selectTodos(todos, 'writng', 'active', 'manual').map(({ id }) => id)).toEqual(['low']);
    expect(selectTodos(todos, '', 'done', 'manual').map(({ id }) => id)).toEqual(['done']);
    expect(selectTodos(todos, '', 'all', 'priority').map(({ id }) => id)).toEqual(['high', 'done', 'low']);
    expect(selectTodos(todos, '', 'all', 'due').map(({ id }) => id)).toEqual(['done', 'high', 'low']);
  });

  it('updates and reorders tasks without mutating the original list', () => {
    const patched = patchTodo(seedTodos, 'welcome', { completed: true });
    expect(patched).not.toBe(seedTodos);
    expect(patched[0]?.completed).toBe(true);
    expect(seedTodos[0]?.completed).toBe(false);
    expect(patchTodo(seedTodos, 'missing', { completed: true })).toBe(seedTodos);

    const reordered = reorderTodos(seedTodos, 'quality', 'welcome');
    expect(reordered.map(({ id, order }) => [id, order])).toEqual([
      ['quality', 0],
      ['welcome', 1],
    ]);
    expect(reorderTodos(seedTodos, 'missing', 'welcome')).toBe(seedTodos);
    expect(reorderTodos(seedTodos, 'welcome', 'missing')).toBe(seedTodos);
    expect(reorderTodos(seedTodos, 'welcome', 'welcome')).toBe(seedTodos);
    expect(getProgress(seedTodos)).toBe(50);
    expect(getProgress([])).toBe(0);
  });

  it('validates persisted tasks and recovers missing or malformed state', async () => {
    expect(await todoRepository.read()).toEqual(seedTodos);

    const next = patchTodo(seedTodos, 'welcome', { completed: true });
    await expect(todoRepository.write(next)).resolves.toEqual(next);
    await expect(todoRepository.read()).resolves.toEqual(next);
    await expect(todoRepository.write([{ title: 'invalid' }] as never)).rejects.toThrow();

    await store.setItem('todos', [{ title: 'invalid' }]);
    await expect(todoRepository.read()).resolves.toEqual(seedTodos);
  });
});

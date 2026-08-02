import { describe, expect, it } from 'vitest';

import {
  getProgress,
  patchTodo,
  reorderTodos,
  seedTodos,
  selectTodos,
  type Todo,
  todoDraftSchema,
  todosSchema,
} from './todos';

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

describe('todo schemas', () => {
  it('normalizes and limits tags', () => {
    const parsed = todoDraftSchema.parse({
      title: '  Plan launch  ',
      notes: '  context ',
      priority: 'high',
      dueAt: null,
      tags: ' Work, Focus, work, one, two, three ',
    });

    expect(parsed).toEqual({
      title: 'Plan launch',
      notes: 'context',
      priority: 'high',
      dueAt: null,
      tags: ['work', 'focus', 'work', 'one', 'two'],
    });
  });

  it('rejects malformed persisted data', () => {
    expect(todosSchema.safeParse([{ title: 'missing fields' }]).success).toBe(false);
  });
});

describe('todo selectors', () => {
  const todos = [
    makeTodo({ id: 'low', title: 'Write docs', priority: 'low', order: 2, tags: ['writing'] }),
    makeTodo({ id: 'high', title: 'Fix launch bug', priority: 'high', order: 0, dueAt: '2026-08-03' }),
    makeTodo({ id: 'done', title: 'Book room', completed: true, order: 1, dueAt: '2026-08-02' }),
  ];

  it('filters by completion state', () => {
    expect(selectTodos(todos, '', 'active', 'manual').map(({ id }) => id)).toEqual(['high', 'low']);
    expect(selectTodos(todos, '', 'done', 'manual').map(({ id }) => id)).toEqual(['done']);
  });

  it('fuzzy searches title and tags', () => {
    expect(selectTodos(todos, 'writng', 'all', 'manual').map(({ id }) => id)).toEqual(['low']);
    expect(selectTodos(todos, 'launch', 'all', 'manual').map(({ id }) => id)).toEqual(['high']);
  });

  it('sorts by priority and due date', () => {
    expect(selectTodos(todos, '', 'all', 'priority').map(({ id }) => id)).toEqual(['high', 'done', 'low']);
    expect(selectTodos(todos, '', 'all', 'due').map(({ id }) => id)).toEqual(['done', 'high', 'low']);
    expect(
      selectTodos(
        [makeTodo({ id: 'a', dueAt: null }), makeTodo({ id: 'b', dueAt: null, order: 1 })],
        '',
        'all',
        'due',
      ).map(({ id }) => id),
    ).toEqual(['a', 'b']);
  });
});

describe('todo transformations', () => {
  it('patches immutably', () => {
    const patched = patchTodo(seedTodos, 'welcome', { completed: true });
    expect(patched).not.toBe(seedTodos);
    expect(patched[0]?.completed).toBe(true);
    expect(seedTodos[0]?.completed).toBe(false);
    expect(patchTodo(seedTodos, 'missing', { completed: true })).toEqual(seedTodos);
  });

  it('reorders and normalizes positions', () => {
    const reordered = reorderTodos(seedTodos, 'quality', 'welcome');
    expect(reordered.map(({ id }) => id)).toEqual(['quality', 'welcome']);
    expect(reordered.map(({ order }) => order)).toEqual([0, 1]);
  });

  it('returns the original list for invalid or unchanged moves', () => {
    expect(reorderTodos(seedTodos, 'missing', 'welcome')).toBe(seedTodos);
    expect(reorderTodos(seedTodos, 'welcome', 'missing')).toBe(seedTodos);
    expect(reorderTodos(seedTodos, 'welcome', 'welcome')).toBe(seedTodos);
  });

  it('calculates completion progress', () => {
    expect(getProgress(seedTodos)).toBe(50);
    expect(getProgress([])).toBe(0);
    const completedTodos = structuredClone(seedTodos);
    for (const todo of completedTodos) todo.completed = true;
    expect(getProgress(completedTodos)).toBe(100);
  });
});

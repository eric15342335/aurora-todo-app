import { describe, expect, it } from 'vitest';

import { todoDraftSchema } from './todo-draft';
import { createTodo, getProgress, parseTodos, patchTodo, reorderTodos, selectTodos, type Todo } from './todos';

const makeTodo = (overrides: Partial<Todo> = {}): Todo => ({
  id: 'task',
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

const todos = [
  makeTodo({ id: 'write', title: 'Write release notes', notes: 'Document the API', priority: 'low', order: 2 }),
  makeTodo({
    id: 'fix',
    title: 'Fix release blocker',
    priority: 'high',
    dueAt: '2026-08-04',
    tags: ['critical-path'],
    order: 0,
  }),
  makeTodo({
    id: 'book',
    title: 'Book launch room',
    priority: 'medium',
    dueAt: '2026-08-03',
    completed: true,
    order: 1,
  }),
];

describe('todoDraftSchema', () => {
  it('normalizes text, an ISO due date, and at most five lowercase tags', () => {
    expect(
      todoDraftSchema.parse({
        title: '  Plan release  ',
        notes: '  Confirm scope ',
        priority: 'high',
        dueAt: '2026-08-10',
        tags: ' Work, Focus, work, one, two, three ',
      }),
    ).toEqual({
      title: 'Plan release',
      notes: 'Confirm scope',
      priority: 'high',
      dueAt: '2026-08-10',
      tags: ['work', 'focus', 'work', 'one', 'two'],
    });
  });

  it.each([
    [{ title: 'x', notes: '', priority: 'medium', dueAt: null, tags: '' }, 'title'],
    [{ title: 'Valid task', notes: 'x'.repeat(501), priority: 'medium', dueAt: null, tags: '' }, 'notes'],
    [{ title: 'Valid task', notes: '', priority: 'urgent', dueAt: null, tags: '' }, 'priority'],
    [{ title: 'Valid task', notes: '', priority: 'medium', dueAt: 'August 10', tags: '' }, 'dueAt'],
  ])('rejects invalid form input for %s', (draft, path) => {
    const result = todoDraftSchema.safeParse(draft);
    expect(result.success).toBe(false);
    const issues = result.success ? [] : result.error.issues;
    expect(issues[0]?.path).toContain(path);
  });
});

describe('createTodo', () => {
  it('creates a pending task without changing serialized date values', () => {
    const draft = todoDraftSchema.parse({
      title: 'Ship release',
      notes: 'After verification',
      priority: 'high',
      dueAt: '2026-08-10',
      tags: 'release,web',
    });

    expect(createTodo(draft, 'generated', '2026-08-02T01:00:00.000Z', 4)).toEqual({
      id: 'generated',
      title: 'Ship release',
      notes: 'After verification',
      priority: 'high',
      dueAt: '2026-08-10',
      tags: ['release', 'web'],
      completed: false,
      createdAt: '2026-08-02T01:00:00.000Z',
      order: 4,
    });
  });
});

describe('parseTodos', () => {
  it('accepts valid task lists and rejects non-lists', () => {
    expect(parseTodos(todos)).toBe(todos);
    expect(parseTodos(null)).toBeNull();
  });

  it.each([
    ['record', null],
    ['id', { ...todos[0], id: 42 }],
    ['title', { ...todos[0], title: 42 }],
    ['notes', { ...todos[0], notes: 42 }],
    ['priority type', { ...todos[0], priority: 42 }],
    ['priority value', { ...todos[0], priority: 'urgent' }],
    ['due date', { ...todos[0], dueAt: 42 }],
    ['tags collection', { ...todos[0], tags: 'release' }],
    ['tag value', { ...todos[0], tags: [42] }],
    ['completed', { ...todos[0], completed: 'yes' }],
    ['created date', { ...todos[0], createdAt: 42 }],
    ['order type', { ...todos[0], order: 'first' }],
    ['finite order', { ...todos[0], order: Number.NaN }],
  ])('rejects a malformed %s field', (_field, todo) => {
    expect(parseTodos([todo])).toBeNull();
  });
});

describe('selectTodos', () => {
  it('preserves manual order without mutating the source list', () => {
    const selected = selectTodos(todos, '', 'all', 'manual');
    expect(selected.map(({ id }) => id)).toEqual(['fix', 'book', 'write']);
    expect(selected).not.toBe(todos);
    expect(todos.map(({ id }) => id)).toEqual(['write', 'fix', 'book']);
  });

  it.each([
    ['writng', ['write']],
    ['document api', ['write']],
    ['critcal path', ['fix']],
    ['bok', ['book']],
    ['releases', ['fix', 'write']],
    ['!!!', ['fix', 'book', 'write']],
    ['xxxxxxxx', []],
    ['releaze', ['fix', 'write']],
  ])('fuzzy-searches titles, notes, and tags for %s', (query, expected) => {
    expect(selectTodos(todos, query, 'all', 'manual').map(({ id }) => id)).toEqual(expected);
  });

  it('does not match non-empty queries against empty task content', () => {
    expect(selectTodos([makeTodo({ title: '', notes: '', tags: [] })], 'task', 'all', 'manual')).toEqual([]);
  });

  it('filters active and completed tasks', () => {
    expect(selectTodos(todos, '', 'active', 'manual').map(({ id }) => id)).toEqual(['fix', 'write']);
    expect(selectTodos(todos, '', 'done', 'manual').map(({ id }) => id)).toEqual(['book']);
  });

  it('sorts by priority with high priority first', () => {
    expect(selectTodos(todos, '', 'all', 'priority').map(({ id }) => id)).toEqual(['fix', 'book', 'write']);
  });

  it('sorts dated tasks chronologically and leaves undated tasks last', () => {
    expect(selectTodos(todos, '', 'all', 'due').map(({ id }) => id)).toEqual(['book', 'fix', 'write']);
  });
});

describe('patchTodo', () => {
  it('updates only the requested task without mutating the source', () => {
    const patched = patchTodo(todos, 'fix', { completed: true, title: 'Fixed blocker' });
    expect(patched).not.toBe(todos);
    expect(patched.find(({ id }) => id === 'fix')).toMatchObject({ completed: true, title: 'Fixed blocker' });
    expect(todos.find(({ id }) => id === 'fix')).toMatchObject({ completed: false, title: 'Fix release blocker' });
    expect(patched.find(({ id }) => id === 'write')).toBe(todos.find(({ id }) => id === 'write'));
  });

  it('returns the same list when the task does not exist', () => {
    expect(patchTodo(todos, 'missing', { completed: true })).toBe(todos);
  });
});

describe('reorderTodos', () => {
  const manualTodos = [
    makeTodo({ id: 'first', title: 'First', order: 0 }),
    makeTodo({ id: 'second', title: 'Second', order: 1 }),
    makeTodo({ id: 'third', title: 'Third', order: 2 }),
    makeTodo({ id: 'fourth', title: 'Fourth', order: 3 }),
  ];

  it.each([
    ['first', 'fourth', ['second', 'third', 'fourth', 'first']],
    ['fourth', 'first', ['fourth', 'first', 'second', 'third']],
    ['second', 'third', ['first', 'third', 'second', 'fourth']],
    ['third', 'second', ['first', 'third', 'second', 'fourth']],
  ])('moves %s over %s, preserves task data, and normalizes every order value', (activeId, overId, expected) => {
    const reordered = reorderTodos(manualTodos, activeId, overId);
    expect(reordered.map(({ id }) => id)).toEqual(expected);
    expect(reordered.map(({ order }) => order)).toEqual([0, 1, 2, 3]);
    expect(reordered.map(({ title }) => title).toSorted((left, right) => left.localeCompare(right))).toEqual([
      'First',
      'Fourth',
      'Second',
      'Third',
    ]);
    expect(selectTodos(reordered, '', 'all', 'manual').map(({ id }) => id)).toEqual(expected);
    expect(manualTodos.map(({ id }) => id)).toEqual(['first', 'second', 'third', 'fourth']);
    expect(manualTodos.map(({ order }) => order)).toEqual([0, 1, 2, 3]);
  });

  it.each([
    ['missing', 'first'],
    ['first', 'missing'],
    ['first', 'first'],
  ])('returns the same list for an invalid move from %s to %s', (activeId, overId) => {
    expect(reorderTodos(manualTodos, activeId, overId)).toBe(manualTodos);
  });
});

describe('getProgress', () => {
  it.each([
    [[], 0],
    [[makeTodo()], 0],
    [[makeTodo({ completed: true })], 100],
    [[makeTodo({ id: 'one', completed: true }), makeTodo({ id: 'two' }), makeTodo({ id: 'three' })], 33],
  ])('calculates completion for the supplied list', (items, expected) => {
    expect(getProgress(items)).toBe(expected);
  });
});

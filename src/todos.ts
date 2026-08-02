import Fuse from 'fuse.js';
import { z } from 'zod';

export const priorities = ['low', 'medium', 'high'] as const;
export const filters = ['all', 'active', 'done'] as const;
export const sorts = ['manual', 'due', 'priority'] as const;

export const todoDraftSchema = z.object({
  title: z.string().trim().min(2, 'Use at least 2 characters').max(120),
  notes: z.string().trim().max(500),
  priority: z.enum(priorities),
  dueAt: z.iso.date().nullable(),
  tags: z.string().transform((value) =>
    value
      .split(',')
      .map((tag) => tag.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 5),
  ),
});

const todoSchema = z.object({
  id: z.string(),
  title: z.string(),
  notes: z.string(),
  priority: z.enum(priorities),
  dueAt: z.string().nullable(),
  tags: z.array(z.string()),
  completed: z.boolean(),
  createdAt: z.string(),
  order: z.number(),
});

export const todosSchema = z.array(todoSchema);
export type Todo = z.infer<typeof todoSchema>;
export type TodoDraftInput = z.input<typeof todoDraftSchema>;
export type TodoDraft = z.output<typeof todoDraftSchema>;
export type Filter = (typeof filters)[number];
export type Sort = (typeof sorts)[number];

export const seedTodos: Todo[] = [
  {
    id: 'welcome',
    title: 'Plan your next task',
    notes: 'Add a due date, priority, or tag when useful.',
    priority: 'high',
    dueAt: null,
    tags: ['getting-started'],
    completed: false,
    createdAt: '2026-08-02T00:00:00.000Z',
    order: 0,
  },
  {
    id: 'quality',
    title: 'Try search and filters',
    notes: 'Use search to narrow the list, then mark this task complete.',
    priority: 'medium',
    dueAt: null,
    tags: ['getting-started'],
    completed: true,
    createdAt: '2026-08-02T00:01:00.000Z',
    order: 1,
  },
];

const priorityRank = { high: 0, medium: 1, low: 2 } as const;

export function createTodo(draft: TodoDraft, id: string, createdAt: string, order: number): Todo {
  return {
    id,
    title: draft.title,
    notes: draft.notes,
    priority: draft.priority,
    dueAt: draft.dueAt,
    tags: draft.tags,
    completed: false,
    createdAt,
    order,
  };
}

export function selectTodos(todos: Todo[], query: string, filter: Filter, sort: Sort): Todo[] {
  const matchesFilter = (todo: Todo) => {
    if (filter === 'all') return true;
    return filter === 'done' ? todo.completed : !todo.completed;
  };
  const filtered = todos.filter((todo) => matchesFilter(todo));
  const searched = query.trim()
    ? new Fuse(filtered, { keys: ['title', 'notes', 'tags'], threshold: 0.35 }).search(query).map(({ item }) => item)
    : filtered;

  return searched.toSorted((left, right) => {
    if (sort === 'priority') return priorityRank[left.priority] - priorityRank[right.priority];
    if (sort === 'due') return (left.dueAt ?? '9999').localeCompare(right.dueAt ?? '9999');
    return left.order - right.order;
  });
}

export function patchTodo(todos: Todo[], id: string, patch: Partial<Todo>): Todo[] {
  const index = todos.findIndex((todo) => todo.id === id);
  if (index === -1) return todos;
  const todo = todos[index];
  return todos.with(index, { ...todo, ...patch });
}

export function reorderTodos(todos: Todo[], activeId: string, overId: string): Todo[] {
  const from = todos.findIndex(({ id }) => id === activeId);
  const to = todos.findIndex(({ id }) => id === overId);
  if (from === -1 || to === -1 || from === to) return todos;
  const moved = todos[from];
  return todos
    .toSpliced(from, 1)
    .toSpliced(to, 0, moved)
    .map((todo, order) => Object.assign({}, todo, { order }));
}

export function getProgress(todos: Todo[]): number {
  return todos.length > 0 ? Math.round((todos.filter(({ completed }) => completed).length / todos.length) * 100) : 0;
}

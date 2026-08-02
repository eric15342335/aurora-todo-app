export const priorities = ['low', 'medium', 'high'] as const;
export const filters = ['all', 'active', 'done'] as const;
export const sorts = ['manual', 'due', 'priority'] as const;

type Priority = (typeof priorities)[number];
export type Filter = (typeof filters)[number];
export type Sort = (typeof sorts)[number];

export interface Todo {
  id: string;
  title: string;
  notes: string;
  priority: Priority;
  dueAt: string | null;
  tags: string[];
  completed: boolean;
  createdAt: string;
  order: number;
}

export interface TodoDraft {
  title: string;
  notes: string;
  priority: Priority;
  dueAt: string | null;
  tags: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isPriority(value: unknown): value is Priority {
  return typeof value === 'string' && priorities.includes(value as Priority);
}

function isTodo(value: unknown): value is Todo {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.notes === 'string' &&
    isPriority(value.priority) &&
    (typeof value.dueAt === 'string' || value.dueAt === null) &&
    Array.isArray(value.tags) &&
    value.tags.every((tag) => typeof tag === 'string') &&
    typeof value.completed === 'boolean' &&
    typeof value.createdAt === 'string' &&
    typeof value.order === 'number' &&
    Number.isFinite(value.order)
  );
}

export function parseTodos(value: unknown): Todo[] | null {
  return Array.isArray(value) && value.every((todo) => isTodo(todo)) ? value : null;
}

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

function normalizeSearch(value: string): string {
  return value
    .normalize('NFKD')
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, ' ')
    .trim();
}

function editDistance(left: string, right: string): number {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    const current = [leftIndex];
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const substitutionCost = left[leftIndex - 1] === right[rightIndex - 1] ? 0 : 1;
      current[rightIndex] = Math.min(
        current[rightIndex - 1] + 1,
        previous[rightIndex] + 1,
        previous[rightIndex - 1] + substitutionCost,
      );
    }
    previous = current;
  }
  return previous[right.length];
}

function tokenMatches(queryToken: string, candidateToken: string): boolean {
  if (!candidateToken) return false;
  if (candidateToken.includes(queryToken) || queryToken.includes(candidateToken)) return true;
  const maximumDistance = queryToken.length >= 5 ? 2 : 1;
  return (
    Math.abs(queryToken.length - candidateToken.length) <= maximumDistance &&
    editDistance(queryToken, candidateToken) <= maximumDistance
  );
}

function matchesSearch(todo: Todo, query: string): boolean {
  const normalizedQuery = normalizeSearch(query);
  if (!normalizedQuery) return true;
  const normalizedContent = normalizeSearch(`${todo.title} ${todo.notes} ${todo.tags.join(' ')}`);
  if (normalizedContent.includes(normalizedQuery)) return true;

  const contentTokens = normalizedContent.split(' ');
  return normalizedQuery
    .split(' ')
    .every((queryToken) => contentTokens.some((candidateToken) => tokenMatches(queryToken, candidateToken)));
}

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
  const searched = query.trim() ? filtered.filter((todo) => matchesSearch(todo, query)) : filtered;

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

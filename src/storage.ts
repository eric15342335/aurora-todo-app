import localforage from 'localforage';

import { parseTodos, seedTodos, type Todo } from './todos';

const store = localforage.createInstance({ name: 'aurora-todo', storeName: 'tasks' });
const key = 'todos';

export const todoRepository = {
  async read(): Promise<Todo[]> {
    const stored = await store.getItem(key);
    const parsed = parseTodos(stored);
    if (parsed) return parsed;
    await store.setItem(key, seedTodos);
    return seedTodos;
  },
  async write(todos: Todo[]): Promise<Todo[]> {
    const validated = parseTodos(todos);
    if (!validated) throw new TypeError('Invalid task list');
    await store.setItem(key, validated);
    return validated;
  },
};

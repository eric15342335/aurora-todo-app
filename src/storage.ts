import localforage from 'localforage';

import { seedTodos, type Todo, todosSchema } from './todos';

const store = localforage.createInstance({ name: 'aurora-todo', storeName: 'tasks' });
const key = 'todos';

export const todoRepository = {
  async read(): Promise<Todo[]> {
    const stored = await store.getItem(key);
    const parsed = todosSchema.safeParse(stored);
    if (parsed.success) return parsed.data;
    await store.setItem(key, seedTodos);
    return seedTodos;
  },
  async write(todos: Todo[]): Promise<Todo[]> {
    const validated = todosSchema.parse(todos);
    await store.setItem(key, validated);
    return validated;
  },
};

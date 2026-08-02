import localforage from 'localforage';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { todoRepository } from './storage';
import { patchTodo, seedTodos } from './todos';

const store = localforage.createInstance({ name: 'aurora-todo', storeName: 'tasks' });

beforeEach(async () => store.clear());
afterEach(async () => store.clear());

describe('todoRepository', () => {
  it('seeds IndexedDB when no task list exists', async () => {
    await expect(todoRepository.read()).resolves.toEqual(seedTodos);
    await expect(store.getItem('todos')).resolves.toEqual(seedTodos);
  });

  it('returns a valid stored task list', async () => {
    const stored = patchTodo(seedTodos, 'welcome', { title: 'Stored title' });
    await store.setItem('todos', stored);
    await expect(todoRepository.read()).resolves.toEqual(stored);
  });

  it('repairs malformed stored data with the seed list', async () => {
    await store.setItem('todos', [{ title: 'invalid' }]);
    await expect(todoRepository.read()).resolves.toEqual(seedTodos);
    await expect(store.getItem('todos')).resolves.toEqual(seedTodos);
  });

  it('validates and persists an updated list', async () => {
    const next = patchTodo(seedTodos, 'quality', { completed: false });
    await expect(todoRepository.write(next)).resolves.toEqual(next);
    await expect(todoRepository.read()).resolves.toEqual(next);
  });

  it('rejects invalid writes without replacing valid stored data', async () => {
    await store.setItem('todos', seedTodos);
    await expect(todoRepository.write([{ title: 'invalid' }] as never)).rejects.toThrow();
    await expect(todoRepository.read()).resolves.toEqual(seedTodos);
  });
});

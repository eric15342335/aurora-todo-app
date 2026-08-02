import localforage from 'localforage';
import { afterEach, describe, expect, it } from 'vitest';

import { todoRepository } from './storage';
import { seedTodos } from './todos';

const store = localforage.createInstance({ name: 'aurora-todo', storeName: 'tasks' });

afterEach(async () => store.clear());

describe('todoRepository', () => {
  it('seeds missing or malformed persisted state', async () => {
    expect(await todoRepository.read()).toEqual(seedTodos);
    await store.setItem('todos', [{ title: 'invalid' }]);
    expect(await todoRepository.read()).toEqual(seedTodos);
  });

  it('validates and round-trips todos', async () => {
    const next = structuredClone(seedTodos);
    const first = next[0];
    if (!first) throw new Error('Expected seeded todos');
    first.completed = true;

    expect(await todoRepository.write(next)).toEqual(next);
    expect(await todoRepository.read()).toEqual(next);
    await expect(todoRepository.write([{ title: 'invalid' }] as never)).rejects.toThrow();
  });
});

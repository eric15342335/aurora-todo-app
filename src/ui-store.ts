import { create } from 'zustand';

import type { Filter, Sort } from './todos';

interface UiState {
  query: string;
  filter: Filter;
  sort: Sort;
  setQuery: (query: string) => void;
  setFilter: (filter: Filter) => void;
  setSort: (sort: Sort) => void;
}

export const useUiStore = create<UiState>((set) => ({
  query: '',
  filter: 'all',
  sort: 'manual',
  setQuery: (query) => set({ query }),
  setFilter: (filter) => set({ filter }),
  setSort: (sort) => set({ sort }),
}));

import { beforeEach, describe, expect, it } from 'vitest';

import { useUiStore } from './ui-store';

beforeEach(() => useUiStore.setState({ query: '', filter: 'all', sort: 'manual' }));

describe('useUiStore', () => {
  it('starts with the complete manual task view', () => {
    expect(useUiStore.getState()).toMatchObject({ query: '', filter: 'all', sort: 'manual' });
  });

  it('updates search, filter, and sort independently', () => {
    const state = useUiStore.getState();
    state.setQuery('release');
    state.setFilter('active');
    state.setSort('priority');
    expect(useUiStore.getState()).toMatchObject({ query: 'release', filter: 'active', sort: 'priority' });
  });
});

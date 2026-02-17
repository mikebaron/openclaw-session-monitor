import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  FilterBar,
  DEFAULT_FILTER_STATE,
  MODEL_OPTIONS,
  SORT_OPTIONS,
  parseFiltersFromUrl,
  serializeFiltersToUrl,
  filterSessionsByModel,
  filterSessionsByAgent,
  sortSessions,
  applyFilters,
  extractAgentsFromSessions,
} from './FilterBar';
import { type Session } from '@/types/session';

// Mock session factory
function createMockSession(overrides: Partial<Session> = {}): Session {
  return {
    key: 'test-session-key',
    sessionId: 'test-session-id',
    model: 'claude-sonnet-4-5',
    totalTokens: 1000,
    inputTokens: 500,
    outputTokens: 500,
    updatedAt: '2026-02-17T12:00:00Z',
    contextTokens: 800,
    abortedLastRun: false,
    systemSent: true,
    agentName: 'main',
    ...overrides,
  };
}

describe('FilterBar', () => {
  describe('Component Rendering', () => {
    it('renders the filter bar container', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      expect(screen.getByTestId('filter-bar')).toBeInTheDocument();
    });

    it('renders model dropdown', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      expect(screen.getByTestId('model-filter')).toBeInTheDocument();
    });

    it('renders sort dropdown', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      expect(screen.getByTestId('sort-control')).toBeInTheDocument();
    });

    it('renders all model options', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      const modelSelect = screen.getByTestId('model-filter');
      MODEL_OPTIONS.forEach(option => {
        expect(modelSelect).toContainHTML(option.label);
      });
    });

    it('renders all sort options', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      const sortSelect = screen.getByTestId('sort-control');
      SORT_OPTIONS.forEach(option => {
        expect(sortSelect).toContainHTML(option.label);
      });
    });

    it('renders labels for dropdowns', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      expect(screen.getByText('Agent:')).toBeInTheDocument();
      expect(screen.getByText('Model:')).toBeInTheDocument();
      expect(screen.getByText('Sort by:')).toBeInTheDocument();
    });

    it('renders agent dropdown', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      expect(screen.getByTestId('agent-filter')).toBeInTheDocument();
    });

    it('renders available agents as options', () => {
      const agents = ['main', 'feature-dev_developer', 'bug-fix_fixer'];
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync
          availableAgents={agents}
        />
      );
      const agentSelect = screen.getByTestId('agent-filter');
      expect(agentSelect).toContainHTML('All Agents');
      expect(agentSelect).toContainHTML('main');
      expect(agentSelect).toContainHTML('feature-dev_developer');
      expect(agentSelect).toContainHTML('bug-fix_fixer');
    });
  });

  describe('Filter State', () => {
    it('displays current model filter value', () => {
      render(
        <FilterBar 
          filterState={{ model: 'claude-opus', sort: 'recent', agent: 'all' }} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      const modelSelect = screen.getByTestId('model-filter') as HTMLSelectElement;
      expect(modelSelect.value).toBe('claude-opus');
    });

    it('displays current sort value', () => {
      render(
        <FilterBar 
          filterState={{ model: 'all', sort: 'tokens', agent: 'all' }} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      const sortSelect = screen.getByTestId('sort-control') as HTMLSelectElement;
      expect(sortSelect.value).toBe('tokens');
    });
  });

  describe('Filter Interactions', () => {
    it('calls onFilterChange when model is changed', () => {
      const onFilterChange = vi.fn();
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={onFilterChange} 
          disableUrlSync 
        />
      );
      
      const modelSelect = screen.getByTestId('model-filter');
      fireEvent.change(modelSelect, { target: { value: 'claude-opus' } });
      
      expect(onFilterChange).toHaveBeenCalledWith({
        model: 'claude-opus',
        sort: 'recent',
        agent: 'all',
      });
    });

    it('calls onFilterChange when sort is changed', () => {
      const onFilterChange = vi.fn();
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={onFilterChange} 
          disableUrlSync 
        />
      );
      
      const sortSelect = screen.getByTestId('sort-control');
      fireEvent.change(sortSelect, { target: { value: 'alphabetical' } });
      
      expect(onFilterChange).toHaveBeenCalledWith({
        model: 'all',
        sort: 'alphabetical',
        agent: 'all',
      });
    });

    it('preserves other filter when changing one', () => {
      const onFilterChange = vi.fn();
      render(
        <FilterBar 
          filterState={{ model: 'claude-sonnet', sort: 'tokens', agent: 'all' }} 
          onFilterChange={onFilterChange} 
          disableUrlSync 
        />
      );
      
      const modelSelect = screen.getByTestId('model-filter');
      fireEvent.change(modelSelect, { target: { value: 'gpt-codex' } });
      
      expect(onFilterChange).toHaveBeenCalledWith({
        model: 'gpt-codex',
        sort: 'tokens', // Preserved
        agent: 'all', // Preserved
      });
    });

    it('calls onFilterChange when agent is changed', () => {
      const onFilterChange = vi.fn();
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={onFilterChange} 
          disableUrlSync
          availableAgents={['main', 'feature-dev_developer']}
        />
      );
      
      const agentSelect = screen.getByTestId('agent-filter');
      fireEvent.change(agentSelect, { target: { value: 'feature-dev_developer' } });
      
      expect(onFilterChange).toHaveBeenCalledWith({
        model: 'all',
        sort: 'recent',
        agent: 'feature-dev_developer',
      });
    });
  });

  describe('Accessibility', () => {
    it('has accessible labels for agent filter', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      const agentSelect = screen.getByTestId('agent-filter');
      expect(agentSelect).toHaveAttribute('aria-label');
      expect(agentSelect.getAttribute('aria-label')).toContain('agent');
    });

    it('has accessible labels for model filter', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      const modelSelect = screen.getByTestId('model-filter');
      expect(modelSelect).toHaveAttribute('aria-label');
      expect(modelSelect.getAttribute('aria-label')).toContain('model');
    });

    it('has accessible labels for sort control', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      const sortSelect = screen.getByTestId('sort-control');
      expect(sortSelect).toHaveAttribute('aria-label');
      expect(sortSelect.getAttribute('aria-label')).toContain('Sort');
    });

    it('has associated label elements', () => {
      render(
        <FilterBar 
          filterState={DEFAULT_FILTER_STATE} 
          onFilterChange={() => {}} 
          disableUrlSync 
        />
      );
      expect(screen.getByLabelText(/Filter by agent/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Filter by model/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Sort by/i)).toBeInTheDocument();
    });
  });
});

describe('parseFiltersFromUrl', () => {
  it('returns default state for empty params', () => {
    const params = new URLSearchParams();
    const result = parseFiltersFromUrl(params);
    expect(result).toEqual(DEFAULT_FILTER_STATE);
  });

  it('parses valid model param', () => {
    const params = new URLSearchParams('model=claude-opus');
    const result = parseFiltersFromUrl(params);
    expect(result.model).toBe('claude-opus');
  });

  it('parses valid sort param', () => {
    const params = new URLSearchParams('sort=tokens');
    const result = parseFiltersFromUrl(params);
    expect(result.sort).toBe('tokens');
  });

  it('parses valid agent param', () => {
    const params = new URLSearchParams('agent=feature-dev_developer');
    const result = parseFiltersFromUrl(params);
    expect(result.agent).toBe('feature-dev_developer');
  });

  it('parses all params together', () => {
    const params = new URLSearchParams('model=llama&sort=alphabetical&agent=main');
    const result = parseFiltersFromUrl(params);
    expect(result).toEqual({ model: 'llama', sort: 'alphabetical', agent: 'main' });
  });

  it('returns default for invalid model param', () => {
    const params = new URLSearchParams('model=invalid-model');
    const result = parseFiltersFromUrl(params);
    expect(result.model).toBe('all');
  });

  it('returns default for invalid sort param', () => {
    const params = new URLSearchParams('sort=invalid-sort');
    const result = parseFiltersFromUrl(params);
    expect(result.sort).toBe('recent');
  });

  it('ignores extra params', () => {
    const params = new URLSearchParams('model=claude-sonnet&extra=value&foo=bar');
    const result = parseFiltersFromUrl(params);
    expect(result.model).toBe('claude-sonnet');
    expect(result.sort).toBe('recent');
    expect(result.agent).toBe('all');
  });
});

describe('serializeFiltersToUrl', () => {
  it('returns empty params for default state', () => {
    const params = serializeFiltersToUrl(DEFAULT_FILTER_STATE);
    expect(params.toString()).toBe('');
  });

  it('includes model param when not default', () => {
    const params = serializeFiltersToUrl({ model: 'claude-opus', sort: 'recent', agent: 'all' });
    expect(params.get('model')).toBe('claude-opus');
    expect(params.has('sort')).toBe(false);
    expect(params.has('agent')).toBe(false);
  });

  it('includes sort param when not default', () => {
    const params = serializeFiltersToUrl({ model: 'all', sort: 'tokens', agent: 'all' });
    expect(params.has('model')).toBe(false);
    expect(params.get('sort')).toBe('tokens');
    expect(params.has('agent')).toBe(false);
  });

  it('includes agent param when not default', () => {
    const params = serializeFiltersToUrl({ model: 'all', sort: 'recent', agent: 'feature-dev_developer' });
    expect(params.has('model')).toBe(false);
    expect(params.has('sort')).toBe(false);
    expect(params.get('agent')).toBe('feature-dev_developer');
  });

  it('includes all params when all are non-default', () => {
    const params = serializeFiltersToUrl({ model: 'gpt-codex', sort: 'alphabetical', agent: 'main' });
    expect(params.get('model')).toBe('gpt-codex');
    expect(params.get('sort')).toBe('alphabetical');
    expect(params.get('agent')).toBe('main');
  });
});

describe('extractAgentsFromSessions', () => {
  it('extracts unique agent names from sessions', () => {
    const sessions = [
      createMockSession({ agentName: 'main' }),
      createMockSession({ agentName: 'feature-dev_developer' }),
      createMockSession({ agentName: 'main' }),
      createMockSession({ agentName: 'bug-fix_fixer' }),
    ];
    const agents = extractAgentsFromSessions(sessions);
    expect(agents).toEqual(['bug-fix_fixer', 'feature-dev_developer', 'main']);
  });

  it('returns empty array for empty sessions', () => {
    const agents = extractAgentsFromSessions([]);
    expect(agents).toEqual([]);
  });

  it('returns sorted list', () => {
    const sessions = [
      createMockSession({ agentName: 'zulu' }),
      createMockSession({ agentName: 'alpha' }),
      createMockSession({ agentName: 'main' }),
    ];
    const agents = extractAgentsFromSessions(sessions);
    expect(agents).toEqual(['alpha', 'main', 'zulu']);
  });
});

describe('filterSessionsByAgent', () => {
  const sessions = [
    createMockSession({ key: 'session-1', agentName: 'main' }),
    createMockSession({ key: 'session-2', agentName: 'feature-dev_developer' }),
    createMockSession({ key: 'session-3', agentName: 'main' }),
    createMockSession({ key: 'session-4', agentName: 'bug-fix_fixer' }),
  ];

  it('returns all sessions when filter is "all"', () => {
    const result = filterSessionsByAgent(sessions, 'all');
    expect(result).toHaveLength(4);
  });

  it('filters to main agent sessions', () => {
    const result = filterSessionsByAgent(sessions, 'main');
    expect(result).toHaveLength(2);
    expect(result.every(s => s.agentName === 'main')).toBe(true);
  });

  it('filters to feature-dev_developer sessions', () => {
    const result = filterSessionsByAgent(sessions, 'feature-dev_developer');
    expect(result).toHaveLength(1);
    expect(result[0].agentName).toBe('feature-dev_developer');
  });

  it('returns empty array when no sessions match', () => {
    const result = filterSessionsByAgent(sessions, 'nonexistent-agent');
    expect(result).toHaveLength(0);
  });
});

describe('filterSessionsByModel', () => {
  const sessions: Session[] = [
    createMockSession({ key: 'session-1', model: 'claude-sonnet-4-5' }),
    createMockSession({ key: 'session-2', model: 'claude-opus-4-5' }),
    createMockSession({ key: 'session-3', model: 'gpt-5.2-codex' }),
    createMockSession({ key: 'session-4', model: 'claude-sonnet-4-5' }),
    createMockSession({ key: 'session-5', model: 'llama-3.1' }),
  ];

  it('returns all sessions when filter is "all"', () => {
    const result = filterSessionsByModel(sessions, 'all');
    expect(result).toHaveLength(5);
  });

  it('filters to claude-sonnet sessions', () => {
    const result = filterSessionsByModel(sessions, 'claude-sonnet');
    expect(result).toHaveLength(2);
    expect(result.every(s => s.model.toLowerCase().includes('sonnet'))).toBe(true);
  });

  it('filters to claude-opus sessions', () => {
    const result = filterSessionsByModel(sessions, 'claude-opus');
    expect(result).toHaveLength(1);
    expect(result[0].model).toBe('claude-opus-4-5');
  });

  it('filters to gpt-codex sessions', () => {
    const result = filterSessionsByModel(sessions, 'gpt-codex');
    expect(result).toHaveLength(1);
    expect(result[0].model).toBe('gpt-5.2-codex');
  });

  it('filters to llama sessions', () => {
    const result = filterSessionsByModel(sessions, 'llama');
    expect(result).toHaveLength(1);
    expect(result[0].model).toBe('llama-3.1');
  });

  it('returns empty array when no sessions match', () => {
    const result = filterSessionsByModel([
      createMockSession({ model: 'claude-sonnet-4-5' }),
    ], 'gpt-codex');
    expect(result).toHaveLength(0);
  });

  it('is case-insensitive', () => {
    const mixedCaseSessions = [
      createMockSession({ model: 'Claude-Sonnet-4-5' }),
      createMockSession({ model: 'CLAUDE-SONNET-4-5' }),
    ];
    const result = filterSessionsByModel(mixedCaseSessions, 'claude-sonnet');
    expect(result).toHaveLength(2);
  });
});

describe('sortSessions', () => {
  it('sorts by most recent (descending updatedAt)', () => {
    const sessions = [
      createMockSession({ key: 'oldest', updatedAt: '2026-02-17T10:00:00Z' }),
      createMockSession({ key: 'newest', updatedAt: '2026-02-17T14:00:00Z' }),
      createMockSession({ key: 'middle', updatedAt: '2026-02-17T12:00:00Z' }),
    ];
    const result = sortSessions(sessions, 'recent');
    expect(result.map(s => s.key)).toEqual(['newest', 'middle', 'oldest']);
  });

  it('sorts by most tokens (descending totalTokens)', () => {
    const sessions = [
      createMockSession({ key: 'low', totalTokens: 100 }),
      createMockSession({ key: 'high', totalTokens: 10000 }),
      createMockSession({ key: 'medium', totalTokens: 1000 }),
    ];
    const result = sortSessions(sessions, 'tokens');
    expect(result.map(s => s.key)).toEqual(['high', 'medium', 'low']);
  });

  it('sorts alphabetically by key (ascending)', () => {
    const sessions = [
      createMockSession({ key: 'charlie-session' }),
      createMockSession({ key: 'alpha-session' }),
      createMockSession({ key: 'bravo-session' }),
    ];
    const result = sortSessions(sessions, 'alphabetical');
    expect(result.map(s => s.key)).toEqual(['alpha-session', 'bravo-session', 'charlie-session']);
  });

  it('does not mutate original array', () => {
    const sessions = [
      createMockSession({ key: 'b' }),
      createMockSession({ key: 'a' }),
    ];
    const originalOrder = sessions.map(s => s.key);
    sortSessions(sessions, 'alphabetical');
    expect(sessions.map(s => s.key)).toEqual(originalOrder);
  });

  it('handles empty array', () => {
    const result = sortSessions([], 'recent');
    expect(result).toEqual([]);
  });

  it('handles single element array', () => {
    const sessions = [createMockSession({ key: 'only' })];
    const result = sortSessions(sessions, 'alphabetical');
    expect(result).toHaveLength(1);
    expect(result[0].key).toBe('only');
  });
});

describe('applyFilters', () => {
  const sessions = [
    createMockSession({ 
      key: 'zulu-sonnet', 
      model: 'claude-sonnet-4-5', 
      totalTokens: 500, 
      updatedAt: '2026-02-17T10:00:00Z',
      agentName: 'main',
    }),
    createMockSession({ 
      key: 'alpha-opus', 
      model: 'claude-opus-4-5', 
      totalTokens: 2000, 
      updatedAt: '2026-02-17T14:00:00Z',
      agentName: 'feature-dev_developer',
    }),
    createMockSession({ 
      key: 'mike-sonnet', 
      model: 'claude-sonnet-4-5', 
      totalTokens: 1000, 
      updatedAt: '2026-02-17T12:00:00Z',
      agentName: 'main',
    }),
  ];

  it('applies model filter then sort', () => {
    const result = applyFilters(sessions, { model: 'claude-sonnet', sort: 'alphabetical', agent: 'all' });
    expect(result).toHaveLength(2);
    expect(result.map(s => s.key)).toEqual(['mike-sonnet', 'zulu-sonnet']);
  });

  it('applies all filters with recent sort', () => {
    const result = applyFilters(sessions, { model: 'all', sort: 'recent', agent: 'all' });
    expect(result).toHaveLength(3);
    expect(result[0].key).toBe('alpha-opus'); // Most recent
  });

  it('applies model filter with tokens sort', () => {
    const result = applyFilters(sessions, { model: 'claude-sonnet', sort: 'tokens', agent: 'all' });
    expect(result).toHaveLength(2);
    expect(result[0].key).toBe('mike-sonnet'); // Most tokens among sonnet sessions
  });

  it('returns empty when model filter matches nothing', () => {
    const result = applyFilters(sessions, { model: 'gpt-codex', sort: 'recent', agent: 'all' });
    expect(result).toHaveLength(0);
  });

  it('applies agent filter', () => {
    const result = applyFilters(sessions, { model: 'all', sort: 'recent', agent: 'main' });
    expect(result).toHaveLength(2);
    expect(result.every(s => s.agentName === 'main')).toBe(true);
  });

  it('combines model and agent filters', () => {
    const result = applyFilters(sessions, { model: 'claude-sonnet', sort: 'alphabetical', agent: 'main' });
    expect(result).toHaveLength(2);
    expect(result.every(s => s.agentName === 'main')).toBe(true);
    expect(result.every(s => s.model.includes('sonnet'))).toBe(true);
  });
});

describe('URL Sync', () => {
  let originalLocation: Location;
  let originalHistory: History;

  beforeEach(() => {
    originalLocation = window.location;
    originalHistory = window.history;
    
    // Mock window.location
    Object.defineProperty(window, 'location', {
      value: {
        pathname: '/test',
        search: '',
      },
      writable: true,
    });
    
    // Mock window.history
    Object.defineProperty(window, 'history', {
      value: {
        replaceState: vi.fn(),
      },
      writable: true,
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      writable: true,
    });
    Object.defineProperty(window, 'history', {
      value: originalHistory,
      writable: true,
    });
  });

  it('updates URL when filter state changes', () => {
    render(
      <FilterBar 
        filterState={{ model: 'claude-opus', sort: 'tokens', agent: 'feature-dev_developer' }} 
        onFilterChange={() => {}} 
      />
    );
    
    expect(window.history.replaceState).toHaveBeenCalled();
    const call = (window.history.replaceState as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[2]).toContain('model=claude-opus');
    expect(call[2]).toContain('sort=tokens');
    expect(call[2]).toContain('agent=feature-dev_developer');
  });

  it('does not update URL when disableUrlSync is true', () => {
    render(
      <FilterBar 
        filterState={{ model: 'claude-opus', sort: 'tokens', agent: 'all' }} 
        onFilterChange={() => {}} 
        disableUrlSync 
      />
    );
    
    expect(window.history.replaceState).not.toHaveBeenCalled();
  });

  it('uses pathname only for default filter state', () => {
    // Set a non-empty search to trigger the URL update
    Object.defineProperty(window, 'location', {
      value: {
        pathname: '/test',
        search: '?model=claude-sonnet', // Has existing params that should be cleared
      },
      writable: true,
    });
    
    render(
      <FilterBar 
        filterState={DEFAULT_FILTER_STATE} 
        onFilterChange={() => {}} 
      />
    );
    
    expect(window.history.replaceState).toHaveBeenCalled();
    const call = (window.history.replaceState as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(call[2]).toBe('/test');
  });
});

describe('Constants', () => {
  it('exports MODEL_OPTIONS', () => {
    expect(MODEL_OPTIONS).toBeDefined();
    expect(MODEL_OPTIONS.length).toBeGreaterThan(0);
  });

  it('exports SORT_OPTIONS', () => {
    expect(SORT_OPTIONS).toBeDefined();
    expect(SORT_OPTIONS.length).toBeGreaterThan(0);
  });

  it('exports DEFAULT_FILTER_STATE', () => {
    expect(DEFAULT_FILTER_STATE).toBeDefined();
    expect(DEFAULT_FILTER_STATE.model).toBe('all');
    expect(DEFAULT_FILTER_STATE.sort).toBe('recent');
  });
});

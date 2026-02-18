import { useCallback, useEffect, useMemo } from 'react';
import { type Session } from '@/types/session';

/**
 * Available model options for filtering
 */
export const MODEL_OPTIONS = [
  { value: 'all', label: 'All Models' },
  { value: 'claude-sonnet', label: 'Claude Sonnet' },
  { value: 'claude-opus', label: 'Claude Opus' },
  { value: 'gpt-codex', label: 'GPT Codex' },
  { value: 'llama', label: 'Llama' },
] as const;

/**
 * Available sort options
 */
export const SORT_OPTIONS = [
  { value: 'recent', label: 'Most Recent' },
  { value: 'tokens', label: 'Most Tokens' },
  { value: 'alphabetical', label: 'Alphabetical' },
] as const;

export type ModelFilter = typeof MODEL_OPTIONS[number]['value'];
export type SortOption = typeof SORT_OPTIONS[number]['value'];
export type AgentFilter = string; // Dynamic based on available agents

export interface FilterState {
  model: ModelFilter;
  sort: SortOption;
  agent: AgentFilter;
}

export interface FilterBarProps {
  /** Current filter state */
  filterState: FilterState;
  /** Callback when filters change */
  onFilterChange: (newState: FilterState) => void;
  /** Optional: disable URL param syncing */
  disableUrlSync?: boolean;
  /** List of available agents (extracted from sessions) */
  availableAgents?: string[];
}

/**
 * Default filter state
 */
export const DEFAULT_FILTER_STATE: FilterState = {
  model: 'all',
  sort: 'recent',
  agent: 'all',
};

/**
 * Extract unique agent names from sessions
 */
export function extractAgentsFromSessions(sessions: Session[]): string[] {
  const agents = new Set<string>();
  for (const session of sessions) {
    if (session.agentName) {
      agents.add(session.agentName);
    }
  }
  return Array.from(agents).sort();
}

/**
 * Parse filter state from URL search params
 */
export function parseFiltersFromUrl(searchParams: URLSearchParams): FilterState {
  const modelParam = searchParams.get('model');
  const sortParam = searchParams.get('sort');
  const agentParam = searchParams.get('agent');

  // Validate model param
  const validModels = MODEL_OPTIONS.map(o => o.value);
  const model = validModels.includes(modelParam as ModelFilter) 
    ? (modelParam as ModelFilter) 
    : DEFAULT_FILTER_STATE.model;

  // Validate sort param
  const validSorts = SORT_OPTIONS.map(o => o.value);
  const sort = validSorts.includes(sortParam as SortOption) 
    ? (sortParam as SortOption) 
    : DEFAULT_FILTER_STATE.sort;

  // Agent param - accept any string (will be validated against available agents in UI)
  const agent = agentParam || DEFAULT_FILTER_STATE.agent;

  return { model, sort, agent };
}

/**
 * Serialize filter state to URL search params
 */
export function serializeFiltersToUrl(state: FilterState): URLSearchParams {
  const params = new URLSearchParams();
  
  // Only add non-default values to keep URLs clean
  if (state.model !== DEFAULT_FILTER_STATE.model) {
    params.set('model', state.model);
  }
  if (state.sort !== DEFAULT_FILTER_STATE.sort) {
    params.set('sort', state.sort);
  }
  if (state.agent !== DEFAULT_FILTER_STATE.agent) {
    params.set('agent', state.agent);
  }
  
  return params;
}

/**
 * Model filter patterns for matching session models
 * Maps filter values to patterns that match model names
 */
const MODEL_FILTER_PATTERNS: Record<string, string[]> = {
  'claude-sonnet': ['sonnet'],
  'claude-opus': ['opus'],
  'gpt-codex': ['codex', 'gpt'],
  'llama': ['llama'],
};

/**
 * Filter sessions by model
 */
export function filterSessionsByModel(sessions: Session[], model: ModelFilter): Session[] {
  if (model === 'all') {
    return sessions;
  }
  
  const patterns = MODEL_FILTER_PATTERNS[model] || [model];
  
  return sessions.filter(session => {
    const sessionModel = session.model.toLowerCase();
    // Match if the model contains ALL patterns (AND logic for multi-pattern filters)
    // or just the single pattern
    return patterns.some(pattern => sessionModel.includes(pattern.toLowerCase()));
  });
}

/**
 * Filter sessions by agent
 */
export function filterSessionsByAgent(sessions: Session[], agent: AgentFilter): Session[] {
  if (agent === 'all') {
    return sessions;
  }
  
  return sessions.filter(session => session.agentName === agent);
}

/**
 * Sort sessions by the given criteria
 */
export function sortSessions(sessions: Session[], sortOption: SortOption): Session[] {
  const sorted = [...sessions];
  
  switch (sortOption) {
    case 'recent':
      sorted.sort((a, b) => {
        const dateA = new Date(a.updatedAt).getTime();
        const dateB = new Date(b.updatedAt).getTime();
        return dateB - dateA; // Descending (most recent first)
      });
      break;
    case 'tokens':
      sorted.sort((a, b) => b.totalTokens - a.totalTokens); // Descending (most tokens first)
      break;
    case 'alphabetical':
      sorted.sort((a, b) => a.key.localeCompare(b.key)); // Ascending (A-Z)
      break;
  }
  
  return sorted;
}

/**
 * Apply all filters and sort to sessions
 */
export function applyFilters(sessions: Session[], filterState: FilterState): Session[] {
  let filtered = filterSessionsByModel(sessions, filterState.model);
  filtered = filterSessionsByAgent(filtered, filterState.agent);
  return sortSessions(filtered, filterState.sort);
}

/**
 * FilterBar component for filtering and sorting sessions
 */
export function FilterBar({ filterState, onFilterChange, disableUrlSync = false, availableAgents = [] }: FilterBarProps) {
  // Sync filter state to URL (only if not disabled)
  useEffect(() => {
    if (disableUrlSync) return;
    
    const params = serializeFiltersToUrl(filterState);
    const newUrl = params.toString() 
      ? `${window.location.pathname}?${params.toString()}`
      : window.location.pathname;
    
    // Only update if the URL would actually change
    const currentParams = new URLSearchParams(window.location.search);
    const newParamsStr = params.toString();
    const currentParamsStr = currentParams.toString();
    
    if (newParamsStr !== currentParamsStr) {
      window.history.replaceState(null, '', newUrl);
    }
  }, [filterState, disableUrlSync]);

  const handleModelChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const model = event.target.value as ModelFilter;
    onFilterChange({ ...filterState, model });
  }, [filterState, onFilterChange]);

  const handleSortChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const sort = event.target.value as SortOption;
    onFilterChange({ ...filterState, sort });
  }, [filterState, onFilterChange]);

  const handleAgentChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
    const agent = event.target.value as AgentFilter;
    onFilterChange({ ...filterState, agent });
  }, [filterState, onFilterChange]);

  // Memoize label lookups
  const modelLabel = useMemo(() => 
    MODEL_OPTIONS.find(o => o.value === filterState.model)?.label || 'All Models',
    [filterState.model]
  );
  
  const sortLabel = useMemo(() =>
    SORT_OPTIONS.find(o => o.value === filterState.sort)?.label || 'Most Recent',
    [filterState.sort]
  );

  const agentLabel = useMemo(() =>
    filterState.agent === 'all' ? 'All Agents' : filterState.agent,
    [filterState.agent]
  );

  return (
    <div 
      className="flex flex-col sm:flex-row gap-4 mb-6 p-4 bg-white/50 dark:bg-slate-800/50 rounded-lg border border-slate-200 dark:border-slate-700 transition-colors duration-200"
      data-testid="filter-bar"
    >
      {/* Agent Filter */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
        <label 
          htmlFor="agent-filter" 
          className="text-sm font-medium text-slate-500 dark:text-gray-400 transition-colors duration-200"
        >
          Agent:
        </label>
        <select
          id="agent-filter"
          data-testid="agent-filter"
          value={filterState.agent}
          onChange={handleAgentChange}
          aria-label={`Filter by agent: ${agentLabel}`}
          className="px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md text-slate-700 dark:text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer min-w-[150px] transition-colors duration-200"
        >
          <option value="all">All Agents</option>
          {availableAgents.map(agent => (
            <option key={agent} value={agent}>
              {agent}
            </option>
          ))}
        </select>
      </div>

      {/* Model Filter */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
        <label 
          htmlFor="model-filter" 
          className="text-sm font-medium text-slate-500 dark:text-gray-400 transition-colors duration-200"
        >
          Model:
        </label>
        <select
          id="model-filter"
          data-testid="model-filter"
          value={filterState.model}
          onChange={handleModelChange}
          aria-label={`Filter by model: ${modelLabel}`}
          className="px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md text-slate-700 dark:text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer min-w-[150px] transition-colors duration-200"
        >
          {MODEL_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>

      {/* Sort Control */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
        <label 
          htmlFor="sort-control" 
          className="text-sm font-medium text-slate-500 dark:text-gray-400 transition-colors duration-200"
        >
          Sort by:
        </label>
        <select
          id="sort-control"
          data-testid="sort-control"
          value={filterState.sort}
          onChange={handleSortChange}
          aria-label={`Sort by: ${sortLabel}`}
          className="px-3 py-2 bg-slate-100 dark:bg-slate-700 border border-slate-300 dark:border-slate-600 rounded-md text-slate-700 dark:text-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer min-w-[150px] transition-colors duration-200"
        >
          {SORT_OPTIONS.map(option => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default FilterBar;

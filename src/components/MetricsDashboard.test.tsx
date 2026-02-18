import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  MetricsDashboard,
  PieChart,
  getModelTokenRates,
  calculateSessionCost,
  calculateTotalCost,
  formatCost,
  getSessionsInWindow,
  calculateTotalTokens,
  formatLargeNumber,
  groupSessionsByModel,
  MODEL_TOKEN_RATES,
} from './MetricsDashboard';
import { type Session } from '@/types/session';

// Mock session factory
function createMockSession(overrides: Partial<Session> = {}): Session {
  return {
    key: 'test-session-key',
    sessionId: 'test-session-id',
    model: 'claude-sonnet-4-5',
    totalTokens: 10000,
    inputTokens: 7000,
    outputTokens: 3000,
    updatedAt: new Date().toISOString(),
    contextTokens: 5000,
    abortedLastRun: false,
    systemSent: true,
    agentName: 'main',
    ...overrides,
  };
}

describe('MetricsDashboard Component', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-17T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('Rendering', () => {
    it('renders the metrics dashboard component', () => {
      render(<MetricsDashboard sessions={[]} />);
      expect(screen.getByTestId('metrics-dashboard')).toBeInTheDocument();
    });

    it('displays System Health header', () => {
      render(<MetricsDashboard sessions={[]} />);
      expect(screen.getByText('System Health')).toBeInTheDocument();
    });

    it('renders all four metric cards', () => {
      render(<MetricsDashboard sessions={[]} />);
      expect(screen.getByTestId('metric-active-sessions')).toBeInTheDocument();
      expect(screen.getByTestId('metric-tokens-last-hour')).toBeInTheDocument();
      expect(screen.getByTestId('metric-cost-estimate')).toBeInTheDocument();
      expect(screen.getByTestId('metric-stalled-sessions')).toBeInTheDocument();
    });

    it('renders sessions by model section', () => {
      render(<MetricsDashboard sessions={[]} />);
      expect(screen.getByTestId('sessions-by-model')).toBeInTheDocument();
      expect(screen.getByText('Sessions by Model')).toBeInTheDocument();
    });
  });

  describe('Active Sessions Count', () => {
    it('shows 0 when no sessions', () => {
      render(<MetricsDashboard sessions={[]} />);
      expect(screen.getByTestId('metric-active-sessions-value')).toHaveTextContent('0');
    });

    it('shows correct count for one session', () => {
      render(<MetricsDashboard sessions={[createMockSession()]} />);
      expect(screen.getByTestId('metric-active-sessions-value')).toHaveTextContent('1');
    });

    it('shows correct count for multiple sessions', () => {
      const sessions = [
        createMockSession({ key: 'session-1' }),
        createMockSession({ key: 'session-2' }),
        createMockSession({ key: 'session-3' }),
      ];
      render(<MetricsDashboard sessions={sessions} />);
      expect(screen.getByTestId('metric-active-sessions-value')).toHaveTextContent('3');
    });
  });

  describe('Total Tokens (Last Hour)', () => {
    it('shows 0 when no sessions', () => {
      render(<MetricsDashboard sessions={[]} />);
      expect(screen.getByTestId('metric-tokens-last-hour-value')).toHaveTextContent('0');
    });

    it('shows token count for sessions within the hour', () => {
      const session = createMockSession({ 
        totalTokens: 50000,
        updatedAt: new Date('2026-02-17T11:30:00Z').toISOString(), // 30 mins ago
      });
      render(<MetricsDashboard sessions={[session]} />);
      expect(screen.getByTestId('metric-tokens-last-hour-value')).toHaveTextContent('50.0K');
    });

    it('excludes sessions outside the hour window', () => {
      const oldSession = createMockSession({ 
        key: 'old',
        totalTokens: 50000,
        updatedAt: new Date('2026-02-17T10:00:00Z').toISOString(), // 2 hours ago
      });
      const recentSession = createMockSession({ 
        key: 'recent',
        totalTokens: 10000,
        updatedAt: new Date('2026-02-17T11:30:00Z').toISOString(), // 30 mins ago
      });
      render(<MetricsDashboard sessions={[oldSession, recentSession]} />);
      // Only counts the recent session's tokens
      expect(screen.getByTestId('metric-tokens-last-hour-value')).toHaveTextContent('10.0K');
    });

    it('uses custom token history window', () => {
      const session = createMockSession({ 
        totalTokens: 50000,
        updatedAt: new Date('2026-02-17T11:30:00Z').toISOString(), // 30 mins ago
      });
      // Use a 15-minute window - session should be excluded
      render(<MetricsDashboard sessions={[session]} tokenHistoryWindowMs={15 * 60 * 1000} />);
      expect(screen.getByTestId('metric-tokens-last-hour-value')).toHaveTextContent('0');
    });
  });

  describe('Sessions by Model', () => {
    it('shows empty pie chart when no sessions', () => {
      render(<MetricsDashboard sessions={[]} />);
      expect(screen.getByTestId('pie-chart-empty')).toBeInTheDocument();
      expect(screen.getByText('No data')).toBeInTheDocument();
    });

    it('shows pie chart with data when sessions exist', () => {
      render(<MetricsDashboard sessions={[createMockSession()]} />);
      expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
    });

    it('shows legend for each model group', () => {
      const sessions = [
        createMockSession({ key: 's1', model: 'claude-sonnet-4-5' }),
        createMockSession({ key: 's2', model: 'claude-opus-4-5' }),
        createMockSession({ key: 's3', model: 'gpt-5.2-codex' }),
      ];
      render(<MetricsDashboard sessions={sessions} />);
      expect(screen.getByTestId('legend-sonnet')).toBeInTheDocument();
      expect(screen.getByTestId('legend-opus')).toBeInTheDocument();
      expect(screen.getByTestId('legend-gpt-codex')).toBeInTheDocument();
    });

    it('shows correct count and percentage in legend', () => {
      const sessions = [
        createMockSession({ key: 's1', model: 'claude-sonnet-4-5' }),
        createMockSession({ key: 's2', model: 'claude-sonnet-4-5' }),
        createMockSession({ key: 's3', model: 'claude-opus-4-5' }),
        createMockSession({ key: 's4', model: 'claude-opus-4-5' }),
      ];
      render(<MetricsDashboard sessions={sessions} />);
      // Both should show 2 sessions and 50%
      const sonnetLegend = screen.getByTestId('legend-sonnet');
      const opusLegend = screen.getByTestId('legend-opus');
      expect(sonnetLegend).toHaveTextContent('2 (50%)');
      expect(opusLegend).toHaveTextContent('2 (50%)');
    });
  });

  describe('Cost Estimate', () => {
    it('shows <$0.01 for very small costs', () => {
      const session = createMockSession({ 
        inputTokens: 100,
        outputTokens: 100,
      });
      render(<MetricsDashboard sessions={[session]} />);
      expect(screen.getByTestId('metric-cost-estimate-value')).toHaveTextContent('<$0.01');
    });

    it('calculates cost based on token rates', () => {
      // Sonnet: $3/1M input, $15/1M output
      // 1M input = $3, 1M output = $15, total = $18
      const session = createMockSession({ 
        model: 'claude-sonnet-4-5',
        inputTokens: 1_000_000,
        outputTokens: 1_000_000,
      });
      render(<MetricsDashboard sessions={[session]} />);
      expect(screen.getByTestId('metric-cost-estimate-value')).toHaveTextContent('$18.00');
    });

    it('sums costs from multiple sessions', () => {
      const sessions = [
        createMockSession({ key: 's1', inputTokens: 1_000_000, outputTokens: 0 }), // $3
        createMockSession({ key: 's2', inputTokens: 1_000_000, outputTokens: 0 }), // $3
      ];
      render(<MetricsDashboard sessions={sessions} />);
      expect(screen.getByTestId('metric-cost-estimate-value')).toHaveTextContent('$6.00');
    });
  });

  describe('Stalled Sessions Warning', () => {
    it('shows 0 with no warning when no sessions are stalled', () => {
      const session = createMockSession({
        updatedAt: new Date('2026-02-17T11:58:00Z').toISOString(), // 2 mins ago, not stalled
      });
      render(<MetricsDashboard sessions={[session]} />);
      const stalledCard = screen.getByTestId('metric-stalled-sessions');
      expect(screen.getByTestId('metric-stalled-sessions-value')).toHaveTextContent('0');
      // Should not have warning styling (red bg)
      expect(stalledCard.className).not.toContain('bg-red');
    });

    it('shows count with red warning when sessions are stalled', () => {
      const stalledSession = createMockSession({
        key: 'stalled',
        updatedAt: new Date('2026-02-17T11:50:00Z').toISOString(), // 10 mins ago, stalled
      });
      render(<MetricsDashboard sessions={[stalledSession]} />);
      const stalledCard = screen.getByTestId('metric-stalled-sessions');
      expect(screen.getByTestId('metric-stalled-sessions-value')).toHaveTextContent('1');
      // Should have warning styling (red bg)
      expect(stalledCard.className).toContain('bg-red');
    });

    it('counts multiple stalled sessions', () => {
      const sessions = [
        createMockSession({ key: 's1', updatedAt: new Date('2026-02-17T11:50:00Z').toISOString() }), // stalled
        createMockSession({ key: 's2', updatedAt: new Date('2026-02-17T11:45:00Z').toISOString() }), // stalled
        createMockSession({ key: 's3', updatedAt: new Date('2026-02-17T11:59:00Z').toISOString() }), // not stalled
      ];
      render(<MetricsDashboard sessions={sessions} />);
      expect(screen.getByTestId('metric-stalled-sessions-value')).toHaveTextContent('2');
    });

    it('uses custom stall threshold', () => {
      const session = createMockSession({
        updatedAt: new Date('2026-02-17T11:55:00Z').toISOString(), // 5 mins ago
      });
      // Default threshold (5 min) - should NOT be stalled
      const { rerender } = render(<MetricsDashboard sessions={[session]} />);
      expect(screen.getByTestId('metric-stalled-sessions-value')).toHaveTextContent('0');
      
      // Custom threshold (3 min) - should BE stalled
      rerender(<MetricsDashboard sessions={[session]} stallThresholdMinutes={3} />);
      expect(screen.getByTestId('metric-stalled-sessions-value')).toHaveTextContent('1');
    });

    it('excludes llama models from stall detection', () => {
      const llamaSession = createMockSession({
        model: 'llama-3-70b',
        updatedAt: new Date('2026-02-17T11:00:00Z').toISOString(), // 1 hour ago
      });
      render(<MetricsDashboard sessions={[llamaSession]} />);
      // Llama models are excluded from stall detection
      expect(screen.getByTestId('metric-stalled-sessions-value')).toHaveTextContent('0');
    });
  });
});

describe('Utility Functions', () => {
  describe('getModelTokenRates', () => {
    it('returns sonnet rates for sonnet models', () => {
      const rates = getModelTokenRates('claude-sonnet-4-5');
      expect(rates).toEqual(MODEL_TOKEN_RATES['sonnet']);
    });

    it('returns opus rates for opus models', () => {
      const rates = getModelTokenRates('claude-opus-4-5');
      expect(rates).toEqual(MODEL_TOKEN_RATES['opus']);
    });

    it('returns codex rates for codex models', () => {
      const rates = getModelTokenRates('gpt-5.2-codex');
      expect(rates).toEqual(MODEL_TOKEN_RATES['codex']);
    });

    it('returns llama rates for llama models', () => {
      const rates = getModelTokenRates('llama-3-70b');
      expect(rates).toEqual(MODEL_TOKEN_RATES['llama']);
    });

    it('returns default rates for unknown models', () => {
      const rates = getModelTokenRates('unknown-model');
      expect(rates.input).toBe(3.00);
      expect(rates.output).toBe(15.00);
    });

    it('is case-insensitive', () => {
      expect(getModelTokenRates('CLAUDE-SONNET-4-5')).toEqual(MODEL_TOKEN_RATES['sonnet']);
    });
  });

  describe('calculateSessionCost', () => {
    it('calculates cost for sonnet model', () => {
      const session = createMockSession({
        model: 'claude-sonnet-4-5',
        inputTokens: 1_000_000,
        outputTokens: 1_000_000,
      });
      // $3/1M input + $15/1M output = $18
      expect(calculateSessionCost(session)).toBe(18);
    });

    it('calculates cost for opus model', () => {
      const session = createMockSession({
        model: 'claude-opus-4-5',
        inputTokens: 1_000_000,
        outputTokens: 1_000_000,
      });
      // $15/1M input + $75/1M output = $90
      expect(calculateSessionCost(session)).toBe(90);
    });

    it('handles small token counts', () => {
      const session = createMockSession({
        model: 'claude-sonnet-4-5',
        inputTokens: 1000,
        outputTokens: 1000,
      });
      // ($3/1M * 1000) + ($15/1M * 1000) = $0.003 + $0.015 = $0.018
      expect(calculateSessionCost(session)).toBeCloseTo(0.018, 3);
    });
  });

  describe('calculateTotalCost', () => {
    it('returns 0 for empty array', () => {
      expect(calculateTotalCost([])).toBe(0);
    });

    it('sums costs from multiple sessions', () => {
      const sessions = [
        createMockSession({ 
          key: 's1', 
          model: 'claude-sonnet-4-5',
          inputTokens: 1_000_000, 
          outputTokens: 0 
        }), // $3
        createMockSession({ 
          key: 's2', 
          model: 'claude-sonnet-4-5',
          inputTokens: 0, 
          outputTokens: 1_000_000 
        }), // $15
      ];
      expect(calculateTotalCost(sessions)).toBe(18);
    });
  });

  describe('formatCost', () => {
    it('formats very small costs as <$0.01', () => {
      expect(formatCost(0.001)).toBe('<$0.01');
      expect(formatCost(0.009)).toBe('<$0.01');
    });

    it('formats cents correctly', () => {
      expect(formatCost(0.50)).toBe('$0.50');
      expect(formatCost(0.99)).toBe('$0.99');
    });

    it('formats dollars correctly', () => {
      expect(formatCost(5.25)).toBe('$5.25');
      expect(formatCost(99.99)).toBe('$99.99');
    });

    it('formats large amounts without cents', () => {
      expect(formatCost(100)).toBe('$100');
      expect(formatCost(1234.56)).toBe('$1235');
    });
  });

  describe('getSessionsInWindow', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-17T12:00:00Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('returns empty array for empty input', () => {
      expect(getSessionsInWindow([], 60 * 60 * 1000)).toEqual([]);
    });

    it('includes sessions within window', () => {
      const session = createMockSession({
        updatedAt: new Date('2026-02-17T11:30:00Z').toISOString(),
      });
      const result = getSessionsInWindow([session], 60 * 60 * 1000);
      expect(result).toHaveLength(1);
    });

    it('excludes sessions outside window', () => {
      const session = createMockSession({
        updatedAt: new Date('2026-02-17T10:00:00Z').toISOString(), // 2 hours ago
      });
      const result = getSessionsInWindow([session], 60 * 60 * 1000);
      expect(result).toHaveLength(0);
    });

    it('handles exact boundary', () => {
      const session = createMockSession({
        updatedAt: new Date('2026-02-17T11:00:00Z').toISOString(), // exactly 1 hour ago
      });
      // Exactly at boundary should be included (<=)
      const result = getSessionsInWindow([session], 60 * 60 * 1000);
      expect(result).toHaveLength(1);
    });
  });

  describe('calculateTotalTokens', () => {
    it('returns 0 for empty array', () => {
      expect(calculateTotalTokens([])).toBe(0);
    });

    it('sums tokens from multiple sessions', () => {
      const sessions = [
        createMockSession({ key: 's1', totalTokens: 1000 }),
        createMockSession({ key: 's2', totalTokens: 2000 }),
        createMockSession({ key: 's3', totalTokens: 3000 }),
      ];
      expect(calculateTotalTokens(sessions)).toBe(6000);
    });
  });

  describe('formatLargeNumber', () => {
    it('formats numbers under 1000 as-is', () => {
      expect(formatLargeNumber(0)).toBe('0');
      expect(formatLargeNumber(999)).toBe('999');
    });

    it('formats thousands with K suffix', () => {
      expect(formatLargeNumber(1000)).toBe('1.0K');
      expect(formatLargeNumber(1500)).toBe('1.5K');
      expect(formatLargeNumber(999999)).toBe('1000.0K');
    });

    it('formats millions with M suffix', () => {
      expect(formatLargeNumber(1_000_000)).toBe('1.0M');
      expect(formatLargeNumber(1_500_000)).toBe('1.5M');
      expect(formatLargeNumber(999_999_999)).toBe('1000.0M');
    });
  });

  describe('groupSessionsByModel', () => {
    it('returns empty array for empty input', () => {
      expect(groupSessionsByModel([])).toEqual([]);
    });

    it('groups sessions by normalized model name', () => {
      const sessions = [
        createMockSession({ key: 's1', model: 'claude-sonnet-4-5' }),
        createMockSession({ key: 's2', model: 'claude-sonnet-4-5-vision' }),
        createMockSession({ key: 's3', model: 'claude-opus-4-5' }),
      ];
      const groups = groupSessionsByModel(sessions);
      expect(groups).toContainEqual({ model: 'Sonnet', count: 2 });
      expect(groups).toContainEqual({ model: 'Opus', count: 1 });
    });

    it('categorizes GPT and Codex models together', () => {
      const sessions = [
        createMockSession({ key: 's1', model: 'gpt-5.2-codex' }),
        createMockSession({ key: 's2', model: 'gpt-5' }),
      ];
      const groups = groupSessionsByModel(sessions);
      expect(groups).toHaveLength(1);
      expect(groups[0]).toEqual({ model: 'GPT/Codex', count: 2 });
    });

    it('categorizes unknown models as Other', () => {
      const sessions = [
        createMockSession({ key: 's1', model: 'some-custom-model' }),
      ];
      const groups = groupSessionsByModel(sessions);
      expect(groups).toContainEqual({ model: 'Other', count: 1 });
    });

    it('sorts groups by count descending', () => {
      const sessions = [
        createMockSession({ key: 's1', model: 'claude-sonnet-4-5' }),
        createMockSession({ key: 's2', model: 'claude-opus-4-5' }),
        createMockSession({ key: 's3', model: 'claude-opus-4-5' }),
        createMockSession({ key: 's4', model: 'claude-opus-4-5' }),
      ];
      const groups = groupSessionsByModel(sessions);
      expect(groups[0]).toEqual({ model: 'Opus', count: 3 });
      expect(groups[1]).toEqual({ model: 'Sonnet', count: 1 });
    });
  });
});

describe('PieChart Component', () => {
  it('renders empty state when no data', () => {
    render(<PieChart data={[]} />);
    expect(screen.getByTestId('pie-chart-empty')).toBeInTheDocument();
    expect(screen.getByText('No data')).toBeInTheDocument();
  });

  it('renders SVG pie chart with data', () => {
    const data = [{ model: 'Sonnet', count: 5 }];
    render(<PieChart data={data} />);
    expect(screen.getByTestId('pie-chart')).toBeInTheDocument();
  });

  it('renders a segment for each model', () => {
    const data = [
      { model: 'Sonnet', count: 3 },
      { model: 'Opus', count: 2 },
    ];
    render(<PieChart data={data} />);
    expect(screen.getByTestId('pie-segment-sonnet')).toBeInTheDocument();
    expect(screen.getByTestId('pie-segment-opus')).toBeInTheDocument();
  });

  it('renders legend with all models', () => {
    const data = [
      { model: 'Sonnet', count: 3 },
      { model: 'Opus', count: 2 },
    ];
    render(<PieChart data={data} />);
    expect(screen.getByTestId('pie-legend')).toBeInTheDocument();
    expect(screen.getByText('Sonnet')).toBeInTheDocument();
    expect(screen.getByText('Opus')).toBeInTheDocument();
  });

  it('has aria-label for accessibility', () => {
    const data = [{ model: 'Sonnet', count: 5 }];
    render(<PieChart data={data} />);
    const chart = screen.getByTestId('pie-chart');
    expect(chart).toHaveAttribute('aria-label', 'Sessions by model pie chart');
  });

  it('accepts custom size prop', () => {
    const data = [{ model: 'Sonnet', count: 5 }];
    render(<PieChart data={data} size={200} />);
    const chart = screen.getByTestId('pie-chart');
    expect(chart).toHaveAttribute('width', '200');
    expect(chart).toHaveAttribute('height', '200');
  });
});

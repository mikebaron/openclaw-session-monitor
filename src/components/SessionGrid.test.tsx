import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { SessionGrid, formatLastRefresh, sortSessionsByRecent } from './SessionGrid';
import { type Session } from '@/types/session';

// Create a mock session for testing
function createMockSession(overrides: Partial<Session> = {}): Session {
  return {
    key: 'test-key',
    sessionId: 'test-session-id',
    model: 'claude-sonnet-4-5',
    totalTokens: 1500,
    inputTokens: 500,
    outputTokens: 1000,
    updatedAt: '2026-02-16T20:00:00.000Z',
    contextTokens: 2000,
    abortedLastRun: false,
    systemSent: true,
    agentName: 'main',
    ...overrides,
  };
}

describe('SessionGrid', () => {
  describe('component rendering', () => {
    it('renders the SessionGrid component', () => {
      render(<SessionGrid sessions={[]} />);
      expect(screen.getByTestId('session-grid')).toBeInTheDocument();
    });

    it('renders a header with session count', () => {
      render(<SessionGrid sessions={[]} />);
      expect(screen.getByTestId('session-grid-header')).toBeInTheDocument();
      expect(screen.getByTestId('session-count')).toBeInTheDocument();
    });
  });

  describe('session count', () => {
    it('shows "0 sessions" when there are no sessions', () => {
      render(<SessionGrid sessions={[]} />);
      expect(screen.getByTestId('session-count')).toHaveTextContent('0 sessions');
    });

    it('shows "1 session" when there is one session', () => {
      render(<SessionGrid sessions={[createMockSession()]} />);
      expect(screen.getByTestId('session-count')).toHaveTextContent('1 session');
    });

    it('shows "X sessions" for multiple sessions', () => {
      const sessions = [
        createMockSession({ sessionId: 'session-1' }),
        createMockSession({ sessionId: 'session-2' }),
        createMockSession({ sessionId: 'session-3' }),
      ];
      render(<SessionGrid sessions={sessions} />);
      expect(screen.getByTestId('session-count')).toHaveTextContent('3 sessions');
    });
  });

  describe('last refresh time', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-16T20:30:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('does not show last refresh when not provided', () => {
      render(<SessionGrid sessions={[]} />);
      expect(screen.queryByTestId('last-refresh')).not.toBeInTheDocument();
    });

    it('shows "Last updated: X seconds ago" when provided', () => {
      const lastRefresh = '2026-02-16T20:29:55.000Z'; // 5 seconds ago
      render(<SessionGrid sessions={[]} lastRefresh={lastRefresh} />);
      const lastRefreshElement = screen.getByTestId('last-refresh');
      expect(lastRefreshElement).toHaveTextContent('Last updated: 5 seconds ago');
    });

    it('shows "Last updated: just now" for very recent refresh', () => {
      const lastRefresh = '2026-02-16T20:30:00.000Z'; // 0 seconds ago
      render(<SessionGrid sessions={[]} lastRefresh={lastRefresh} />);
      const lastRefreshElement = screen.getByTestId('last-refresh');
      expect(lastRefreshElement).toHaveTextContent('Last updated: just now');
    });
  });

  describe('empty state', () => {
    it('shows empty state when there are no sessions', () => {
      render(<SessionGrid sessions={[]} />);
      expect(screen.getByTestId('empty-state')).toBeInTheDocument();
    });

    it('shows "No active sessions" message', () => {
      render(<SessionGrid sessions={[]} />);
      expect(screen.getByText('No active sessions')).toBeInTheDocument();
    });

    it('shows helpful subtext in empty state', () => {
      render(<SessionGrid sessions={[]} />);
      expect(screen.getByText('Sessions will appear here when they become active')).toBeInTheDocument();
    });

    it('does not show empty state when there are sessions', () => {
      render(<SessionGrid sessions={[createMockSession()]} />);
      expect(screen.queryByTestId('empty-state')).not.toBeInTheDocument();
    });
  });

  describe('session cards', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-16T20:02:00.000Z')); // 2 min after default session timestamp
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('renders a SessionCard for each session', () => {
      const sessions = [
        createMockSession({ sessionId: 'session-1', key: 'key-1' }),
        createMockSession({ sessionId: 'session-2', key: 'key-2' }),
      ];
      render(<SessionGrid sessions={sessions} />);
      const cards = screen.getAllByTestId('session-card');
      expect(cards).toHaveLength(2);
    });

    it('renders session cards in a container', () => {
      const sessions = [createMockSession()];
      render(<SessionGrid sessions={sessions} />);
      expect(screen.getByTestId('session-cards-container')).toBeInTheDocument();
    });
  });

  describe('sorting', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-16T21:00:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('sorts sessions by updatedAt descending (most recent first)', () => {
      const sessions = [
        createMockSession({ sessionId: 'old', key: 'old-session', updatedAt: '2026-02-16T19:00:00.000Z' }),
        createMockSession({ sessionId: 'newest', key: 'newest-session', updatedAt: '2026-02-16T20:30:00.000Z' }),
        createMockSession({ sessionId: 'middle', key: 'middle-session', updatedAt: '2026-02-16T20:00:00.000Z' }),
      ];
      render(<SessionGrid sessions={sessions} />);
      
      const sessionKeys = screen.getAllByTestId('session-key');
      expect(sessionKeys[0]).toHaveTextContent('newest-session');
      expect(sessionKeys[1]).toHaveTextContent('middle-session');
      expect(sessionKeys[2]).toHaveTextContent('old-session');
    });
  });

  describe('responsive grid', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-16T20:02:00.000Z')); // 2 min after default session timestamp
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('applies responsive grid classes', () => {
      const sessions = [createMockSession()];
      render(<SessionGrid sessions={sessions} />);
      const container = screen.getByTestId('session-cards-container');
      expect(container).toHaveClass('grid');
      expect(container).toHaveClass('grid-cols-1');
      expect(container).toHaveClass('sm:grid-cols-2');
      expect(container).toHaveClass('lg:grid-cols-3');
      expect(container).toHaveClass('xl:grid-cols-4');
    });

    it('applies gap between grid items', () => {
      const sessions = [createMockSession()];
      render(<SessionGrid sessions={sessions} />);
      const container = screen.getByTestId('session-cards-container');
      expect(container).toHaveClass('gap-4');
    });
  });

  describe('stalled sessions section', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date('2026-02-16T21:00:00.000Z'));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('shows "Possibly Stalled" section when there are stalled sessions', () => {
      const stalledSession = createMockSession({
        sessionId: 'stalled-1',
        updatedAt: '2026-02-16T20:00:00.000Z', // 60 min ago - stalled
      });
      render(<SessionGrid sessions={[stalledSession]} />);
      expect(screen.getByTestId('stalled-section')).toBeInTheDocument();
      expect(screen.getByTestId('stalled-section-header')).toHaveTextContent('Possibly Stalled (1)');
    });

    it('does not show stalled section when no sessions are stalled', () => {
      const activeSession = createMockSession({
        sessionId: 'active-1',
        updatedAt: '2026-02-16T20:58:00.000Z', // 2 min ago - not stalled
      });
      render(<SessionGrid sessions={[activeSession]} />);
      expect(screen.queryByTestId('stalled-section')).not.toBeInTheDocument();
    });

    it('separates stalled sessions from active sessions', () => {
      const stalledSession = createMockSession({
        sessionId: 'stalled',
        key: 'stalled-key',
        updatedAt: '2026-02-16T20:00:00.000Z', // 60 min ago
      });
      const activeSession = createMockSession({
        sessionId: 'active',
        key: 'active-key',
        updatedAt: '2026-02-16T20:58:00.000Z', // 2 min ago
      });
      render(<SessionGrid sessions={[stalledSession, activeSession]} />);

      // Both sections should exist
      expect(screen.getByTestId('stalled-section')).toBeInTheDocument();
      expect(screen.getByTestId('active-section')).toBeInTheDocument();

      // Check containers have the right sessions
      const stalledContainer = screen.getByTestId('stalled-cards-container');
      const activeContainer = screen.getByTestId('session-cards-container');

      expect(stalledContainer.querySelectorAll('[data-testid="session-card"]')).toHaveLength(1);
      expect(activeContainer.querySelectorAll('[data-testid="session-card"]')).toHaveLength(1);
    });

    it('shows active section header when there are both stalled and active sessions', () => {
      const stalledSession = createMockSession({
        sessionId: 'stalled',
        updatedAt: '2026-02-16T20:00:00.000Z',
      });
      const activeSession = createMockSession({
        sessionId: 'active',
        updatedAt: '2026-02-16T20:58:00.000Z',
      });
      render(<SessionGrid sessions={[stalledSession, activeSession]} />);
      expect(screen.getByTestId('active-section-header')).toHaveTextContent('Active (1)');
    });

    it('does not show active section header when only stalled sessions exist', () => {
      const stalledSession = createMockSession({
        sessionId: 'stalled',
        updatedAt: '2026-02-16T20:00:00.000Z',
      });
      render(<SessionGrid sessions={[stalledSession]} />);
      expect(screen.queryByTestId('active-section-header')).not.toBeInTheDocument();
    });

    it('does not treat llama sessions as stalled', () => {
      const llamaSession = createMockSession({
        sessionId: 'llama',
        model: 'llama-70b',
        updatedAt: '2026-02-16T19:00:00.000Z', // 2 hours ago
      });
      render(<SessionGrid sessions={[llamaSession]} />);
      // Should not show stalled section for llama
      expect(screen.queryByTestId('stalled-section')).not.toBeInTheDocument();
    });
  });

  describe('click handling', () => {
    it('passes onSessionClick to SessionCard components', () => {
      const handleClick = vi.fn();
      const session = createMockSession();
      render(<SessionGrid sessions={[session]} onSessionClick={handleClick} />);
      
      const card = screen.getByTestId('session-card');
      fireEvent.click(card);
      
      expect(handleClick).toHaveBeenCalledTimes(1);
      expect(handleClick).toHaveBeenCalledWith(session);
    });

    it('handles multiple card clicks independently', () => {
      const handleClick = vi.fn();
      const sessions = [
        createMockSession({ sessionId: 'session-1' }),
        createMockSession({ sessionId: 'session-2' }),
      ];
      render(<SessionGrid sessions={sessions} onSessionClick={handleClick} />);
      
      const cards = screen.getAllByTestId('session-card');
      fireEvent.click(cards[0]);
      fireEvent.click(cards[1]);
      
      expect(handleClick).toHaveBeenCalledTimes(2);
    });
  });
});

describe('formatLastRefresh', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-16T20:30:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "just now" for 0 seconds ago', () => {
    expect(formatLastRefresh('2026-02-16T20:30:00.000Z')).toBe('just now');
  });

  it('returns "1 second ago" for exactly 1 second ago', () => {
    expect(formatLastRefresh('2026-02-16T20:29:59.000Z')).toBe('1 second ago');
  });

  it('returns "X seconds ago" for less than 60 seconds', () => {
    expect(formatLastRefresh('2026-02-16T20:29:45.000Z')).toBe('15 seconds ago');
  });

  it('returns "1 minute ago" for exactly 60 seconds', () => {
    expect(formatLastRefresh('2026-02-16T20:29:00.000Z')).toBe('1 minute ago');
  });

  it('returns "X minutes ago" for less than 60 minutes', () => {
    expect(formatLastRefresh('2026-02-16T20:15:00.000Z')).toBe('15 minutes ago');
  });

  it('returns "1 hour ago" for exactly 60 minutes', () => {
    expect(formatLastRefresh('2026-02-16T19:30:00.000Z')).toBe('1 hour ago');
  });

  it('returns "X hours ago" for multiple hours', () => {
    expect(formatLastRefresh('2026-02-16T18:30:00.000Z')).toBe('2 hours ago');
  });

  it('returns "just now" for future dates', () => {
    expect(formatLastRefresh('2026-02-16T21:00:00.000Z')).toBe('just now');
  });

  it('handles invalid date strings', () => {
    expect(formatLastRefresh('invalid-date')).toBe('just now');
  });
});

describe('sortSessionsByRecent', () => {
  it('sorts sessions by updatedAt descending', () => {
    const sessions = [
      createMockSession({ sessionId: 'a', updatedAt: '2026-02-16T10:00:00.000Z' }),
      createMockSession({ sessionId: 'c', updatedAt: '2026-02-16T12:00:00.000Z' }),
      createMockSession({ sessionId: 'b', updatedAt: '2026-02-16T11:00:00.000Z' }),
    ];
    const sorted = sortSessionsByRecent(sessions);
    
    expect(sorted[0].sessionId).toBe('c');
    expect(sorted[1].sessionId).toBe('b');
    expect(sorted[2].sessionId).toBe('a');
  });

  it('does not mutate the original array', () => {
    const sessions = [
      createMockSession({ sessionId: 'a', updatedAt: '2026-02-16T10:00:00.000Z' }),
      createMockSession({ sessionId: 'b', updatedAt: '2026-02-16T12:00:00.000Z' }),
    ];
    const original = [...sessions];
    sortSessionsByRecent(sessions);
    
    expect(sessions[0].sessionId).toBe(original[0].sessionId);
    expect(sessions[1].sessionId).toBe(original[1].sessionId);
  });

  it('handles empty array', () => {
    expect(sortSessionsByRecent([])).toEqual([]);
  });

  it('handles single session', () => {
    const session = createMockSession();
    const sorted = sortSessionsByRecent([session]);
    expect(sorted).toHaveLength(1);
    expect(sorted[0]).toBe(session);
  });

  it('handles sessions with same updatedAt', () => {
    const sessions = [
      createMockSession({ sessionId: 'a', updatedAt: '2026-02-16T10:00:00.000Z' }),
      createMockSession({ sessionId: 'b', updatedAt: '2026-02-16T10:00:00.000Z' }),
    ];
    const sorted = sortSessionsByRecent(sessions);
    expect(sorted).toHaveLength(2);
    // Both should be present (order doesn't matter for equal dates)
    const ids = sorted.map(s => s.sessionId);
    expect(ids).toContain('a');
    expect(ids).toContain('b');
  });
});

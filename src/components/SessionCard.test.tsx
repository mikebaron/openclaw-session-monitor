import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { 
  SessionCard, 
  formatTokenCount, 
  formatRelativeTime, 
  isRecentlyActive, 
  truncateText 
} from './SessionCard';
import { type Session } from '@/types/session';

// Helper to create a mock session
function createMockSession(overrides: Partial<Session> = {}): Session {
  return {
    key: 'test-session-key-12345',
    sessionId: 'session-001',
    model: 'claude-sonnet-4-5',
    totalTokens: 45200,
    inputTokens: 30000,
    outputTokens: 15200,
    updatedAt: new Date().toISOString(),
    contextTokens: 25000,
    abortedLastRun: false,
    systemSent: true,
    agentName: 'main',
    ...overrides,
  };
}

describe('SessionCard', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-16T20:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('component rendering', () => {
    it('accepts Session prop and renders', () => {
      const session = createMockSession();
      render(<SessionCard session={session} />);
      expect(screen.getByTestId('session-card')).toBeInTheDocument();
    });

    it('displays session key truncated to max 30 chars with ellipsis', () => {
      const longKey = 'this-is-a-very-long-session-key-that-exceeds-thirty-characters';
      const session = createMockSession({ key: longKey });
      render(<SessionCard session={session} />);
      
      const keyElement = screen.getByTestId('session-key');
      expect(keyElement.textContent).toHaveLength(30);
      expect(keyElement.textContent).toMatch(/…$/);
    });

    it('displays short session keys without truncation', () => {
      const shortKey = 'short-key';
      const session = createMockSession({ key: shortKey });
      render(<SessionCard session={session} />);
      
      const keyElement = screen.getByTestId('session-key');
      expect(keyElement.textContent).toBe(shortKey);
    });

    it('displays model name', () => {
      const session = createMockSession({ model: 'claude-opus-4-5' });
      render(<SessionCard session={session} />);
      
      expect(screen.getByTestId('model-name').textContent).toBe('claude-opus-4-5');
    });

    it('displays token count formatted', () => {
      const session = createMockSession({ totalTokens: 45200 });
      render(<SessionCard session={session} />);
      
      expect(screen.getByTestId('token-count').textContent).toBe('45.2k tokens');
    });

    it('displays relative time since last update', () => {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: fiveMinutesAgo });
      render(<SessionCard session={session} />);
      
      expect(screen.getByTestId('last-update').textContent).toBe('5m ago');
    });

    it('displays agent name badge', () => {
      const session = createMockSession({ agentName: 'main' });
      render(<SessionCard session={session} />);
      
      const badge = screen.getByTestId('agent-badge');
      expect(badge).toBeInTheDocument();
      expect(badge.textContent).toBe('main');
    });

    it('displays different agent names correctly', () => {
      const session = createMockSession({ agentName: 'feature-dev_developer' });
      render(<SessionCard session={session} />);
      
      const badge = screen.getByTestId('agent-badge');
      expect(badge.textContent).toBe('feature-dev_developer');
    });
  });

  describe('model color coding', () => {
    it('applies blue styling for claude-sonnet-4-5', () => {
      const session = createMockSession({ model: 'claude-sonnet-4-5' });
      render(<SessionCard session={session} />);
      
      const card = screen.getByTestId('session-card');
      expect(card.className).toContain('border-blue-500');
      expect(card.className).toContain('bg-blue-500/10');
      
      const modelName = screen.getByTestId('model-name');
      expect(modelName.className).toContain('text-blue-400');
    });

    it('applies purple styling for claude-opus-4-5', () => {
      const session = createMockSession({ model: 'claude-opus-4-5' });
      render(<SessionCard session={session} />);
      
      const card = screen.getByTestId('session-card');
      expect(card.className).toContain('border-purple-500');
      expect(card.className).toContain('bg-purple-500/10');
      
      const modelName = screen.getByTestId('model-name');
      expect(modelName.className).toContain('text-purple-400');
    });

    it('applies green styling for gpt-5.2-codex', () => {
      const session = createMockSession({ model: 'gpt-5.2-codex' });
      render(<SessionCard session={session} />);
      
      const card = screen.getByTestId('session-card');
      expect(card.className).toContain('border-green-500');
      expect(card.className).toContain('bg-green-500/10');
      
      const modelName = screen.getByTestId('model-name');
      expect(modelName.className).toContain('text-green-400');
    });

    it('applies gray styling for unknown models', () => {
      const session = createMockSession({ model: 'unknown-model' });
      render(<SessionCard session={session} />);
      
      const card = screen.getByTestId('session-card');
      expect(card.className).toContain('border-gray-500');
      expect(card.className).toContain('bg-gray-500/10');
      
      const modelName = screen.getByTestId('model-name');
      expect(modelName.className).toContain('text-gray-400');
    });
  });

  describe('activity indicator', () => {
    it('shows pulse animation for sessions updated < 60s ago', () => {
      const thirtySecondsAgo = new Date(Date.now() - 30 * 1000).toISOString();
      const session = createMockSession({ updatedAt: thirtySecondsAgo });
      render(<SessionCard session={session} />);
      
      const indicator = screen.getByTestId('activity-indicator');
      expect(indicator).toBeInTheDocument();
      expect(screen.getByTestId('session-card').dataset.active).toBe('true');
    });

    it('does not show pulse animation for sessions updated >= 60s ago', () => {
      const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: twoMinutesAgo });
      render(<SessionCard session={session} />);
      
      expect(screen.queryByTestId('activity-indicator')).not.toBeInTheDocument();
      expect(screen.getByTestId('session-card').dataset.active).toBe('false');
    });

    it('shows animation for exactly 59 seconds ago (boundary)', () => {
      const fiftyNineSecondsAgo = new Date(Date.now() - 59 * 1000).toISOString();
      const session = createMockSession({ updatedAt: fiftyNineSecondsAgo });
      render(<SessionCard session={session} />);
      
      expect(screen.getByTestId('activity-indicator')).toBeInTheDocument();
    });

    it('does not show animation for exactly 60 seconds ago (boundary)', () => {
      const sixtySecondsAgo = new Date(Date.now() - 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: sixtySecondsAgo });
      render(<SessionCard session={session} />);
      
      expect(screen.queryByTestId('activity-indicator')).not.toBeInTheDocument();
    });
  });

  describe('stall indicator', () => {
    it('shows stall warning for sessions updated > 5 minutes ago', () => {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: tenMinutesAgo });
      render(<SessionCard session={session} />);
      
      expect(screen.getByTestId('stall-indicator')).toBeInTheDocument();
      expect(screen.getByTestId('session-card').dataset.stalled).toBe('true');
    });

    it('does not show stall warning for recent sessions', () => {
      const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: twoMinutesAgo });
      render(<SessionCard session={session} />);
      
      expect(screen.queryByTestId('stall-indicator')).not.toBeInTheDocument();
      expect(screen.getByTestId('session-card').dataset.stalled).toBe('false');
    });

    it('applies red border/glow for stalled sessions', () => {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: tenMinutesAgo });
      render(<SessionCard session={session} />);
      
      const card = screen.getByTestId('session-card');
      expect(card.className).toContain('border-red-500');
      expect(card.className).toContain('shadow-red-500/30');
      expect(card.className).toContain('bg-red-500/10');
    });

    it('does not show stall warning for llama models even if old', () => {
      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const session = createMockSession({ 
        model: 'llama-70b', 
        updatedAt: oneHourAgo 
      });
      render(<SessionCard session={session} />);
      
      expect(screen.queryByTestId('stall-indicator')).not.toBeInTheDocument();
      expect(screen.getByTestId('session-card').dataset.stalled).toBe('false');
    });

    it('does not show activity indicator when stalled', () => {
      // A session that is both "recently active" and "stalled" should show stall indicator only
      // This case should not happen in practice, but test the behavior
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: tenMinutesAgo });
      render(<SessionCard session={session} />);
      
      expect(screen.getByTestId('stall-indicator')).toBeInTheDocument();
      expect(screen.queryByTestId('activity-indicator')).not.toBeInTheDocument();
    });

    it('stall indicator has appropriate accessibility label', () => {
      const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      const session = createMockSession({ updatedAt: tenMinutesAgo });
      render(<SessionCard session={session} />);
      
      const indicator = screen.getByTestId('stall-indicator');
      const svg = indicator.querySelector('svg');
      expect(svg).toHaveAttribute('aria-label', 'Warning: session may be stalled');
    });
  });

  describe('hover effects', () => {
    it('has hover details element', () => {
      const session = createMockSession();
      render(<SessionCard session={session} />);
      
      expect(screen.getByTestId('hover-details')).toBeInTheDocument();
    });

    it('hover details contains session ID', () => {
      const session = createMockSession({ sessionId: 'my-session-id' });
      render(<SessionCard session={session} />);
      
      const hoverDetails = screen.getByTestId('hover-details');
      expect(hoverDetails.textContent).toContain('my-session-id');
    });

    it('hover details shows input/output token breakdown', () => {
      const session = createMockSession({ inputTokens: 30000, outputTokens: 15200 });
      render(<SessionCard session={session} />);
      
      const hoverDetails = screen.getByTestId('hover-details');
      expect(hoverDetails.textContent).toContain('30,000 in');
      expect(hoverDetails.textContent).toContain('15,200 out');
    });

    it('hover details shows context tokens', () => {
      const session = createMockSession({ contextTokens: 25000 });
      render(<SessionCard session={session} />);
      
      const hoverDetails = screen.getByTestId('hover-details');
      expect(hoverDetails.textContent).toContain('25.0k in context');
    });
  });

  describe('click handling', () => {
    it('calls onClick when clicked', () => {
      const session = createMockSession();
      const onClick = vi.fn();
      render(<SessionCard session={session} onClick={onClick} />);
      
      fireEvent.click(screen.getByTestId('session-card'));
      expect(onClick).toHaveBeenCalledWith(session);
    });

    it('calls onClick on Enter key', () => {
      const session = createMockSession();
      const onClick = vi.fn();
      render(<SessionCard session={session} onClick={onClick} />);
      
      fireEvent.keyDown(screen.getByTestId('session-card'), { key: 'Enter' });
      expect(onClick).toHaveBeenCalledWith(session);
    });

    it('calls onClick on Space key', () => {
      const session = createMockSession();
      const onClick = vi.fn();
      render(<SessionCard session={session} onClick={onClick} />);
      
      fireEvent.keyDown(screen.getByTestId('session-card'), { key: ' ' });
      expect(onClick).toHaveBeenCalledWith(session);
    });

    it('does not throw when onClick is not provided', () => {
      const session = createMockSession();
      render(<SessionCard session={session} />);
      
      expect(() => fireEvent.click(screen.getByTestId('session-card'))).not.toThrow();
    });
  });

  describe('accessibility', () => {
    it('has role="button"', () => {
      const session = createMockSession();
      render(<SessionCard session={session} />);
      
      expect(screen.getByRole('button')).toBeInTheDocument();
    });

    it('is focusable with tabIndex', () => {
      const session = createMockSession();
      render(<SessionCard session={session} />);
      
      const card = screen.getByTestId('session-card');
      expect(card.getAttribute('tabIndex')).toBe('0');
    });

    it('has title attribute for full session key', () => {
      const longKey = 'this-is-a-very-long-session-key-that-exceeds-thirty-characters';
      const session = createMockSession({ key: longKey });
      render(<SessionCard session={session} />);
      
      const keyElement = screen.getByTestId('session-key');
      expect(keyElement.getAttribute('title')).toBe(longKey);
    });
  });
});

describe('formatTokenCount', () => {
  it('formats tokens under 1000 as plain numbers', () => {
    expect(formatTokenCount(0)).toBe('0');
    expect(formatTokenCount(500)).toBe('500');
    expect(formatTokenCount(999)).toBe('999');
  });

  it('formats thousands with k suffix', () => {
    expect(formatTokenCount(1000)).toBe('1.0k');
    expect(formatTokenCount(1500)).toBe('1.5k');
    expect(formatTokenCount(45200)).toBe('45.2k');
    expect(formatTokenCount(999999)).toBe('1000.0k');
  });

  it('formats millions with M suffix', () => {
    expect(formatTokenCount(1000000)).toBe('1.0M');
    expect(formatTokenCount(1500000)).toBe('1.5M');
    expect(formatTokenCount(45200000)).toBe('45.2M');
  });
});

describe('formatRelativeTime', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-16T20:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats seconds ago', () => {
    const thirtySecondsAgo = new Date(Date.now() - 30 * 1000).toISOString();
    expect(formatRelativeTime(thirtySecondsAgo)).toBe('30s ago');
  });

  it('formats minutes ago', () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    expect(formatRelativeTime(fiveMinutesAgo)).toBe('5m ago');
  });

  it('formats hours ago', () => {
    const threeHoursAgo = new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString();
    expect(formatRelativeTime(threeHoursAgo)).toBe('3h ago');
  });

  it('formats days ago', () => {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
    expect(formatRelativeTime(twoDaysAgo)).toBe('2d ago');
  });

  it('returns "just now" for future timestamps', () => {
    const futureDate = new Date(Date.now() + 1000).toISOString();
    expect(formatRelativeTime(futureDate)).toBe('just now');
  });

  it('returns "0s ago" for just now', () => {
    const now = new Date().toISOString();
    expect(formatRelativeTime(now)).toBe('0s ago');
  });
});

describe('isRecentlyActive', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-16T20:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns true for < 60 seconds', () => {
    const thirtySecondsAgo = new Date(Date.now() - 30 * 1000).toISOString();
    expect(isRecentlyActive(thirtySecondsAgo)).toBe(true);
  });

  it('returns false for >= 60 seconds', () => {
    const sixtySecondsAgo = new Date(Date.now() - 60 * 1000).toISOString();
    expect(isRecentlyActive(sixtySecondsAgo)).toBe(false);
  });

  it('returns true for 59999ms (boundary)', () => {
    const justUnder = new Date(Date.now() - 59999).toISOString();
    expect(isRecentlyActive(justUnder)).toBe(true);
  });

  it('returns false for 60000ms (boundary)', () => {
    const exactly60k = new Date(Date.now() - 60000).toISOString();
    expect(isRecentlyActive(exactly60k)).toBe(false);
  });
});

describe('truncateText', () => {
  it('returns text unchanged if shorter than maxLength', () => {
    expect(truncateText('hello', 10)).toBe('hello');
    expect(truncateText('hello', 5)).toBe('hello');
  });

  it('truncates with ellipsis if longer than maxLength', () => {
    expect(truncateText('hello world', 8)).toBe('hello w…');
    expect(truncateText('hello world', 5)).toBe('hell…');
  });

  it('handles empty string', () => {
    expect(truncateText('', 10)).toBe('');
  });

  it('handles maxLength of 1', () => {
    expect(truncateText('hello', 1)).toBe('…');
  });

  it('truncates to exactly maxLength including ellipsis', () => {
    const result = truncateText('abcdefghij', 5);
    expect(result).toHaveLength(5);
    expect(result).toBe('abcd…');
  });
});

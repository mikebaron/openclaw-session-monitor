import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { type Session } from '@/types/session';
import {
  isStalled,
  isExcludedModel,
  getStallDuration,
  partitionSessions,
  DEFAULT_STALL_THRESHOLD_MINUTES,
  EXCLUDED_MODELS,
} from './stallDetection';

/**
 * Create a mock session with custom updatedAt and model
 */
function createMockSession(overrides: Partial<Session> = {}): Session {
  return {
    key: 'test-key-abc123',
    sessionId: 'session-001',
    model: 'claude-sonnet-4-5',
    totalTokens: 15000,
    inputTokens: 10000,
    outputTokens: 5000,
    updatedAt: new Date().toISOString(),
    contextTokens: 8000,
    abortedLastRun: false,
    systemSent: true,
    agentName: 'main',
    ...overrides,
  };
}

/**
 * Get ISO string for a time X minutes ago
 */
function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * 60 * 1000).toISOString();
}

describe('stallDetection', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-02-16T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('DEFAULT_STALL_THRESHOLD_MINUTES', () => {
    it('should be 5 minutes', () => {
      expect(DEFAULT_STALL_THRESHOLD_MINUTES).toBe(5);
    });
  });

  describe('EXCLUDED_MODELS', () => {
    it('should include llama', () => {
      expect(EXCLUDED_MODELS).toContain('llama');
    });
  });

  describe('isExcludedModel', () => {
    it('should return true for llama model', () => {
      expect(isExcludedModel('llama')).toBe(true);
    });

    it('should return true for llama-7b model', () => {
      expect(isExcludedModel('llama-7b')).toBe(true);
    });

    it('should return true for meta-llama-3 model', () => {
      expect(isExcludedModel('meta-llama-3')).toBe(true);
    });

    it('should be case-insensitive', () => {
      expect(isExcludedModel('LLAMA')).toBe(true);
      expect(isExcludedModel('Llama')).toBe(true);
      expect(isExcludedModel('LLaMA')).toBe(true);
    });

    it('should return false for claude model', () => {
      expect(isExcludedModel('claude-sonnet-4-5')).toBe(false);
    });

    it('should return false for gpt model', () => {
      expect(isExcludedModel('gpt-5.2-codex')).toBe(false);
    });

    it('should return false for empty string', () => {
      expect(isExcludedModel('')).toBe(false);
    });
  });

  describe('isStalled', () => {
    it('should return false for recently updated session', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(1), // 1 minute ago
      });
      expect(isStalled(session)).toBe(false);
    });

    it('should return false for session updated exactly at threshold', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(5), // exactly 5 minutes ago
      });
      expect(isStalled(session)).toBe(false);
    });

    it('should return true for session updated more than threshold ago', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(6), // 6 minutes ago
      });
      expect(isStalled(session)).toBe(true);
    });

    it('should return true for session updated 10 minutes ago', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(10),
      });
      expect(isStalled(session)).toBe(true);
    });

    it('should return false for llama model regardless of time', () => {
      const session = createMockSession({
        model: 'llama-7b',
        updatedAt: minutesAgo(60), // 1 hour ago
      });
      expect(isStalled(session)).toBe(false);
    });

    it('should return false for llama variant models', () => {
      const session = createMockSession({
        model: 'meta-llama-3-70b-instruct',
        updatedAt: minutesAgo(60),
      });
      expect(isStalled(session)).toBe(false);
    });

    it('should use custom threshold when provided', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(3), // 3 minutes ago
      });
      // With default 5 min threshold, not stalled
      expect(isStalled(session, 5)).toBe(false);
      // With 2 min threshold, stalled
      expect(isStalled(session, 2)).toBe(true);
    });

    it('should handle zero threshold', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(0.1), // 6 seconds ago
      });
      expect(isStalled(session, 0)).toBe(true);
    });

    it('should handle negative threshold (edge case)', () => {
      const session = createMockSession({
        updatedAt: new Date().toISOString(), // just now
      });
      // Any session is stalled with negative threshold
      expect(isStalled(session, -1)).toBe(true);
    });

    it('should return false for future timestamp (invalid data)', () => {
      const session = createMockSession({
        updatedAt: new Date(Date.now() + 60000).toISOString(), // 1 min in future
      });
      expect(isStalled(session)).toBe(false);
    });
  });

  describe('getStallDuration', () => {
    it('should return 0 for recently updated session', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(0.5), // 30 seconds ago
      });
      expect(getStallDuration(session)).toBe(0);
    });

    it('should return minutes since last update', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(10),
      });
      expect(getStallDuration(session)).toBe(10);
    });

    it('should round down to nearest minute', () => {
      const session = createMockSession({
        updatedAt: minutesAgo(5.9),
      });
      expect(getStallDuration(session)).toBe(5);
    });

    it('should return 0 for future timestamp', () => {
      const session = createMockSession({
        updatedAt: new Date(Date.now() + 60000).toISOString(),
      });
      expect(getStallDuration(session)).toBe(0);
    });
  });

  describe('partitionSessions', () => {
    it('should return empty arrays for empty input', () => {
      const result = partitionSessions([]);
      expect(result.stalledSessions).toEqual([]);
      expect(result.activeSessions).toEqual([]);
    });

    it('should partition sessions correctly', () => {
      const stalledSession1 = createMockSession({
        sessionId: 'stalled-1',
        updatedAt: minutesAgo(10),
      });
      const stalledSession2 = createMockSession({
        sessionId: 'stalled-2',
        updatedAt: minutesAgo(15),
      });
      const activeSession1 = createMockSession({
        sessionId: 'active-1',
        updatedAt: minutesAgo(1),
      });
      const activeSession2 = createMockSession({
        sessionId: 'active-2',
        updatedAt: minutesAgo(3),
      });

      const result = partitionSessions([
        stalledSession1,
        activeSession1,
        stalledSession2,
        activeSession2,
      ]);

      expect(result.stalledSessions).toHaveLength(2);
      expect(result.activeSessions).toHaveLength(2);
      expect(result.stalledSessions.map(s => s.sessionId)).toEqual(['stalled-1', 'stalled-2']);
      expect(result.activeSessions.map(s => s.sessionId)).toEqual(['active-1', 'active-2']);
    });

    it('should put all sessions in active when none are stalled', () => {
      const sessions = [
        createMockSession({ sessionId: '1', updatedAt: minutesAgo(1) }),
        createMockSession({ sessionId: '2', updatedAt: minutesAgo(2) }),
      ];

      const result = partitionSessions(sessions);

      expect(result.stalledSessions).toHaveLength(0);
      expect(result.activeSessions).toHaveLength(2);
    });

    it('should put all sessions in stalled when all are stalled', () => {
      const sessions = [
        createMockSession({ sessionId: '1', updatedAt: minutesAgo(10) }),
        createMockSession({ sessionId: '2', updatedAt: minutesAgo(20) }),
      ];

      const result = partitionSessions(sessions);

      expect(result.stalledSessions).toHaveLength(2);
      expect(result.activeSessions).toHaveLength(0);
    });

    it('should use custom threshold when provided', () => {
      const sessions = [
        createMockSession({ sessionId: '1', updatedAt: minutesAgo(3) }),
        createMockSession({ sessionId: '2', updatedAt: minutesAgo(5) }),
      ];

      // With 2 minute threshold, both are stalled
      const result = partitionSessions(sessions, 2);

      expect(result.stalledSessions).toHaveLength(2);
      expect(result.activeSessions).toHaveLength(0);
    });

    it('should not consider llama sessions as stalled', () => {
      const llamaSession = createMockSession({
        sessionId: 'llama-session',
        model: 'llama-70b',
        updatedAt: minutesAgo(60),
      });
      const stalledSession = createMockSession({
        sessionId: 'stalled-session',
        model: 'claude-sonnet-4-5',
        updatedAt: minutesAgo(10),
      });

      const result = partitionSessions([llamaSession, stalledSession]);

      expect(result.stalledSessions).toHaveLength(1);
      expect(result.stalledSessions[0].sessionId).toBe('stalled-session');
      expect(result.activeSessions).toHaveLength(1);
      expect(result.activeSessions[0].sessionId).toBe('llama-session');
    });

    it('should preserve order within each partition', () => {
      const sessions = [
        createMockSession({ sessionId: 'a', updatedAt: minutesAgo(10) }),
        createMockSession({ sessionId: 'b', updatedAt: minutesAgo(1) }),
        createMockSession({ sessionId: 'c', updatedAt: minutesAgo(15) }),
        createMockSession({ sessionId: 'd', updatedAt: minutesAgo(2) }),
      ];

      const result = partitionSessions(sessions);

      expect(result.stalledSessions.map(s => s.sessionId)).toEqual(['a', 'c']);
      expect(result.activeSessions.map(s => s.sessionId)).toEqual(['b', 'd']);
    });
  });
});

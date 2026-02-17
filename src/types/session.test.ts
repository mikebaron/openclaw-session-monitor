import { describe, it, expect } from 'vitest';
import {
  type Session,
  type Message,
  type ToolCall,
  type TokenUsage,
  type SessionListResponse,
  isSession,
  isMessage,
  isToolCall,
  isTokenUsage,
  isSessionListResponse,
} from './session';

describe('Session Types', () => {
  // Valid test data
  const validTokenUsage: TokenUsage = {
    inputTokens: 100,
    outputTokens: 50,
    totalTokens: 150,
  };

  const validToolCall: ToolCall = {
    id: 'tool_123',
    name: 'read_file',
    arguments: '{"path": "/test.txt"}',
  };

  const validMessage: Message = {
    role: 'assistant',
    content: 'Hello, how can I help?',
    timestamp: '2026-02-16T20:00:00Z',
    usage: validTokenUsage,
  };

  const validSession: Session = {
    key: 'session_abc123',
    sessionId: 'my-session',
    model: 'sonnet',
    totalTokens: 1500,
    inputTokens: 1000,
    outputTokens: 500,
    updatedAt: '2026-02-16T20:00:00Z',
    contextTokens: 1200,
    abortedLastRun: false,
    systemSent: true,
    agentName: 'main',
  };

  const validSessionListResponse: SessionListResponse = {
    sessions: [validSession],
    count: 1,
    timestamp: '2026-02-16T20:00:00Z',
  };

  describe('isTokenUsage', () => {
    it('returns true for valid TokenUsage', () => {
      expect(isTokenUsage(validTokenUsage)).toBe(true);
    });

    it('returns false for null', () => {
      expect(isTokenUsage(null)).toBe(false);
    });

    it('returns false for undefined', () => {
      expect(isTokenUsage(undefined)).toBe(false);
    });

    it('returns false for primitive values', () => {
      expect(isTokenUsage('string')).toBe(false);
      expect(isTokenUsage(123)).toBe(false);
      expect(isTokenUsage(true)).toBe(false);
    });

    it('returns false for missing required fields', () => {
      expect(isTokenUsage({ inputTokens: 100 })).toBe(false);
      expect(isTokenUsage({ inputTokens: 100, outputTokens: 50 })).toBe(false);
    });

    it('returns false for wrong types', () => {
      expect(isTokenUsage({
        inputTokens: '100',
        outputTokens: 50,
        totalTokens: 150,
      })).toBe(false);
    });
  });

  describe('isToolCall', () => {
    it('returns true for valid ToolCall with string arguments', () => {
      expect(isToolCall(validToolCall)).toBe(true);
    });

    it('returns true for valid ToolCall with object arguments', () => {
      expect(isToolCall({
        id: 'tool_456',
        name: 'write_file',
        arguments: { path: '/test.txt', content: 'hello' },
      })).toBe(true);
    });

    it('returns true for ToolCall with optional fields', () => {
      expect(isToolCall({
        ...validToolCall,
        result: 'File contents here',
        timestamp: '2026-02-16T20:00:00Z',
        duration: 150,
        success: true,
      })).toBe(true);
    });

    it('returns false for null', () => {
      expect(isToolCall(null)).toBe(false);
    });

    it('returns false for missing required fields', () => {
      expect(isToolCall({ id: 'tool_123' })).toBe(false);
      expect(isToolCall({ id: 'tool_123', name: 'read_file' })).toBe(false);
    });

    it('returns false for wrong types', () => {
      expect(isToolCall({
        id: 123,
        name: 'read_file',
        arguments: '{}',
      })).toBe(false);
    });
  });

  describe('isMessage', () => {
    it('returns true for valid Message', () => {
      expect(isMessage(validMessage)).toBe(true);
    });

    it('returns true for all valid roles', () => {
      const roles = ['user', 'assistant', 'system', 'tool'] as const;
      roles.forEach(role => {
        expect(isMessage({ role, content: 'test' })).toBe(true);
      });
    });

    it('returns true for minimal valid Message', () => {
      expect(isMessage({ role: 'user', content: 'Hello' })).toBe(true);
    });

    it('returns false for null', () => {
      expect(isMessage(null)).toBe(false);
    });

    it('returns false for invalid role', () => {
      expect(isMessage({ role: 'invalid', content: 'test' })).toBe(false);
    });

    it('returns false for missing content', () => {
      expect(isMessage({ role: 'user' })).toBe(false);
    });

    it('returns false for wrong types', () => {
      expect(isMessage({ role: 123, content: 'test' })).toBe(false);
      expect(isMessage({ role: 'user', content: 123 })).toBe(false);
    });
  });

  describe('isSession', () => {
    it('returns true for valid Session', () => {
      expect(isSession(validSession)).toBe(true);
    });

    it('returns true for Session with optional fields', () => {
      const sessionWithOptional: Session = {
        ...validSession,
        messages: [validMessage],
        createdAt: '2026-02-16T19:00:00Z',
        status: 'active',
        costUsd: 0.05,
        title: 'Test Session',
        parentSessionId: 'parent_123',
      };
      expect(isSession(sessionWithOptional)).toBe(true);
    });

    it('returns false for null', () => {
      expect(isSession(null)).toBe(false);
    });

    it('returns false for missing required fields', () => {
      const incomplete = { ...validSession };
      delete (incomplete as Record<string, unknown>).key;
      expect(isSession(incomplete)).toBe(false);
    });

    it('returns false for wrong types', () => {
      expect(isSession({
        ...validSession,
        totalTokens: '1500',
      })).toBe(false);

      expect(isSession({
        ...validSession,
        abortedLastRun: 'false',
      })).toBe(false);
    });

    it('returns false for missing agentName', () => {
      const sessionWithoutAgent = { ...validSession };
      delete (sessionWithoutAgent as Record<string, unknown>).agentName;
      expect(isSession(sessionWithoutAgent)).toBe(false);
    });

    it('returns false for wrong agentName type', () => {
      expect(isSession({
        ...validSession,
        agentName: 123,
      })).toBe(false);
    });

    it('returns false for empty object', () => {
      expect(isSession({})).toBe(false);
    });
  });

  describe('isSessionListResponse', () => {
    it('returns true for valid SessionListResponse', () => {
      expect(isSessionListResponse(validSessionListResponse)).toBe(true);
    });

    it('returns true for empty sessions array', () => {
      expect(isSessionListResponse({
        sessions: [],
        count: 0,
      })).toBe(true);
    });

    it('returns true for multiple sessions', () => {
      const multipleSessionResponse: SessionListResponse = {
        sessions: [
          validSession,
          { ...validSession, key: 'session_xyz', sessionId: 'other-session' },
        ],
        count: 2,
      };
      expect(isSessionListResponse(multipleSessionResponse)).toBe(true);
    });

    it('returns false for null', () => {
      expect(isSessionListResponse(null)).toBe(false);
    });

    it('returns false for missing sessions array', () => {
      expect(isSessionListResponse({ count: 0 })).toBe(false);
    });

    it('returns false for missing count', () => {
      expect(isSessionListResponse({ sessions: [] })).toBe(false);
    });

    it('returns false if sessions array contains invalid sessions', () => {
      expect(isSessionListResponse({
        sessions: [{ invalid: 'session' }],
        count: 1,
      })).toBe(false);
    });

    it('returns false for non-array sessions', () => {
      expect(isSessionListResponse({
        sessions: 'not an array',
        count: 0,
      })).toBe(false);
    });
  });
});

// Test that types are properly exported and usable
describe('Type exports', () => {
  it('Session type can be used', () => {
    const session: Session = {
      key: 'test',
      sessionId: 'test-session',
      model: 'opus',
      totalTokens: 100,
      inputTokens: 60,
      outputTokens: 40,
      updatedAt: '2026-02-16T20:00:00Z',
      contextTokens: 80,
      abortedLastRun: false,
      systemSent: true,
      agentName: 'main',
    };
    expect(session.key).toBe('test');
  });

  it('Message type can be used', () => {
    const message: Message = {
      role: 'user',
      content: 'Hello',
    };
    expect(message.role).toBe('user');
  });

  it('ToolCall type can be used', () => {
    const toolCall: ToolCall = {
      id: 'tc_1',
      name: 'exec',
      arguments: '{}',
    };
    expect(toolCall.name).toBe('exec');
  });

  it('TokenUsage type can be used', () => {
    const usage: TokenUsage = {
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
    };
    expect(usage.totalTokens).toBe(30);
  });

  it('SessionListResponse type can be used', () => {
    const response: SessionListResponse = {
      sessions: [],
      count: 0,
    };
    expect(response.count).toBe(0);
  });
});

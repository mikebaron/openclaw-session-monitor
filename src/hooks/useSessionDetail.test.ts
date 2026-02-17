/**
 * Tests for useSessionDetail hook
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useSessionDetail, isSessionDetailResponse, type SessionDetailResponse } from './useSessionDetail';

// Mock fetch globally
const mockFetch = vi.fn();

describe('useSessionDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Sample session detail for testing
  const mockSessionDetail: SessionDetailResponse = {
    sessionId: 'test-session-123',
    createdAt: '2026-02-16T20:00:00.000Z',
    model: 'claude-sonnet-4-5',
    messageCount: 3,
    agentName: 'main',
    messages: [
      {
        id: 'msg-1',
        role: 'user',
        content: 'Hello, how are you?',
        timestamp: '2026-02-16T20:00:01.000Z',
      },
      {
        id: 'msg-2',
        role: 'assistant',
        content: 'I\'m doing well, thank you!',
        timestamp: '2026-02-16T20:00:02.000Z',
        usage: {
          inputTokens: 10,
          outputTokens: 8,
          totalTokens: 18,
          cost: 0.0005,
        },
      },
      {
        id: 'msg-3',
        role: 'tool',
        content: '{"result": "success"}',
        timestamp: '2026-02-16T20:00:03.000Z',
        toolCallId: 'tc-1',
        toolName: 'exec',
      },
    ],
  };

  describe('hook export and return shape', () => {
    it('should be exported from module', () => {
      expect(useSessionDetail).toBeDefined();
      expect(typeof useSessionDetail).toBe('function');
    });

    it('should return correct shape', () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockSessionDetail,
      });

      const { result } = renderHook(() => useSessionDetail('test-session'));

      expect(result.current).toHaveProperty('sessionDetail');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('error');
      expect(result.current).toHaveProperty('refetch');
      expect(typeof result.current.refetch).toBe('function');
    });
  });

  describe('fetching behavior', () => {
    it('should start in loading state', () => {
      mockFetch.mockImplementation(() => new Promise(() => {})); // Never resolves

      const { result } = renderHook(() => useSessionDetail('test-session'));

      expect(result.current.isLoading).toBe(true);
      expect(result.current.sessionDetail).toBeNull();
      expect(result.current.error).toBeNull();
    });

    it('should fetch session detail on mount', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockSessionDetail,
      });

      const { result } = renderHook(() => useSessionDetail('test-session-123'));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockFetch).toHaveBeenCalledTimes(1);
      expect(mockFetch).toHaveBeenCalledWith('/api/sessions/test-session-123');
      expect(result.current.sessionDetail).toEqual(mockSessionDetail);
      expect(result.current.error).toBeNull();
    });

    it('should encode sessionId in URL', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockSessionDetail,
      });

      renderHook(() => useSessionDetail('session/with/slashes'));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/sessions/session%2Fwith%2Fslashes');
    });

    it('should not fetch when sessionId is null', () => {
      const { result } = renderHook(() => useSessionDetail(null));

      expect(mockFetch).not.toHaveBeenCalled();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.sessionDetail).toBeNull();
      expect(result.current.error).toBeNull();
    });
  });

  describe('error handling', () => {
    it('should handle HTTP error response', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      });

      const { result } = renderHook(() => useSessionDetail('test-session'));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBeInstanceOf(Error);
      expect(result.current.error?.message).toContain('500');
      expect(result.current.sessionDetail).toBeNull();
    });

    it('should handle 404 not found', async () => {
      mockFetch.mockResolvedValue({
        ok: false,
        status: 404,
        statusText: 'Not Found',
      });

      const { result } = renderHook(() => useSessionDetail('missing-session'));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBeInstanceOf(Error);
      expect(result.current.error?.message).toContain('Session not found');
      expect(result.current.error?.message).toContain('missing-session');
    });

    it('should handle network error', async () => {
      mockFetch.mockRejectedValue(new Error('Network failure'));

      const { result } = renderHook(() => useSessionDetail('test-session'));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBeInstanceOf(Error);
      expect(result.current.error?.message).toBe('Network failure');
    });

    it('should handle invalid response format', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => ({ invalid: 'data' }),
      });

      const { result } = renderHook(() => useSessionDetail('test-session'));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBeInstanceOf(Error);
      expect(result.current.error?.message).toContain('Invalid session detail format');
    });
  });

  describe('refetch function', () => {
    it('should allow manual refetch', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockSessionDetail,
      });

      const { result } = renderHook(() => useSessionDetail('test-session'));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockFetch).toHaveBeenCalledTimes(1);

      // Trigger manual refetch
      await act(async () => {
        await result.current.refetch();
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should clear error on successful refetch', async () => {
      // First fetch fails
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useSessionDetail('test-session'));

      await waitFor(() => {
        expect(result.current.error).not.toBeNull();
      });

      // Second fetch succeeds
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: async () => mockSessionDetail,
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.error).toBeNull();
      expect(result.current.sessionDetail).toEqual(mockSessionDetail);
    });
  });

  describe('sessionId changes', () => {
    it('should refetch when sessionId changes', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockSessionDetail,
      });

      const { result, rerender } = renderHook(
        ({ sessionId }) => useSessionDetail(sessionId),
        { initialProps: { sessionId: 'session-1' } }
      );

      await waitFor(() => {
        expect(result.current.sessionDetail).not.toBeNull();
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/sessions/session-1');

      // Change sessionId
      rerender({ sessionId: 'session-2' });

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith('/api/sessions/session-2');
      });
    });

    it('should clear data when sessionId changes to null', async () => {
      mockFetch.mockResolvedValue({
        ok: true,
        json: async () => mockSessionDetail,
      });

      const { result, rerender } = renderHook(
        ({ sessionId }) => useSessionDetail(sessionId),
        { initialProps: { sessionId: 'session-1' as string | null } }
      );

      await waitFor(() => {
        expect(result.current.sessionDetail).not.toBeNull();
      });

      // Change to null
      rerender({ sessionId: null });

      expect(result.current.sessionDetail).toBeNull();
      expect(result.current.isLoading).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });
});

describe('isSessionDetailResponse type guard', () => {
  it('should return true for valid session detail', () => {
    const valid = {
      sessionId: 'test',
      createdAt: '2026-02-16T20:00:00.000Z',
      model: 'claude-sonnet-4-5',
      messageCount: 0,
      messages: [],
      agentName: 'main',
    };
    expect(isSessionDetailResponse(valid)).toBe(true);
  });

  it('should return true for session detail with messages', () => {
    const valid = {
      sessionId: 'test',
      createdAt: '2026-02-16T20:00:00.000Z',
      model: 'claude-sonnet-4-5',
      messageCount: 1,
      agentName: 'feature-dev_developer',
      messages: [
        {
          id: 'msg-1',
          role: 'user',
          content: 'Hello',
          timestamp: '2026-02-16T20:00:01.000Z',
        },
      ],
    };
    expect(isSessionDetailResponse(valid)).toBe(true);
  });

  it('should return false for null', () => {
    expect(isSessionDetailResponse(null)).toBe(false);
  });

  it('should return false for undefined', () => {
    expect(isSessionDetailResponse(undefined)).toBe(false);
  });

  it('should return false for missing sessionId', () => {
    const invalid = {
      createdAt: '2026-02-16T20:00:00.000Z',
      model: 'claude-sonnet-4-5',
      messageCount: 0,
      messages: [],
      agentName: 'main',
    };
    expect(isSessionDetailResponse(invalid)).toBe(false);
  });

  it('should return false for missing model', () => {
    const invalid = {
      sessionId: 'test',
      createdAt: '2026-02-16T20:00:00.000Z',
      messageCount: 0,
      messages: [],
      agentName: 'main',
    };
    expect(isSessionDetailResponse(invalid)).toBe(false);
  });

  it('should return false for missing agentName', () => {
    const invalid = {
      sessionId: 'test',
      createdAt: '2026-02-16T20:00:00.000Z',
      model: 'claude-sonnet-4-5',
      messageCount: 0,
      messages: [],
    };
    expect(isSessionDetailResponse(invalid)).toBe(false);
  });

  it('should return false for non-array messages', () => {
    const invalid = {
      sessionId: 'test',
      createdAt: '2026-02-16T20:00:00.000Z',
      model: 'claude-sonnet-4-5',
      messageCount: 0,
      messages: 'not-an-array',
      agentName: 'main',
    };
    expect(isSessionDetailResponse(invalid)).toBe(false);
  });

  it('should return false for non-number messageCount', () => {
    const invalid = {
      sessionId: 'test',
      createdAt: '2026-02-16T20:00:00.000Z',
      model: 'claude-sonnet-4-5',
      messageCount: 'zero',
      messages: [],
      agentName: 'main',
    };
    expect(isSessionDetailResponse(invalid)).toBe(false);
  });
});

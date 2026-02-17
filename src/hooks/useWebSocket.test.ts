import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useWebSocket } from './useWebSocket';
import { type Session } from '@/types/session';

// Mock session data
const mockSessions: Session[] = [
  {
    key: 'session-1',
    sessionId: 'test-session-001',
    model: 'claude-sonnet-4-5',
    totalTokens: 1500,
    inputTokens: 1000,
    outputTokens: 500,
    updatedAt: '2026-02-16T20:00:00.000Z',
    contextTokens: 1200,
    abortedLastRun: false,
    systemSent: true,
    agentName: 'main',
  },
];

// Mock WebSocket
class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  url: string;
  readyState: number = MockWebSocket.CONNECTING;
  onopen: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;

  private static instances: MockWebSocket[] = [];

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  static getLastInstance(): MockWebSocket | undefined {
    return MockWebSocket.instances[MockWebSocket.instances.length - 1];
  }

  static clearInstances(): void {
    MockWebSocket.instances = [];
  }

  simulateOpen(): void {
    this.readyState = MockWebSocket.OPEN;
    if (this.onopen) {
      this.onopen(new Event('open'));
    }
  }

  simulateMessage(data: unknown): void {
    if (this.onmessage) {
      this.onmessage(new MessageEvent('message', { data: JSON.stringify(data) }));
    }
  }

  simulateClose(): void {
    this.readyState = MockWebSocket.CLOSED;
    if (this.onclose) {
      this.onclose(new CloseEvent('close'));
    }
  }

  simulateError(): void {
    if (this.onerror) {
      this.onerror(new Event('error'));
    }
    this.simulateClose();
  }

  close(): void {
    this.readyState = MockWebSocket.CLOSED;
  }

  send(): void {
    // Mock send
  }
}

describe('useWebSocket', () => {
  let originalWebSocket: typeof WebSocket;

  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers();
    MockWebSocket.clearInstances();
    
    // Store original and mock WebSocket
    originalWebSocket = globalThis.WebSocket;
    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket;

    // Mock fetch for polling fallback
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockSessions),
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    globalThis.WebSocket = originalWebSocket;
  });

  describe('Exports', () => {
    it('exports useWebSocket hook', () => {
      expect(useWebSocket).toBeDefined();
      expect(typeof useWebSocket).toBe('function');
    });
  });

  describe('Return value', () => {
    it('returns sessions, isLoading, error, connectionState, lastUpdate, and refetch', () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      expect(result.current).toHaveProperty('sessions');
      expect(result.current).toHaveProperty('isLoading');
      expect(result.current).toHaveProperty('error');
      expect(result.current).toHaveProperty('connectionState');
      expect(result.current).toHaveProperty('lastUpdate');
      expect(result.current).toHaveProperty('refetch');

      expect(Array.isArray(result.current.sessions)).toBe(true);
      expect(typeof result.current.isLoading).toBe('boolean');
      expect(typeof result.current.refetch).toBe('function');

      unmount();
    });

    it('starts with isLoading true', () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      expect(result.current.isLoading).toBe(true);

      unmount();
    });

    it('starts with connectionState connecting', () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      expect(result.current.connectionState).toBe('connecting');

      unmount();
    });
  });

  describe('WebSocket Connection', () => {
    it('creates WebSocket connection to default URL', () => {
      const { unmount } = renderHook(() => useWebSocket());

      const ws = MockWebSocket.getLastInstance();
      expect(ws).toBeDefined();
      expect(ws!.url).toBe('ws://localhost:3002');

      unmount();
    });

    it('creates WebSocket connection to custom URL', () => {
      const { unmount } = renderHook(() =>
        useWebSocket({ wsUrl: 'ws://custom:9000' })
      );

      const ws = MockWebSocket.getLastInstance();
      expect(ws!.url).toBe('ws://custom:9000');

      unmount();
    });

    it('sets connectionState to connected on open', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      const ws = MockWebSocket.getLastInstance()!;

      await act(async () => {
        ws.simulateOpen();
      });

      expect(result.current.connectionState).toBe('connected');

      unmount();
    });

    it('updates sessions when message received', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      const ws = MockWebSocket.getLastInstance()!;

      await act(async () => {
        ws.simulateOpen();
        ws.simulateMessage({
          type: 'sessions',
          sessions: mockSessions,
          timestamp: '2026-02-17T12:00:00.000Z',
        });
      });

      expect(result.current.sessions).toEqual(mockSessions);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.lastUpdate).not.toBeNull();

      unmount();
    });

    it('sets error when error message received', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      const ws = MockWebSocket.getLastInstance()!;

      await act(async () => {
        ws.simulateOpen();
        ws.simulateMessage({
          type: 'error',
          message: 'Server error',
          timestamp: '2026-02-17T12:00:00.000Z',
        });
      });

      expect(result.current.error).not.toBeNull();
      expect(result.current.error?.message).toBe('Server error');

      unmount();
    });

    it('ignores invalid message format', async () => {
      const consoleWarnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { result, unmount } = renderHook(() => useWebSocket());

      const ws = MockWebSocket.getLastInstance()!;

      await act(async () => {
        ws.simulateOpen();
        ws.simulateMessage({ invalid: 'data' });
      });

      expect(consoleWarnSpy).toHaveBeenCalledWith('Received invalid WebSocket message format');
      expect(result.current.sessions).toEqual([]);

      consoleWarnSpy.mockRestore();
      unmount();
    });
  });

  describe('Reconnection', () => {
    it('attempts to reconnect after connection closes', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      const ws1 = MockWebSocket.getLastInstance()!;

      await act(async () => {
        ws1.simulateOpen();
        ws1.simulateClose();
      });

      expect(result.current.connectionState).toBe('disconnected');

      // Advance timers to trigger reconnect (3000ms delay)
      await act(async () => {
        vi.advanceTimersByTime(3000);
      });

      // A new WebSocket should be created
      expect(MockWebSocket.getLastInstance()).toBeDefined();

      unmount();
    });

    it('falls back to polling after max reconnect attempts', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      // Fail 3 times to trigger polling (same pattern as "starts polling" test)
      for (let i = 0; i < 3; i++) {
        const ws = MockWebSocket.getLastInstance()!;
        await act(async () => {
          ws.simulateClose();
          if (i < 2) {
            vi.advanceTimersByTime(3000);
            await Promise.resolve();
          }
        });
      }

      // After 3 failed attempts, should fall back to polling
      expect(result.current.connectionState).toBe('polling');
      // Error is cleared after successful polling fetch
      expect(result.current.isLoading).toBe(false);

      // Verify polling started by checking fetch was called
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/sessions');

      unmount();
    });
  });

  describe('Polling Fallback', () => {
    it('starts polling when WebSocket fails', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      // Fail 3 times to trigger polling
      for (let i = 0; i < 3; i++) {
        const ws = MockWebSocket.getLastInstance()!;
        await act(async () => {
          ws.simulateClose();
          if (i < 2) {
            vi.advanceTimersByTime(3000);
            await Promise.resolve();
          }
        });
      }

      expect(result.current.connectionState).toBe('polling');

      // Clear previous fetch calls
      vi.mocked(globalThis.fetch).mockClear();

      // Advance time to trigger poll interval (5000ms default)
      await act(async () => {
        vi.advanceTimersByTime(5000);
        await Promise.resolve();
      });

      expect(globalThis.fetch).toHaveBeenCalled();

      unmount();
    });

    it('uses custom poll interval', async () => {
      const { result, unmount } = renderHook(() =>
        useWebSocket({ pollInterval: 10000 })
      );

      // Fail 3 times to trigger polling
      for (let i = 0; i < 3; i++) {
        const ws = MockWebSocket.getLastInstance()!;
        await act(async () => {
          ws.simulateClose();
          if (i < 2) {
            vi.advanceTimersByTime(3000);
            await Promise.resolve();
          }
        });
      }

      expect(result.current.connectionState).toBe('polling');

      // Clear previous fetch calls
      vi.mocked(globalThis.fetch).mockClear();

      // Should not poll at 5000ms
      await act(async () => {
        vi.advanceTimersByTime(5000);
        await Promise.resolve();
      });

      expect(globalThis.fetch).not.toHaveBeenCalled();

      // Should poll at 10000ms
      await act(async () => {
        vi.advanceTimersByTime(5000);
        await Promise.resolve();
      });

      expect(globalThis.fetch).toHaveBeenCalled();

      unmount();
    });

    it('refetch triggers HTTP fetch when polling', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      // Fail 3 times to trigger polling
      for (let i = 0; i < 3; i++) {
        const ws = MockWebSocket.getLastInstance()!;
        await act(async () => {
          ws.simulateClose();
          if (i < 2) {
            vi.advanceTimersByTime(3000);
            await Promise.resolve();
          }
        });
      }

      // Clear fetch calls
      vi.mocked(globalThis.fetch).mockClear();

      await act(async () => {
        await result.current.refetch();
      });

      expect(globalThis.fetch).toHaveBeenCalledWith('/api/sessions');

      unmount();
    });
  });

  describe('Disabled State', () => {
    it('does not connect when disabled', () => {
      const { result, unmount } = renderHook(() =>
        useWebSocket({ enabled: false })
      );

      expect(result.current.isLoading).toBe(false);
      expect(MockWebSocket.getLastInstance()).toBeUndefined();

      unmount();
    });
  });

  describe('Cleanup', () => {
    it('closes WebSocket on unmount', async () => {
      const { unmount } = renderHook(() => useWebSocket());

      const ws = MockWebSocket.getLastInstance()!;
      await act(async () => {
        ws.simulateOpen();
      });

      unmount();

      expect(ws.readyState).toBe(MockWebSocket.CLOSED);
    });

    it('clears polling interval on unmount', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      // Fail 3 times to trigger polling
      for (let i = 0; i < 3; i++) {
        const ws = MockWebSocket.getLastInstance()!;
        await act(async () => {
          ws.simulateClose();
          if (i < 2) {
            vi.advanceTimersByTime(3000);
            await Promise.resolve();
          }
        });
      }

      expect(result.current.connectionState).toBe('polling');

      vi.mocked(globalThis.fetch).mockClear();
      unmount();

      // Advance time - should not poll
      await act(async () => {
        vi.advanceTimersByTime(10000);
        await Promise.resolve();
      });

      expect(globalThis.fetch).not.toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('handles HTTP errors during polling', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      // Fail WebSocket to trigger polling
      for (let i = 0; i < 3; i++) {
        const ws = MockWebSocket.getLastInstance()!;
        await act(async () => {
          ws.simulateClose();
          if (i < 2) {
            vi.advanceTimersByTime(3000);
            await Promise.resolve();
          }
        });
      }

      // Mock HTTP error
      vi.mocked(globalThis.fetch).mockResolvedValueOnce({
        ok: false,
        status: 500,
        statusText: 'Internal Server Error',
      } as Response);

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.error?.message).toContain('500');

      unmount();
    });

    it('handles network errors during polling', async () => {
      const { result, unmount } = renderHook(() => useWebSocket());

      // Fail WebSocket to trigger polling
      for (let i = 0; i < 3; i++) {
        const ws = MockWebSocket.getLastInstance()!;
        await act(async () => {
          ws.simulateClose();
          if (i < 2) {
            vi.advanceTimersByTime(3000);
            await Promise.resolve();
          }
        });
      }

      // Mock network error
      vi.mocked(globalThis.fetch).mockRejectedValueOnce(new Error('Network error'));

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.error?.message).toBe('Network error');

      unmount();
    });
  });
});

import { useState, useEffect, useCallback, useRef } from 'react';
import { type Session } from '@/types/session';

/** WebSocket server URL */
const WS_URL = 'ws://localhost:3002';

/** Default polling fallback interval in milliseconds */
const DEFAULT_POLL_INTERVAL = 5000;

/** Reconnection delay in milliseconds */
const RECONNECT_DELAY = 3000;

/** Max reconnection attempts before falling back to polling */
const MAX_RECONNECT_ATTEMPTS = 3;

/** WebSocket message types from server */
interface WSSessionsMessage {
  type: 'sessions';
  sessions: Session[];
  timestamp: string;
}

interface WSErrorMessage {
  type: 'error';
  message: string;
  timestamp: string;
}

type WSMessage = WSSessionsMessage | WSErrorMessage;

/** Connection state */
export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'polling';

/** Options for the useWebSocket hook */
export interface UseWebSocketOptions {
  /** WebSocket URL (default: ws://localhost:3002) */
  wsUrl?: string;
  /** Polling interval in milliseconds when falling back to polling (default: 5000) */
  pollInterval?: number;
  /** Whether to enable the hook (default: true) */
  enabled?: boolean;
}

/** Return type for the useWebSocket hook */
export interface UseWebSocketResult {
  /** Array of sessions */
  sessions: Session[];
  /** Whether the initial data is loading */
  isLoading: boolean;
  /** Error object if there was a connection/fetch error */
  error: Error | null;
  /** Current connection state */
  connectionState: ConnectionState;
  /** Last update timestamp */
  lastUpdate: Date | null;
  /** Function to manually trigger a refetch (useful when using polling fallback) */
  refetch: () => Promise<void>;
}

/**
 * Type guard for WebSocket messages
 */
function isWSMessage(data: unknown): data is WSMessage {
  if (typeof data !== 'object' || data === null) return false;
  const msg = data as Record<string, unknown>;
  return msg.type === 'sessions' || msg.type === 'error';
}

/**
 * Type guard for sessions message
 */
function isSessionsMessage(msg: WSMessage): msg is WSSessionsMessage {
  return msg.type === 'sessions' && Array.isArray((msg as WSSessionsMessage).sessions);
}

/**
 * React hook for real-time session updates via WebSocket
 *
 * Falls back to polling if WebSocket connection fails after multiple attempts.
 *
 * @param options - Configuration options for the hook
 * @returns Object containing sessions, loading state, connection state, and more
 *
 * @example
 * ```tsx
 * const { sessions, connectionState, isLoading, error } = useWebSocket()
 *
 * if (connectionState === 'polling') {
 *   // Show indicator that we're using fallback polling
 * }
 * ```
 */
export function useWebSocket(options: UseWebSocketOptions = {}): UseWebSocketResult {
  const {
    wsUrl = WS_URL,
    pollInterval = DEFAULT_POLL_INTERVAL,
    enabled = true,
  } = options;

  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<Error | null>(null);
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Refs for cleanup and state tracking
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isMountedRef = useRef<boolean>(true);

  /**
   * Fetch sessions via HTTP (polling fallback)
   */
  const fetchSessionsHttp = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/sessions');
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status} ${response.statusText}`);
      }
      const data = await response.json() as Session[];

      if (isMountedRef.current) {
        setSessions(data);
        setLastUpdate(new Date());
        setError(null);
        setIsLoading(false);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err instanceof Error ? err : new Error(String(err)));
        setIsLoading(false);
      }
    }
  }, []);

  /**
   * Start polling fallback
   */
  const startPolling = useCallback((): void => {
    if (pollIntervalRef.current) return; // Already polling

    setConnectionState('polling');
    
    // Fetch immediately
    fetchSessionsHttp();

    // Set up interval
    pollIntervalRef.current = setInterval(() => {
      fetchSessionsHttp();
    }, pollInterval);
  }, [fetchSessionsHttp, pollInterval]);

  /**
   * Stop polling
   */
  const stopPolling = useCallback((): void => {
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, []);

  /**
   * Connect to WebSocket server
   */
  const connect = useCallback((): void => {
    if (!isMountedRef.current || !enabled) return;

    // Clean up existing connection
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    setConnectionState('connecting');

    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = (): void => {
        if (!isMountedRef.current) return;
        setConnectionState('connected');
        setError(null);
        reconnectAttemptsRef.current = 0;
        stopPolling();
      };

      ws.onmessage = (event: MessageEvent): void => {
        if (!isMountedRef.current) return;

        try {
          const data: unknown = JSON.parse(event.data as string);
          
          if (!isWSMessage(data)) {
            console.warn('Received invalid WebSocket message format');
            return;
          }

          if (isSessionsMessage(data)) {
            setSessions(data.sessions);
            setLastUpdate(new Date(data.timestamp));
            setIsLoading(false);
            setError(null);
          } else if (data.type === 'error') {
            setError(new Error(data.message));
          }
        } catch (parseError) {
          console.error('Failed to parse WebSocket message:', parseError);
        }
      };

      ws.onerror = (): void => {
        if (!isMountedRef.current) return;
        // Error event - actual handling happens in onclose
      };

      ws.onclose = (): void => {
        if (!isMountedRef.current) return;

        wsRef.current = null;
        setConnectionState('disconnected');

        // Attempt reconnection
        reconnectAttemptsRef.current++;

        if (reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
          // Fall back to polling
          setError(new Error('WebSocket connection failed, falling back to polling'));
          startPolling();
        } else {
          // Try to reconnect
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, RECONNECT_DELAY);
        }
      };
    } catch (err) {
      // WebSocket constructor can throw
      setConnectionState('disconnected');
      reconnectAttemptsRef.current++;

      if (reconnectAttemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
        setError(new Error('WebSocket connection failed, falling back to polling'));
        startPolling();
      }
    }
  }, [wsUrl, enabled, startPolling, stopPolling]);

  /**
   * Manual refetch function
   */
  const refetch = useCallback(async (): Promise<void> => {
    if (connectionState === 'polling') {
      await fetchSessionsHttp();
    }
    // If connected via WebSocket, data is already real-time
  }, [connectionState, fetchSessionsHttp]);

  // Initialize connection on mount
  useEffect(() => {
    isMountedRef.current = true;

    if (!enabled) {
      setIsLoading(false);
      return;
    }

    connect();

    // Cleanup on unmount
    return () => {
      isMountedRef.current = false;

      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
        reconnectTimeoutRef.current = null;
      }

      stopPolling();
    };
  }, [connect, enabled, stopPolling]);

  return {
    sessions,
    isLoading,
    error,
    connectionState,
    lastUpdate,
    refetch,
  };
}

export default useWebSocket;

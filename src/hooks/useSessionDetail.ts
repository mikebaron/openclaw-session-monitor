import { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Parsed message from session detail
 */
export interface ParsedMessage {
  id: string;
  role: 'user' | 'assistant' | 'tool' | 'system';
  content: string;
  timestamp: string;
  toolCalls?: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }>;
  toolCallId?: string;
  toolName?: string;
  isError?: boolean;
  usage?: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cost?: number;
  };
}

/**
 * Session detail response from the API
 */
export interface SessionDetailResponse {
  sessionId: string;
  createdAt: string;
  model: string;
  messages: ParsedMessage[];
  messageCount: number;
  agentName: string;
}

/**
 * Type guard for SessionDetailResponse
 */
export function isSessionDetailResponse(value: unknown): value is SessionDetailResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.sessionId === 'string' &&
    typeof obj.createdAt === 'string' &&
    typeof obj.model === 'string' &&
    Array.isArray(obj.messages) &&
    typeof obj.messageCount === 'number' &&
    typeof obj.agentName === 'string'
  );
}

/** Return type for the useSessionDetail hook */
export interface UseSessionDetailResult {
  /** Session detail data */
  sessionDetail: SessionDetailResponse | null;
  /** Whether the fetch is in progress */
  isLoading: boolean;
  /** Error object if fetch failed */
  error: Error | null;
  /** Function to manually trigger a refetch */
  refetch: () => Promise<void>;
}

/**
 * React hook for fetching session detail data
 *
 * @param sessionId - The session ID to fetch details for (null to skip fetching)
 * @returns Object containing session detail, loading state, error state, and refetch function
 *
 * @example
 * ```tsx
 * const { sessionDetail, isLoading, error } = useSessionDetail('session-123')
 * ```
 */
export function useSessionDetail(sessionId: string | null): UseSessionDetailResult {
  const [sessionDetail, setSessionDetail] = useState<SessionDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<Error | null>(null);

  // Track mounted state to avoid state updates after unmount
  const isMounted = useRef<boolean>(true);

  const fetchSessionDetail = useCallback(async (): Promise<void> => {
    if (!sessionId) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error(`Session not found: ${sessionId}`);
        }
        throw new Error(`HTTP error: ${response.status} ${response.statusText}`);
      }

      const data: unknown = await response.json();

      if (!isSessionDetailResponse(data)) {
        throw new Error('Invalid session detail format received from server');
      }

      if (isMounted.current) {
        setSessionDetail(data);
        setError(null);
        setIsLoading(false);
      }
    } catch (err) {
      if (isMounted.current) {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        setError(errorObj);
        setIsLoading(false);
      }
    }
  }, [sessionId]);

  // Fetch when sessionId changes
  useEffect(() => {
    isMounted.current = true;

    if (sessionId) {
      fetchSessionDetail();
    } else {
      setSessionDetail(null);
      setIsLoading(false);
      setError(null);
    }

    return () => {
      isMounted.current = false;
    };
  }, [sessionId, fetchSessionDetail]);

  return {
    sessionDetail,
    isLoading,
    error,
    refetch: fetchSessionDetail,
  };
}

export default useSessionDetail;

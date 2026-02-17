import { useState, useEffect, useCallback, useRef } from 'react'
import { type Session, isSessionListResponse } from '@/types/session'

/** Default polling interval in milliseconds */
const DEFAULT_POLL_INTERVAL = 5000

/** Options for the useSessions hook */
export interface UseSessionsOptions {
  /** Polling interval in milliseconds (default: 5000) */
  pollInterval?: number
  /** Whether to start polling immediately (default: true) */
  enabled?: boolean
}

/** Return type for the useSessions hook */
export interface UseSessionsResult {
  /** Array of sessions */
  sessions: Session[]
  /** Whether the initial fetch is in progress */
  isLoading: boolean
  /** Error object if fetch failed */
  error: Error | null
  /** Function to manually trigger a refetch */
  refetch: () => Promise<void>
}

/**
 * React hook for fetching and polling session data
 * 
 * @param options - Configuration options for the hook
 * @returns Object containing sessions, loading state, error state, and refetch function
 * 
 * @example
 * ```tsx
 * const { sessions, isLoading, error, refetch } = useSessions()
 * 
 * // With custom poll interval
 * const { sessions } = useSessions({ pollInterval: 10000 })
 * ```
 */
export function useSessions(options: UseSessionsOptions = {}): UseSessionsResult {
  const { pollInterval = DEFAULT_POLL_INTERVAL, enabled = true } = options

  const [sessions, setSessions] = useState<Session[]>([])
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<Error | null>(null)
  
  // Track if this is the first fetch (for loading state)
  const hasFetchedOnce = useRef<boolean>(false)
  // Track mounted state to avoid state updates after unmount
  const isMounted = useRef<boolean>(true)

  const fetchSessions = useCallback(async (): Promise<void> => {
    try {
      const response = await fetch('/api/sessions')
      
      if (!response.ok) {
        throw new Error(`HTTP error: ${response.status} ${response.statusText}`)
      }
      
      const data: unknown = await response.json()
      
      if (!isSessionListResponse(data)) {
        throw new Error('Invalid session data format received from server')
      }
      
      if (isMounted.current) {
        setSessions(data.sessions)
        setError(null)
        hasFetchedOnce.current = true
        setIsLoading(false)
      }
    } catch (err) {
      if (isMounted.current) {
        const errorObj = err instanceof Error ? err : new Error(String(err))
        setError(errorObj)
        hasFetchedOnce.current = true
        setIsLoading(false)
      }
    }
  }, [])

  // Initial fetch and polling setup
  useEffect(() => {
    isMounted.current = true

    if (!enabled) {
      setIsLoading(false)
      return
    }

    // Fetch immediately on mount
    fetchSessions()

    // Set up polling interval
    const intervalId = setInterval(() => {
      fetchSessions()
    }, pollInterval)

    // Cleanup on unmount
    return () => {
      isMounted.current = false
      clearInterval(intervalId)
    }
  }, [fetchSessions, pollInterval, enabled])

  // Refetch function for manual triggers
  const refetch = useCallback(async (): Promise<void> => {
    if (!hasFetchedOnce.current) {
      setIsLoading(true)
    }
    await fetchSessions()
  }, [fetchSessions])

  return {
    sessions,
    isLoading,
    error,
    refetch,
  }
}

export default useSessions

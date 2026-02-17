import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useSessions } from './useSessions'
import { type SessionListResponse } from '@/types/session'

// Mock session data
const mockSessionResponse: SessionListResponse = {
  sessions: [
    {
      key: 'session-1',
      sessionId: 'test-session-001',
      model: 'sonnet',
      totalTokens: 1500,
      inputTokens: 1000,
      outputTokens: 500,
      updatedAt: '2026-02-16T20:00:00.000Z',
      contextTokens: 1200,
      abortedLastRun: false,
      systemSent: true,
      agentName: 'main',
    },
    {
      key: 'session-2',
      sessionId: 'test-session-002',
      model: 'opus',
      totalTokens: 3000,
      inputTokens: 2000,
      outputTokens: 1000,
      updatedAt: '2026-02-16T20:05:00.000Z',
      contextTokens: 2500,
      abortedLastRun: false,
      systemSent: true,
      agentName: 'feature-dev_developer',
    },
  ],
  count: 2,
  timestamp: '2026-02-16T20:10:00.000Z',
}

describe('useSessions', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('exports useSessions hook', () => {
    expect(useSessions).toBeDefined()
    expect(typeof useSessions).toBe('function')
  })

  it('returns sessions, isLoading, error, and refetch', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockSessionResponse),
    })

    const { result } = renderHook(() => useSessions())

    expect(result.current).toHaveProperty('sessions')
    expect(result.current).toHaveProperty('isLoading')
    expect(result.current).toHaveProperty('error')
    expect(result.current).toHaveProperty('refetch')
    expect(Array.isArray(result.current.sessions)).toBe(true)
    expect(typeof result.current.isLoading).toBe('boolean')
    expect(typeof result.current.refetch).toBe('function')
    
    // Cleanup: wait for async operations to complete
    await waitFor(() => expect(result.current.isLoading).toBe(false))
  })

  it('starts with isLoading true', async () => {
    // Never resolving promise
    globalThis.fetch = vi.fn().mockImplementation(() => new Promise(() => {}))

    const { result, unmount } = renderHook(() => useSessions())

    expect(result.current.isLoading).toBe(true)
    expect(result.current.sessions).toEqual([])
    expect(result.current.error).toBeNull()
    
    unmount()
  })

  it('fetches sessions from /api/sessions on mount', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockSessionResponse),
    })

    const { result } = renderHook(() => useSessions())

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith('/api/sessions')
    })
    
    // Wait for completion
    await waitFor(() => expect(result.current.isLoading).toBe(false))
  })

  it('sets sessions and isLoading false after successful fetch', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockSessionResponse),
    })

    const { result } = renderHook(() => useSessions())

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.sessions).toEqual(mockSessionResponse.sessions)
    expect(result.current.error).toBeNull()
  })

  it('sets error state on fetch failure', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    })

    const { result } = renderHook(() => useSessions())

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error?.message).toContain('500')
    expect(result.current.sessions).toEqual([])
  })

  it('sets error state on network failure', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error('Network error'))

    const { result } = renderHook(() => useSessions())

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error?.message).toBe('Network error')
  })

  it('sets error state on invalid response format', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ invalid: 'data' }),
    })

    const { result } = renderHook(() => useSessions())

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(result.current.error).toBeInstanceOf(Error)
    expect(result.current.error?.message).toContain('Invalid session data format')
  })

  it('polls at default interval of 5000ms', async () => {
    vi.useFakeTimers()
    
    // Use synchronous resolved mock to avoid issues with fake timers
    let fetchCount = 0
    globalThis.fetch = vi.fn().mockImplementation(() => {
      fetchCount++
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockSessionResponse),
      })
    })

    const { unmount } = renderHook(() => useSessions())

    // Initial fetch happens immediately
    expect(fetchCount).toBe(1)

    // Advance timer by 5 seconds to trigger first poll
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    // Need to wait for promises to flush
    await act(async () => {
      await Promise.resolve()
    })

    expect(fetchCount).toBe(2)

    // Advance another 5 seconds
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    await act(async () => {
      await Promise.resolve()
    })

    expect(fetchCount).toBe(3)
    
    unmount()
  })

  it('accepts custom poll interval', async () => {
    vi.useFakeTimers()
    
    let fetchCount = 0
    globalThis.fetch = vi.fn().mockImplementation(() => {
      fetchCount++
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockSessionResponse),
      })
    })

    const { unmount } = renderHook(() => useSessions({ pollInterval: 10000 }))

    // Initial fetch
    expect(fetchCount).toBe(1)

    // Advance timer by 5 seconds - should not poll yet
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    await act(async () => {
      await Promise.resolve()
    })

    expect(fetchCount).toBe(1)

    // Advance another 5 seconds (total 10s) - should poll now
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    await act(async () => {
      await Promise.resolve()
    })

    expect(fetchCount).toBe(2)
    
    unmount()
  })

  it('stops polling on unmount', async () => {
    vi.useFakeTimers()
    
    let fetchCount = 0
    globalThis.fetch = vi.fn().mockImplementation(() => {
      fetchCount++
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(mockSessionResponse),
      })
    })

    const { unmount } = renderHook(() => useSessions())

    // Initial fetch
    expect(fetchCount).toBe(1)

    // Unmount the hook
    unmount()

    // Advance timer - should not poll anymore
    act(() => {
      vi.advanceTimersByTime(10000)
    })

    await act(async () => {
      await Promise.resolve()
    })

    expect(fetchCount).toBe(1)
  })

  it('refetch function triggers a new fetch', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockSessionResponse),
    })

    const { result } = renderHook(() => useSessions())

    // Wait for initial fetch
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false)
    })

    expect(globalThis.fetch).toHaveBeenCalledTimes(1)

    // Call refetch
    await act(async () => {
      await result.current.refetch()
    })

    expect(globalThis.fetch).toHaveBeenCalledTimes(2)
  })

  it('clears error after successful refetch', async () => {
    // First fetch fails
    globalThis.fetch = vi.fn().mockResolvedValueOnce({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    })

    const { result } = renderHook(() => useSessions())

    // Wait for error state
    await waitFor(() => {
      expect(result.current.error).not.toBeNull()
    })

    // Mock successful fetch for refetch
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockSessionResponse),
    })

    // Call refetch
    await act(async () => {
      await result.current.refetch()
    })

    expect(result.current.error).toBeNull()
    expect(result.current.sessions).toEqual(mockSessionResponse.sessions)
  })

  it('does not fetch when enabled is false', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockSessionResponse),
    })

    const { result } = renderHook(() => useSessions({ enabled: false }))

    // Should immediately be not loading and have no sessions
    expect(result.current.isLoading).toBe(false)
    expect(globalThis.fetch).not.toHaveBeenCalled()
    expect(result.current.sessions).toEqual([])
  })

  it('updates sessions on subsequent polls', async () => {
    vi.useFakeTimers()
    
    const updatedResponse: SessionListResponse = {
      sessions: [
        ...mockSessionResponse.sessions,
        {
          key: 'session-3',
          sessionId: 'test-session-003',
          model: 'codex',
          totalTokens: 500,
          inputTokens: 300,
          outputTokens: 200,
          updatedAt: '2026-02-16T20:15:00.000Z',
          contextTokens: 400,
          abortedLastRun: false,
          systemSent: true,
          agentName: 'bug-fix_fixer',
        },
      ],
      count: 3,
    }

    let callCount = 0
    globalThis.fetch = vi.fn().mockImplementation(() => {
      callCount++
      const response = callCount === 1 ? mockSessionResponse : updatedResponse
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve(response),
      })
    })

    const { result, unmount } = renderHook(() => useSessions())

    // Wait for initial fetch state update
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(result.current.sessions).toHaveLength(2)

    // Advance timer to trigger poll
    act(() => {
      vi.advanceTimersByTime(5000)
    })

    // Wait for poll state update
    await act(async () => {
      await Promise.resolve()
      await Promise.resolve()
    })

    expect(result.current.sessions).toHaveLength(3)
    
    unmount()
  })
})

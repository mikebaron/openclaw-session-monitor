import { useMemo } from 'react';
import { type Session } from '@/types/session';
import { partitionSessions } from '@/utils/stallDetection';
import { SessionCard } from './SessionCard';

export interface SessionGridProps {
  /** Array of sessions to display */
  sessions: Session[];
  /** Timestamp of last data refresh (ISO string) */
  lastRefresh?: string;
  /** Click handler for session cards */
  onSessionClick?: (session: Session) => void;
}

/**
 * Format last refresh time to relative string (e.g., "5 seconds ago")
 */
export function formatLastRefresh(dateString: string): string {
  const now = Date.now();
  const then = new Date(dateString).getTime();
  const diffMs = now - then;
  const diffSeconds = Math.floor(diffMs / 1000);

  if (diffSeconds < 0 || isNaN(diffSeconds)) {
    return 'just now';
  }
  if (diffSeconds === 0) {
    return 'just now';
  }
  if (diffSeconds === 1) {
    return '1 second ago';
  }
  if (diffSeconds < 60) {
    return `${diffSeconds} seconds ago`;
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes === 1) {
    return '1 minute ago';
  }
  if (diffMinutes < 60) {
    return `${diffMinutes} minutes ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours === 1) {
    return '1 hour ago';
  }
  return `${diffHours} hours ago`;
}

/**
 * Sort sessions by updatedAt descending (most recent first)
 */
export function sortSessionsByRecent(sessions: Session[]): Session[] {
  return [...sessions].sort((a, b) => {
    const dateA = new Date(a.updatedAt).getTime();
    const dateB = new Date(b.updatedAt).getTime();
    return dateB - dateA; // Descending order
  });
}

/**
 * SessionGrid component displays a responsive grid of session cards
 * with a header showing session count and last refresh time.
 */
export function SessionGrid({ sessions, lastRefresh, onSessionClick }: SessionGridProps) {
  // Partition sessions into stalled and active
  const { stalledSessions, activeSessions } = useMemo(
    () => partitionSessions(sessions),
    [sessions]
  );

  // Sort each group by most recent first
  const sortedStalledSessions = useMemo(
    () => sortSessionsByRecent(stalledSessions),
    [stalledSessions]
  );
  const sortedActiveSessions = useMemo(
    () => sortSessionsByRecent(activeSessions),
    [activeSessions]
  );
  
  // Format the last refresh time
  const lastRefreshText = useMemo(() => {
    if (!lastRefresh) return null;
    return formatLastRefresh(lastRefresh);
  }, [lastRefresh]);

  // Session count text
  const sessionCountText = useMemo(() => {
    const count = sessions.length;
    if (count === 0) return '0 sessions';
    if (count === 1) return '1 session';
    return `${count} sessions`;
  }, [sessions.length]);

  return (
    <div className="w-full" data-testid="session-grid">
      {/* Header */}
      <div 
        className="flex flex-col sm:flex-row sm:justify-between sm:items-center mb-6 gap-2"
        data-testid="session-grid-header"
      >
        <h2 
          className="text-xl font-semibold text-gray-200"
          data-testid="session-count"
        >
          {sessionCountText}
        </h2>
        {lastRefreshText && (
          <span 
            className="text-sm text-gray-500"
            data-testid="last-refresh"
          >
            Last updated: {lastRefreshText}
          </span>
        )}
      </div>

      {/* Empty State */}
      {sessions.length === 0 ? (
        <div 
          className="flex flex-col items-center justify-center py-16 px-4 text-center"
          data-testid="empty-state"
        >
          <div className="w-16 h-16 mb-4 rounded-full bg-gray-800 flex items-center justify-center">
            <svg 
              className="w-8 h-8 text-gray-600" 
              fill="none" 
              stroke="currentColor" 
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path 
                strokeLinecap="round" 
                strokeLinejoin="round" 
                strokeWidth={2} 
                d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" 
              />
            </svg>
          </div>
          <p className="text-gray-400 text-lg font-medium mb-2">No active sessions</p>
          <p className="text-gray-600 text-sm">
            Sessions will appear here when they become active
          </p>
        </div>
      ) : (
        <>
          {/* Possibly Stalled Section */}
          {sortedStalledSessions.length > 0 && (
            <div className="mb-8" data-testid="stalled-section">
              <div className="flex items-center gap-2 mb-4">
                <svg 
                  className="w-5 h-5 text-red-500" 
                  fill="currentColor" 
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                >
                  <path 
                    fillRule="evenodd" 
                    d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" 
                    clipRule="evenodd" 
                  />
                </svg>
                <h3 
                  className="text-lg font-semibold text-red-400"
                  data-testid="stalled-section-header"
                >
                  Possibly Stalled ({sortedStalledSessions.length})
                </h3>
              </div>
              <div 
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                data-testid="stalled-cards-container"
              >
                {sortedStalledSessions.map((session) => (
                  <SessionCard
                    key={session.sessionId}
                    session={session}
                    onClick={onSessionClick}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Active Sessions */}
          {sortedActiveSessions.length > 0 && (
            <div data-testid="active-section">
              {sortedStalledSessions.length > 0 && (
                <h3 
                  className="text-lg font-semibold text-gray-400 mb-4"
                  data-testid="active-section-header"
                >
                  Active ({sortedActiveSessions.length})
                </h3>
              )}
              <div 
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
                data-testid="session-cards-container"
              >
                {sortedActiveSessions.map((session) => (
                  <SessionCard
                    key={session.sessionId}
                    session={session}
                    onClick={onSessionClick}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default SessionGrid;

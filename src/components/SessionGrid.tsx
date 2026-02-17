import { useMemo } from 'react';
import { type Session } from '@/types/session';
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
  // Sort sessions by most recent first
  const sortedSessions = useMemo(() => sortSessionsByRecent(sessions), [sessions]);
  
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
        /* Grid of session cards */
        <div 
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          data-testid="session-cards-container"
        >
          {sortedSessions.map((session) => (
            <SessionCard
              key={session.sessionId}
              session={session}
              onClick={onSessionClick}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default SessionGrid;

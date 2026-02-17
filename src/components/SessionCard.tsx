import { useMemo } from 'react';
import { type Session } from '@/types/session';

export interface SessionCardProps {
  /** The session data to display */
  session: Session;
  /** Optional click handler */
  onClick?: (session: Session) => void;
}

/**
 * Model color mapping for visual differentiation
 */
const MODEL_COLORS: Record<string, { bg: string; border: string; text: string }> = {
  'claude-sonnet-4-5': { bg: 'bg-blue-500/10', border: 'border-blue-500', text: 'text-blue-400' },
  'claude-opus-4-5': { bg: 'bg-purple-500/10', border: 'border-purple-500', text: 'text-purple-400' },
  'gpt-5.2-codex': { bg: 'bg-green-500/10', border: 'border-green-500', text: 'text-green-400' },
};

const DEFAULT_COLORS = { bg: 'bg-gray-500/10', border: 'border-gray-500', text: 'text-gray-400' };

/**
 * Get color classes for a model name
 */
function getModelColors(model: string): { bg: string; border: string; text: string } {
  // Check exact match first
  if (MODEL_COLORS[model]) {
    return MODEL_COLORS[model];
  }
  // Check partial match
  for (const [key, colors] of Object.entries(MODEL_COLORS)) {
    if (model.toLowerCase().includes(key.toLowerCase())) {
      return colors;
    }
  }
  return DEFAULT_COLORS;
}

/**
 * Format token count to human-readable string (e.g., 45200 -> "45.2k")
 */
export function formatTokenCount(tokens: number): string {
  if (tokens >= 1000000) {
    return `${(tokens / 1000000).toFixed(1)}M`;
  }
  if (tokens >= 1000) {
    return `${(tokens / 1000).toFixed(1)}k`;
  }
  return tokens.toString();
}

/**
 * Format relative time since a given date (e.g., "2m ago", "1h ago")
 */
export function formatRelativeTime(dateString: string): string {
  const now = Date.now();
  const then = new Date(dateString).getTime();
  const diffMs = now - then;
  const diffSeconds = Math.floor(diffMs / 1000);
  
  if (diffSeconds < 0) {
    return 'just now';
  }
  if (diffSeconds < 60) {
    return `${diffSeconds}s ago`;
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return `${diffHours}h ago`;
  }
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

/**
 * Check if session was updated recently (within 60 seconds)
 */
export function isRecentlyActive(dateString: string): boolean {
  const now = Date.now();
  const then = new Date(dateString).getTime();
  const diffMs = now - then;
  return diffMs < 60000; // 60 seconds
}

/**
 * Truncate text with ellipsis if longer than maxLength
 */
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.slice(0, maxLength - 1) + '…';
}

/**
 * SessionCard component displays a visual card for a session
 * with model color coding, activity indicators, and hover effects
 */
export function SessionCard({ session, onClick }: SessionCardProps) {
  const colors = useMemo(() => getModelColors(session.model), [session.model]);
  const isActive = useMemo(() => isRecentlyActive(session.updatedAt), [session.updatedAt]);
  const truncatedKey = useMemo(() => truncateText(session.key, 30), [session.key]);
  const formattedTokens = useMemo(() => formatTokenCount(session.totalTokens), [session.totalTokens]);
  const relativeTime = useMemo(() => formatRelativeTime(session.updatedAt), [session.updatedAt]);

  const handleClick = () => {
    onClick?.(session);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.(session);
    }
  };

  return (
    <div
      className={`
        relative p-4 rounded-lg border-2 cursor-pointer
        transition-all duration-200 ease-in-out
        hover:scale-[1.02] hover:shadow-lg hover:shadow-current/10
        ${colors.bg} ${colors.border}
        group
      `}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      role="button"
      tabIndex={0}
      data-testid="session-card"
      data-active={isActive}
    >
      {/* Activity indicator - pulse animation for active sessions */}
      {isActive && (
        <div 
          className={`absolute top-2 right-2 w-3 h-3 rounded-full ${colors.border.replace('border-', 'bg-')}`}
          data-testid="activity-indicator"
        >
          <span 
            className={`absolute inset-0 rounded-full ${colors.border.replace('border-', 'bg-')} animate-ping`}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Session key (truncated) */}
      <div 
        className="font-mono text-sm text-gray-300 mb-2 truncate"
        title={session.key}
        data-testid="session-key"
      >
        {truncatedKey}
      </div>

      {/* Model name with color coding */}
      <div 
        className={`text-lg font-semibold ${colors.text} mb-2`}
        data-testid="model-name"
      >
        {session.model}
      </div>

      {/* Token count and time */}
      <div className="flex justify-between items-center text-sm text-gray-400">
        <span data-testid="token-count" title={`${session.totalTokens.toLocaleString()} tokens`}>
          {formattedTokens} tokens
        </span>
        <span data-testid="last-update" title={session.updatedAt}>
          {relativeTime}
        </span>
      </div>

      {/* Hover details - shown on hover */}
      <div 
        className="
          absolute inset-0 rounded-lg p-4 
          bg-gray-900/95 opacity-0 
          group-hover:opacity-100 
          transition-opacity duration-200
          flex flex-col justify-between
        "
        aria-hidden="true"
        data-testid="hover-details"
      >
        <div>
          <div className="text-xs text-gray-500 mb-1">Session ID</div>
          <div className="font-mono text-sm text-gray-300 mb-3">{session.sessionId}</div>
          
          <div className="text-xs text-gray-500 mb-1">Tokens</div>
          <div className="text-sm text-gray-300 mb-3">
            {session.inputTokens.toLocaleString()} in / {session.outputTokens.toLocaleString()} out
          </div>

          <div className="text-xs text-gray-500 mb-1">Context</div>
          <div className="text-sm text-gray-300">
            {formatTokenCount(session.contextTokens)} in context
          </div>
        </div>

        <div className="flex justify-between items-center text-xs text-gray-500">
          <span>{session.abortedLastRun ? 'Aborted' : 'Running'}</span>
          <span>{session.systemSent ? 'System sent' : 'No system'}</span>
        </div>
      </div>
    </div>
  );
}

export default SessionCard;

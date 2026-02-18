import { useEffect, useCallback } from 'react';
import { useSessionDetail, type ParsedMessage } from '@/hooks/useSessionDetail';
import { formatRelativeTime } from './SessionCard';
import { SessionTimeline } from './SessionTimeline';

export interface SessionDetailModalProps {
  /** The session ID to display details for */
  sessionId: string;
  /** Callback when modal should be closed */
  onClose: () => void;
}

/**
 * Role icon SVG paths and colors
 */
const ROLE_ICONS: Record<string, { path: string; color: string; label: string }> = {
  user: {
    path: 'M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z',
    color: 'text-blue-400',
    label: 'User',
  },
  assistant: {
    path: 'M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
    color: 'text-purple-400',
    label: 'Assistant',
  },
  tool: {
    path: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z',
    color: 'text-green-400',
    label: 'Tool',
  },
  system: {
    path: 'M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z',
    color: 'text-gray-400',
    label: 'System',
  },
};

/**
 * Basic syntax highlighting for code blocks
 * Supports keywords, strings, comments, numbers
 */
function highlightCode(code: string, language?: string): string {
  // Escape HTML entities
  let escaped = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Don't highlight if language is not a common code language
  const codeLanguages = ['json', 'javascript', 'typescript', 'js', 'ts', 'python', 'py', 'bash', 'sh', 'sql'];
  if (language && !codeLanguages.includes(language.toLowerCase())) {
    return escaped;
  }

  // Highlight strings (double and single quotes)
  escaped = escaped.replace(
    /(["'])(?:(?!\1|\\).|\\.)*\1/g,
    '<span class="text-green-400">$&</span>'
  );

  // Highlight numbers
  escaped = escaped.replace(
    /\b(\d+\.?\d*)\b/g,
    '<span class="text-yellow-400">$1</span>'
  );

  // Highlight common keywords
  const keywords = [
    'const', 'let', 'var', 'function', 'return', 'if', 'else', 'for', 'while',
    'import', 'export', 'from', 'default', 'class', 'extends', 'new', 'this',
    'true', 'false', 'null', 'undefined', 'async', 'await', 'try', 'catch',
    'throw', 'typeof', 'instanceof', 'def', 'print', 'SELECT', 'FROM', 'WHERE',
  ];
  const keywordRegex = new RegExp(`\\b(${keywords.join('|')})\\b`, 'g');
  escaped = escaped.replace(keywordRegex, '<span class="text-purple-400">$1</span>');

  // Highlight comments (// and #)
  escaped = escaped.replace(
    /(\/\/.*$|#.*$)/gm,
    '<span class="text-gray-500">$1</span>'
  );

  return escaped;
}

/**
 * Parse content and render code blocks with syntax highlighting
 */
function renderContent(content: string): React.ReactNode {
  // Check for code blocks with ``` markers
  const codeBlockRegex = /```(\w+)?\n?([\s\S]*?)```/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    // Add text before code block
    if (match.index > lastIndex) {
      parts.push(
        <span key={key++}>{content.slice(lastIndex, match.index)}</span>
      );
    }

    // Add code block with highlighting
    const language = match[1] || '';
    const code = match[2].trim();
    parts.push(
      <pre
        key={key++}
        className="bg-slate-200 dark:bg-gray-900 rounded-md p-3 my-2 overflow-x-auto text-sm font-mono transition-colors duration-200"
        data-testid="code-block"
        data-language={language}
      >
        <code dangerouslySetInnerHTML={{ __html: highlightCode(code, language) }} />
      </pre>
    );

    lastIndex = match.index + match[0].length;
  }

  // Add remaining text
  if (lastIndex < content.length) {
    parts.push(<span key={key++}>{content.slice(lastIndex)}</span>);
  }

  // If no code blocks found, return plain text
  if (parts.length === 0) {
    return content;
  }

  return parts;
}

/**
 * Format a message's tool calls for display
 */
function formatToolCalls(message: ParsedMessage): React.ReactNode {
  if (!message.toolCalls || message.toolCalls.length === 0) return null;

  return (
    <div className="mt-2 space-y-2" data-testid="tool-calls">
      {message.toolCalls.map((toolCall) => (
        <div
          key={toolCall.id}
          className="bg-slate-200/50 dark:bg-gray-800/50 rounded-md p-2 text-sm border border-slate-300 dark:border-gray-700 transition-colors duration-200"
        >
          <div className="text-green-600 dark:text-green-400 font-medium mb-1">
            🔧 {toolCall.name}
          </div>
          <pre className="text-xs text-slate-500 dark:text-gray-400 overflow-x-auto transition-colors duration-200">
            {JSON.stringify(toolCall.arguments, null, 2)}
          </pre>
        </div>
      ))}
    </div>
  );
}

/**
 * Render a single message with role icon
 */
function MessageItem({ message }: { message: ParsedMessage }) {
  const roleInfo = ROLE_ICONS[message.role] || ROLE_ICONS.system;

  return (
    <div
      className="flex gap-3 py-3 border-b border-slate-200 dark:border-gray-800 last:border-b-0 transition-colors duration-200"
      data-testid="message-item"
      data-role={message.role}
    >
      {/* Role icon */}
      <div className={`flex-shrink-0 ${roleInfo.color}`} title={roleInfo.label}>
        <svg
          className="w-5 h-5"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-label={roleInfo.label}
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d={roleInfo.path}
          />
        </svg>
      </div>

      {/* Message content */}
      <div className="flex-1 min-w-0">
        {/* Role label and timestamp */}
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-xs font-medium ${roleInfo.color}`}>
            {roleInfo.label}
            {message.toolName && (
              <span className="text-slate-400 dark:text-gray-500 transition-colors duration-200"> → {message.toolName}</span>
            )}
          </span>
          {message.timestamp && (
            <span className="text-xs text-slate-400 dark:text-gray-500 transition-colors duration-200">
              {formatRelativeTime(message.timestamp)}
            </span>
          )}
          {message.isError && (
            <span className="text-xs text-red-400 bg-red-400/10 px-1.5 py-0.5 rounded">
              Error
            </span>
          )}
        </div>

        {/* Content with code highlighting */}
        <div className="text-sm text-slate-700 dark:text-gray-300 whitespace-pre-wrap break-words transition-colors duration-200">
          {renderContent(message.content)}
        </div>

        {/* Tool calls */}
        {formatToolCalls(message)}

        {/* Usage info */}
        {message.usage && (
          <div className="mt-2 text-xs text-slate-400 dark:text-gray-500 transition-colors duration-200" data-testid="message-usage">
            {message.usage.inputTokens} in / {message.usage.outputTokens} out
            {message.usage.cost !== undefined && (
              <span> · ${message.usage.cost.toFixed(4)}</span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * SessionDetailModal displays full conversation history for a session
 *
 * @example
 * ```tsx
 * <SessionDetailModal
 *   sessionId="abc-123"
 *   onClose={() => setSelectedSession(null)}
 * />
 * ```
 */
export function SessionDetailModal({ sessionId, onClose }: SessionDetailModalProps) {
  const { sessionDetail, isLoading, error } = useSessionDetail(sessionId);

  // Handle ESC key to close modal
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    },
    [onClose]
  );

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown);
    // Prevent body scroll when modal is open
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [handleKeyDown]);

  // Handle click on overlay to close
  const handleOverlayClick = (event: React.MouseEvent) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 dark:bg-black/80"
      data-testid="modal-overlay"
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] bg-white dark:bg-gray-900 rounded-xl shadow-2xl flex flex-col transition-colors duration-200"
        data-testid="modal-content"
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-gray-800 transition-colors duration-200">
          <h2 id="modal-title" className="text-lg font-semibold text-slate-900 dark:text-white transition-colors duration-200">
            Session Details
          </h2>
          <button
            onClick={onClose}
            className="p-1 text-slate-400 dark:text-gray-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-gray-800 rounded-md transition-colors"
            data-testid="close-button"
            aria-label="Close modal"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Loading state */}
        {isLoading && (
          <div className="flex-1 flex items-center justify-center p-8" data-testid="loading-state">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500" />
            <span className="ml-3 text-slate-500 dark:text-gray-400 transition-colors duration-200">Loading session...</span>
          </div>
        )}

        {/* Error state */}
        {error && (
          <div className="flex-1 flex items-center justify-center p-8" data-testid="error-state">
            <div className="text-center">
              <div className="text-red-400 mb-2">
                <svg className="w-12 h-12 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <p className="text-red-400 font-medium">{error.message}</p>
            </div>
          </div>
        )}

        {/* Session detail content */}
        {sessionDetail && !isLoading && !error && (
          <>
            {/* Metadata section */}
            <div className="p-4 bg-slate-50 dark:bg-gray-800/50 border-b border-slate-200 dark:border-gray-800 transition-colors duration-200" data-testid="metadata-section">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <div className="text-slate-400 dark:text-gray-500 mb-1 transition-colors duration-200">Session</div>
                  <div className="text-slate-900 dark:text-white font-mono truncate transition-colors duration-200" title={sessionDetail.sessionId}>
                    {sessionDetail.sessionId}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-gray-500 mb-1 transition-colors duration-200">Model</div>
                  <div className="text-purple-600 dark:text-purple-400 font-medium transition-colors duration-200">{sessionDetail.model || 'Unknown'}</div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-gray-500 mb-1 transition-colors duration-200">Messages</div>
                  <div className="text-slate-900 dark:text-white transition-colors duration-200">{sessionDetail.messageCount}</div>
                </div>
                <div>
                  <div className="text-slate-400 dark:text-gray-500 mb-1 transition-colors duration-200">Started</div>
                  <div className="text-slate-900 dark:text-white transition-colors duration-200">
                    {sessionDetail.createdAt
                      ? formatRelativeTime(sessionDetail.createdAt)
                      : 'Unknown'}
                  </div>
                </div>
              </div>
            </div>

            {/* Activity Timeline Section */}
            <div className="p-4 border-b border-slate-200 dark:border-gray-800 transition-colors duration-200" data-testid="timeline-section">
              <h3 className="text-sm font-semibold text-slate-600 dark:text-gray-300 mb-3 transition-colors duration-200">Activity Timeline</h3>
              <div className="overflow-x-auto">
                <SessionTimeline sessionDetail={sessionDetail} />
              </div>
            </div>

            {/* Messages list */}
            <div
              className="flex-1 overflow-y-auto p-4"
              data-testid="messages-list"
            >
              {sessionDetail.messages.length === 0 ? (
                <div className="text-center text-slate-400 dark:text-gray-500 py-8 transition-colors duration-200">
                  No messages in this session yet.
                </div>
              ) : (
                sessionDetail.messages.map((message) => (
                  <MessageItem key={message.id} message={message} />
                ))
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default SessionDetailModal;

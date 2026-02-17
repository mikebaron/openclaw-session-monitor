/**
 * TypeScript types for OpenClaw session data
 * These interfaces match the output of `openclaw sessions --json`
 */

/**
 * Token usage information for a message or session
 */
export interface TokenUsage {
  /** Number of input/prompt tokens */
  inputTokens: number;
  /** Number of output/completion tokens */
  outputTokens: number;
  /** Total tokens (input + output) */
  totalTokens: number;
}

/**
 * Represents a tool call made during a session
 */
export interface ToolCall {
  /** Unique identifier for the tool call */
  id: string;
  /** Name of the tool being called */
  name: string;
  /** Arguments passed to the tool as a JSON string or object */
  arguments: string | Record<string, unknown>;
  /** Result returned from the tool call */
  result?: string | Record<string, unknown>;
  /** Timestamp when the tool was called */
  timestamp?: string;
  /** Duration of the tool call in milliseconds */
  duration?: number;
  /** Whether the tool call succeeded */
  success?: boolean;
  /** Error message if the tool call failed */
  error?: string;
}

/**
 * Represents a single message in a session conversation
 */
export interface Message {
  /** Role of the message sender (user, assistant, system, tool) */
  role: 'user' | 'assistant' | 'system' | 'tool';
  /** Content of the message */
  content: string;
  /** ISO 8601 timestamp when the message was created */
  timestamp?: string;
  /** Token usage for this specific message */
  usage?: TokenUsage;
  /** Tool calls made in this message (for assistant messages) */
  toolCalls?: ToolCall[];
  /** Tool call ID this message is responding to (for tool messages) */
  toolCallId?: string;
}

/**
 * Represents an OpenClaw session with all its metadata
 */
export interface Session {
  /** Unique key identifier for the session */
  key: string;
  /** Human-readable session ID */
  sessionId: string;
  /** Model being used (e.g., 'sonnet', 'opus', 'codex') */
  model: string;
  /** Total tokens used in the session */
  totalTokens: number;
  /** Input/prompt tokens used */
  inputTokens: number;
  /** Output/completion tokens used */
  outputTokens: number;
  /** ISO 8601 timestamp of last update */
  updatedAt: string;
  /** Tokens currently in context window */
  contextTokens: number;
  /** Whether the last run was aborted */
  abortedLastRun: boolean;
  /** Whether the system prompt has been sent */
  systemSent: boolean;
  /** Agent name (e.g., 'main', 'feature-dev_developer') */
  agentName: string;
  /** Optional: Full conversation history */
  messages?: Message[];
  /** Optional: Session creation timestamp */
  createdAt?: string;
  /** Optional: Current status of the session */
  status?: 'active' | 'idle' | 'stalled' | 'completed' | 'error';
  /** Optional: Estimated cost in USD */
  costUsd?: number;
  /** Optional: Session title or description */
  title?: string;
  /** Optional: Parent session ID for nested sessions */
  parentSessionId?: string;
}

/**
 * Response structure from `openclaw sessions --json`
 */
export interface SessionListResponse {
  /** Array of active sessions */
  sessions: Session[];
  /** Total count of sessions */
  count: number;
  /** Timestamp when the data was fetched */
  timestamp?: string;
}

// ============================================================================
// Type Guards
// ============================================================================

/**
 * Type guard to check if a value is a valid TokenUsage object
 * @param value - The value to check
 * @returns True if the value is a valid TokenUsage
 */
export function isTokenUsage(value: unknown): value is TokenUsage {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.inputTokens === 'number' &&
    typeof obj.outputTokens === 'number' &&
    typeof obj.totalTokens === 'number'
  );
}

/**
 * Type guard to check if a value is a valid ToolCall object
 * @param value - The value to check
 * @returns True if the value is a valid ToolCall
 */
export function isToolCall(value: unknown): value is ToolCall {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.id === 'string' &&
    typeof obj.name === 'string' &&
    (typeof obj.arguments === 'string' || typeof obj.arguments === 'object')
  );
}

/**
 * Type guard to check if a value is a valid Message object
 * @param value - The value to check
 * @returns True if the value is a valid Message
 */
export function isMessage(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  const validRoles = ['user', 'assistant', 'system', 'tool'];
  return (
    typeof obj.role === 'string' &&
    validRoles.includes(obj.role) &&
    typeof obj.content === 'string'
  );
}

/**
 * Type guard to check if a value is a valid Session object
 * @param value - The value to check
 * @returns True if the value is a valid Session
 */
export function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.key === 'string' &&
    typeof obj.sessionId === 'string' &&
    typeof obj.model === 'string' &&
    typeof obj.totalTokens === 'number' &&
    typeof obj.inputTokens === 'number' &&
    typeof obj.outputTokens === 'number' &&
    typeof obj.updatedAt === 'string' &&
    typeof obj.contextTokens === 'number' &&
    typeof obj.abortedLastRun === 'boolean' &&
    typeof obj.systemSent === 'boolean' &&
    typeof obj.agentName === 'string'
  );
}

/**
 * Type guard to check if a value is a valid SessionListResponse object
 * @param value - The value to check
 * @returns True if the value is a valid SessionListResponse
 */
export function isSessionListResponse(value: unknown): value is SessionListResponse {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  if (!Array.isArray(obj.sessions) || typeof obj.count !== 'number') {
    return false;
  }
  return obj.sessions.every(isSession);
}

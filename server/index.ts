/**
 * OpenClaw Session Monitor - Backend Server
 *
 * Express server that provides API endpoints for accessing OpenClaw session data.
 */

import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile } from 'fs/promises';
import { homedir } from 'os';
import { join } from 'path';

const execAsync = promisify(exec);

/**
 * Raw session data from openclaw sessions --json
 * (matches actual CLI output format)
 */
export interface RawSession {
  key: string;
  kind: string;
  updatedAt: number; // Unix timestamp in milliseconds
  ageMs: number;
  sessionId: string;
  systemSent: boolean;
  abortedLastRun?: boolean;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  totalTokensFresh?: boolean;
  model: string;
  contextTokens: number;
}

/**
 * Raw response from openclaw sessions --json
 */
export interface RawSessionListResponse {
  path: string;
  count: number;
  activeMinutes: number;
  sessions: RawSession[];
}

// ============================================================================
// Session Detail Types (for JSONL parsing)
// ============================================================================

/**
 * Tool call content block from assistant message
 */
export interface ToolCallContent {
  type: 'toolCall';
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

/**
 * Text content block from message
 */
export interface TextContent {
  type: 'text';
  text: string;
}

/**
 * Content block in a message (can be text or tool call)
 */
export type ContentBlock = TextContent | ToolCallContent | Record<string, unknown>;

/**
 * Message entry from JSONL
 */
export interface JSONLMessageEntry {
  type: 'message';
  id: string;
  parentId: string | null;
  timestamp: string;
  message: {
    role: 'user' | 'assistant' | 'toolResult' | 'system';
    content?: ContentBlock[] | string;
    toolCallId?: string;
    toolName?: string;
    isError?: boolean;
    details?: Record<string, unknown>;
    usage?: {
      input: number;
      output: number;
      totalTokens: number;
      cost?: {
        total: number;
      };
    };
    timestamp?: number;
  };
}

/**
 * Session header entry from JSONL
 */
export interface JSONLSessionEntry {
  type: 'session';
  version: number;
  id: string;
  timestamp: string;
  cwd: string;
}

/**
 * Model change entry from JSONL
 */
export interface JSONLModelChangeEntry {
  type: 'model_change';
  id: string;
  parentId: string | null;
  timestamp: string;
  provider: string;
  modelId: string;
}

/**
 * Union type for all JSONL entry types we care about
 */
export type JSONLEntry = JSONLMessageEntry | JSONLSessionEntry | JSONLModelChangeEntry | { type: string };

/**
 * Parsed message for session detail response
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
 * Session detail response
 */
export interface SessionDetailResponse {
  sessionId: string;
  createdAt: string;
  model: string;
  messages: ParsedMessage[];
  messageCount: number;
}

// ============================================================================
// Session List Types
// ============================================================================

/**
 * Normalized session data for the frontend
 */
export interface NormalizedSession {
  key: string;
  sessionId: string;
  model: string;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  updatedAt: string; // ISO 8601 string
  contextTokens: number;
  abortedLastRun: boolean;
  systemSent: boolean;
  ageMs: number;
  kind: string;
}

/**
 * Transform raw session to normalized format
 */
export function normalizeSession(raw: RawSession): NormalizedSession {
  return {
    key: raw.key,
    sessionId: raw.sessionId,
    model: raw.model,
    totalTokens: raw.totalTokens,
    inputTokens: raw.inputTokens,
    outputTokens: raw.outputTokens,
    updatedAt: new Date(raw.updatedAt).toISOString(),
    contextTokens: raw.contextTokens,
    abortedLastRun: raw.abortedLastRun ?? false,
    systemSent: raw.systemSent,
    ageMs: raw.ageMs,
    kind: raw.kind,
  };
}

/**
 * Fetch sessions from openclaw CLI
 */
export async function fetchSessions(
  activeMinutes: number = 120
): Promise<NormalizedSession[]> {
  const { stdout } = await execAsync(
    `openclaw sessions --json --active ${activeMinutes}`
  );

  const data: RawSessionListResponse = JSON.parse(stdout);
  return data.sessions.map(normalizeSession);
}

// ============================================================================
// Session Detail Functions
// ============================================================================

/**
 * Get the file path for a session JSONL file
 */
export function getSessionFilePath(sessionId: string): string {
  return join(homedir(), '.openclaw', 'agents', 'main', 'sessions', `${sessionId}.jsonl`);
}

/**
 * Extract text content from a content array or string
 */
export function extractTextContent(content: ContentBlock[] | string | undefined): string {
  if (!content) return '';
  if (typeof content === 'string') return content;
  
  return content
    .filter((block): block is TextContent => 
      typeof block === 'object' && block !== null && block.type === 'text' && 'text' in block
    )
    .map(block => block.text)
    .join('\n');
}

/**
 * Extract tool calls from a content array
 */
export function extractToolCalls(content: ContentBlock[] | string | undefined): Array<{
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}> {
  if (!content || typeof content === 'string') return [];
  
  return content
    .filter((block): block is ToolCallContent => 
      typeof block === 'object' && block !== null && block.type === 'toolCall'
    )
    .map(block => ({
      id: block.id,
      name: block.name,
      arguments: block.arguments,
    }));
}

/**
 * Parse a JSONL line, returning null for malformed lines
 */
export function parseJSONLLine(line: string): JSONLEntry | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  
  try {
    return JSON.parse(trimmed) as JSONLEntry;
  } catch {
    // Gracefully handle malformed lines
    return null;
  }
}

/**
 * Convert a JSONL message entry to a ParsedMessage
 */
export function convertToMessage(entry: JSONLMessageEntry): ParsedMessage {
  const msg = entry.message;
  
  // Determine role (toolResult -> tool for frontend consistency)
  const role = msg.role === 'toolResult' ? 'tool' : msg.role;
  
  // Build the parsed message
  const parsed: ParsedMessage = {
    id: entry.id,
    role,
    content: extractTextContent(msg.content),
    timestamp: entry.timestamp,
  };
  
  // Add tool calls for assistant messages
  const toolCalls = extractToolCalls(msg.content);
  if (toolCalls.length > 0) {
    parsed.toolCalls = toolCalls;
  }
  
  // Add tool result metadata
  if (msg.role === 'toolResult') {
    if (msg.toolCallId) parsed.toolCallId = msg.toolCallId;
    if (msg.toolName) parsed.toolName = msg.toolName;
    if (msg.isError !== undefined) parsed.isError = msg.isError;
  }
  
  // Add usage info
  if (msg.usage) {
    parsed.usage = {
      inputTokens: msg.usage.input,
      outputTokens: msg.usage.output,
      totalTokens: msg.usage.totalTokens,
      cost: msg.usage.cost?.total,
    };
  }
  
  return parsed;
}

/**
 * Parse a session JSONL file and return session detail
 */
export async function parseSessionJSONL(sessionId: string): Promise<SessionDetailResponse> {
  const filePath = getSessionFilePath(sessionId);
  
  const content = await readFile(filePath, 'utf-8');
  const lines = content.split('\n');
  
  let createdAt = '';
  let model = '';
  const messages: ParsedMessage[] = [];
  
  for (const line of lines) {
    const entry = parseJSONLLine(line);
    if (!entry) continue;
    
    if (entry.type === 'session') {
      const sessionEntry = entry as JSONLSessionEntry;
      createdAt = sessionEntry.timestamp;
    } else if (entry.type === 'model_change') {
      const modelEntry = entry as JSONLModelChangeEntry;
      // Take the first model as the primary model (can track changes separately if needed)
      if (!model) {
        model = modelEntry.modelId;
      }
    } else if (entry.type === 'message') {
      const msgEntry = entry as JSONLMessageEntry;
      messages.push(convertToMessage(msgEntry));
    }
  }
  
  return {
    sessionId,
    createdAt,
    model,
    messages,
    messageCount: messages.length,
  };
}

/**
 * Create and configure Express app
 */
export function createApp(): express.Application {
  const app = express();

  // Enable CORS for local development (Vite dev server)
  app.use(
    cors({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
      methods: ['GET', 'POST', 'OPTIONS'],
      credentials: true,
    })
  );

  // Parse JSON bodies
  app.use(express.json());

  // Health check endpoint
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Get active sessions
  app.get('/api/sessions', async (req: Request, res: Response) => {
    try {
      const activeMinutes = parseInt(req.query.active as string) || 120;
      const sessions = await fetchSessions(activeMinutes);
      res.json(sessions);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      const message =
        error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to fetch sessions', message });
    }
  });

  // Get session detail with full transcript
  app.get('/api/sessions/:sessionId', async (req: Request<{ sessionId: string }>, res: Response) => {
    try {
      const { sessionId } = req.params;
      const sessionDetail = await parseSessionJSONL(sessionId);
      res.json(sessionDetail);
    } catch (error) {
      // Check for file not found error (ENOENT)
      if (error instanceof Error && 'code' in error && (error as NodeJS.ErrnoException).code === 'ENOENT') {
        res.status(404).json({ 
          error: 'Session not found', 
          sessionId: req.params.sessionId 
        });
        return;
      }
      
      console.error('Error fetching session detail:', error);
      const message = error instanceof Error ? error.message : 'Unknown error';
      res.status(500).json({ error: 'Failed to fetch session detail', message });
    }
  });

  return app;
}

// Start server if run directly
const PORT = process.env.PORT ?? 3001;

// Only start if this is the main module
if (import.meta.url === `file://${process.argv[1]}`) {
  // Dynamic import to avoid circular dependency issues in tests
  const { createWebSocketServer, WS_PORT } = await import('./websocket.js');

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`🔍 OpenClaw Session Monitor server running on port ${PORT}`);
    console.log(`   Sessions API: http://localhost:${PORT}/api/sessions`);
  });

  // Start WebSocket server for real-time updates
  createWebSocketServer();
  console.log(`📡 WebSocket server running on port ${WS_PORT}`);
}

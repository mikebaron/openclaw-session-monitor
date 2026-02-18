/**
 * OpenClaw Session Monitor - Backend Server
 *
 * Express server that provides API endpoints for accessing OpenClaw session data.
 * In production mode, also serves the static frontend from dist/.
 */

import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { exec } from 'child_process';
import { promisify } from 'util';
import { readFile, readdir, stat, access } from 'fs/promises';
import { homedir } from 'os';
import { join, resolve } from 'path';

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
  agentName: string;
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
  agentName: string; // Name of the agent (e.g., 'main', 'feature-dev_developer')
}

/**
 * Transform raw session to normalized format
 */
export function normalizeSession(raw: RawSession, agentName: string = 'main'): NormalizedSession {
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
    agentName,
  };
}

/**
 * Get the base agents directory path
 */
export function getAgentsBasePath(): string {
  return join(homedir(), '.openclaw', 'agents');
}

/**
 * Scan ~/.openclaw/agents/ for all agent directories
 * Returns array of agent names (directory names)
 */
export async function scanAgentDirectories(): Promise<string[]> {
  const agentsPath = getAgentsBasePath();
  
  try {
    const entries = await readdir(agentsPath);
    const agents: string[] = [];
    
    for (const entry of entries) {
      // Skip hidden files (like .DS_Store)
      if (entry.startsWith('.')) {
        continue;
      }
      
      const entryPath = join(agentsPath, entry);
      const entryStat = await stat(entryPath);
      
      if (entryStat.isDirectory()) {
        agents.push(entry);
      }
    }
    
    return agents;
  } catch (error) {
    // If the agents directory doesn't exist, return just 'main' as fallback
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return ['main'];
    }
    throw error;
  }
}

/**
 * Fetch sessions for a single agent from openclaw CLI
 */
export async function fetchSessionsForAgent(
  agentName: string,
  activeMinutes: number = 120
): Promise<NormalizedSession[]> {
  try {
    const { stdout } = await execAsync(
      `openclaw sessions --json --active ${activeMinutes} --agent ${agentName}`
    );

    const data: RawSessionListResponse = JSON.parse(stdout);
    return data.sessions.map(session => normalizeSession(session, agentName));
  } catch {
    // If agent has no sessions or command fails, return empty array
    return [];
  }
}

/**
 * Fetch sessions from all agents
 */
export async function fetchSessions(
  activeMinutes: number = 120
): Promise<NormalizedSession[]> {
  const agents = await scanAgentDirectories();
  
  // Fetch sessions from all agents in parallel
  const sessionPromises = agents.map(agent => 
    fetchSessionsForAgent(agent, activeMinutes)
  );
  
  const sessionsArrays = await Promise.all(sessionPromises);
  
  // Flatten all sessions into a single array
  return sessionsArrays.flat();
}

// ============================================================================
// Session Detail Functions
// ============================================================================

/**
 * Get the file path for a session JSONL file
 * @param sessionId - The session ID
 * @param agentName - The agent name (defaults to 'main')
 */
export function getSessionFilePath(sessionId: string, agentName: string = 'main'): string {
  return join(homedir(), '.openclaw', 'agents', agentName, 'sessions', `${sessionId}.jsonl`);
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
 * @param sessionId - The session ID
 * @param agentName - The agent name (defaults to 'main')
 */
export async function parseSessionJSONL(sessionId: string, agentName: string = 'main'): Promise<SessionDetailResponse> {
  const filePath = getSessionFilePath(sessionId, agentName);
  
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
    agentName,
  };
}

/**
 * Check if the dist directory exists (production build)
 */
async function distExists(): Promise<boolean> {
  try {
    const distPath = resolve(process.cwd(), 'dist');
    await access(distPath);
    return true;
  } catch {
    return false;
  }
}

/**
 * Create and configure Express app
 * @param serveStatic - Whether to serve static files from dist/ (production mode)
 */
export function createApp(serveStatic: boolean = false): express.Application {
  const app = express();

  // Enable CORS for local development (Vite dev server)
  app.use(
    cors({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173'],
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
      const agentName = (req.query.agent as string) || 'main';
      const sessionDetail = await parseSessionJSONL(sessionId, agentName);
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

  // In production mode, serve static files from dist/
  if (serveStatic) {
    const distPath = resolve(process.cwd(), 'dist');

    // Serve static assets with caching
    app.use(express.static(distPath, {
      maxAge: '1d',
      etag: true,
    }));

    // SPA fallback: serve index.html for all non-API routes
    // Express 5 requires named wildcard parameters
    app.get('/{*path}', (_req: Request, res: Response) => {
      res.sendFile(join(distPath, 'index.html'));
    });
  }

  return app;
}

// Export distExists for testing
export { distExists };

// Start server if run directly
const PORT = process.env.PORT ?? 3001;
const isProduction = process.env.NODE_ENV === 'production';

// Only start if this is the main module
if (import.meta.url === `file://${process.argv[1]}`) {
  // Dynamic import to avoid circular dependency issues in tests
  const { createWebSocketServer, WS_PORT } = await import('./websocket.js');

  // Check if dist folder exists for production mode
  const hasDistFolder = await distExists();
  const serveStatic = isProduction || hasDistFolder;

  const app = createApp(serveStatic);
  app.listen(PORT, () => {
    console.log(`🔍 OpenClaw Session Monitor server running on port ${PORT}`);
    console.log(`   Sessions API: http://localhost:${PORT}/api/sessions`);
    if (serveStatic) {
      console.log(`   Frontend: http://localhost:${PORT}/`);
      console.log(`   Mode: Production (serving static files from dist/)`);
    } else {
      console.log(`   Mode: Development (frontend via Vite dev server)`);
    }
  });

  // Start WebSocket server for real-time updates
  createWebSocketServer();
  console.log(`📡 WebSocket server running on port ${WS_PORT}`);
}

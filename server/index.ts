/**
 * OpenClaw Session Monitor - Backend Server
 *
 * Express server that provides API endpoints for accessing OpenClaw session data.
 */

import express, { type Request, type Response } from 'express';
import cors from 'cors';
import { exec } from 'child_process';
import { promisify } from 'util';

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

  return app;
}

// Start server if run directly
const PORT = process.env.PORT ?? 3001;

// Only start if this is the main module
if (import.meta.url === `file://${process.argv[1]}`) {
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`🔍 OpenClaw Session Monitor server running on port ${PORT}`);
    console.log(`   Sessions API: http://localhost:${PORT}/api/sessions`);
  });
}

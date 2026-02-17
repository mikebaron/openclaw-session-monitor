/**
 * WebSocket server for real-time session updates
 *
 * Broadcasts session updates to all connected clients every 3 seconds.
 */

import { WebSocketServer, WebSocket } from 'ws';
import { fetchSessions, type NormalizedSession } from './index.js';

/** Default WebSocket port */
export const WS_PORT = 3002;

/** Default broadcast interval in milliseconds */
export const BROADCAST_INTERVAL_MS = 3000;

/** Message types for WebSocket communication */
export interface WSSessionsMessage {
  type: 'sessions';
  sessions: NormalizedSession[];
  timestamp: string;
}

export interface WSErrorMessage {
  type: 'error';
  message: string;
  timestamp: string;
}

export type WSMessage = WSSessionsMessage | WSErrorMessage;

/**
 * WebSocket server wrapper with session broadcasting
 */
export class SessionWebSocketServer {
  private wss: WebSocketServer | null = null;
  private broadcastInterval: ReturnType<typeof setInterval> | null = null;
  private port: number;
  private intervalMs: number;

  constructor(port: number = WS_PORT, intervalMs: number = BROADCAST_INTERVAL_MS) {
    this.port = port;
    this.intervalMs = intervalMs;
  }

  /**
   * Start the WebSocket server and begin broadcasting
   */
  start(): void {
    if (this.wss) {
      throw new Error('WebSocket server is already running');
    }

    this.wss = new WebSocketServer({ port: this.port });

    this.wss.on('connection', (ws: WebSocket) => {
      console.log('🔌 WebSocket client connected');

      // Send initial data immediately on connection
      this.sendToClient(ws);

      ws.on('close', () => {
        console.log('🔌 WebSocket client disconnected');
      });

      ws.on('error', (error: Error) => {
        console.error('WebSocket client error:', error.message);
      });
    });

    // Start broadcasting at regular intervals
    this.broadcastInterval = setInterval(() => {
      this.broadcast();
    }, this.intervalMs);

    console.log(`📡 WebSocket server running on port ${this.port}`);
    console.log(`   Broadcasting every ${this.intervalMs / 1000} seconds`);
  }

  /**
   * Stop the WebSocket server
   */
  stop(): void {
    if (this.broadcastInterval) {
      clearInterval(this.broadcastInterval);
      this.broadcastInterval = null;
    }

    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }

  /**
   * Get the underlying WebSocketServer instance
   */
  getServer(): WebSocketServer | null {
    return this.wss;
  }

  /**
   * Get number of connected clients
   */
  getClientCount(): number {
    return this.wss?.clients.size ?? 0;
  }

  /**
   * Send session data to a specific client
   */
  private async sendToClient(ws: WebSocket): Promise<void> {
    if (ws.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      const sessions = await fetchSessions();
      const message: WSSessionsMessage = {
        type: 'sessions',
        sessions,
        timestamp: new Date().toISOString(),
      };
      ws.send(JSON.stringify(message));
    } catch (error) {
      const errorMessage: WSErrorMessage = {
        type: 'error',
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };
      ws.send(JSON.stringify(errorMessage));
    }
  }

  /**
   * Broadcast session data to all connected clients
   */
  async broadcast(): Promise<void> {
    if (!this.wss || this.wss.clients.size === 0) {
      return;
    }

    try {
      const sessions = await fetchSessions();
      const message: WSSessionsMessage = {
        type: 'sessions',
        sessions,
        timestamp: new Date().toISOString(),
      };
      const data = JSON.stringify(message);

      this.wss.clients.forEach((client: WebSocket) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(data);
        }
      });
    } catch (error) {
      const errorMessage: WSErrorMessage = {
        type: 'error',
        message: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      };
      const data = JSON.stringify(errorMessage);

      this.wss.clients.forEach((client: WebSocket) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(data);
        }
      });
    }
  }
}

/**
 * Create and start a WebSocket server
 */
export function createWebSocketServer(
  port: number = WS_PORT,
  intervalMs: number = BROADCAST_INTERVAL_MS
): SessionWebSocketServer {
  const server = new SessionWebSocketServer(port, intervalMs);
  server.start();
  return server;
}

// Start WebSocket server if run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  createWebSocketServer();
}

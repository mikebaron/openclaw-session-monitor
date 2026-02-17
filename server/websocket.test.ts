import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { WebSocket } from 'ws';
import {
  SessionWebSocketServer,
  WS_PORT,
  BROADCAST_INTERVAL_MS,
  type WSSessionsMessage,
  type WSErrorMessage,
} from './websocket.js';

// Mock the fetchSessions function
vi.mock('./index.js', () => ({
  fetchSessions: vi.fn(),
}));

// Get mocked function
import { fetchSessions } from './index.js';
const mockFetchSessions = vi.mocked(fetchSessions);

const mockSessions = [
  {
    key: 'test-session',
    sessionId: 'sess-123',
    model: 'claude-sonnet-4-5',
    totalTokens: 1000,
    inputTokens: 600,
    outputTokens: 400,
    updatedAt: '2026-02-17T12:00:00.000Z',
    contextTokens: 800,
    abortedLastRun: false,
    systemSent: true,
    ageMs: 60000,
    kind: 'main',
  },
];

describe('WebSocket Server', () => {
  let server: SessionWebSocketServer;

  beforeEach(() => {
    vi.resetAllMocks();
    mockFetchSessions.mockResolvedValue(mockSessions);
  });

  afterEach(() => {
    if (server) {
      server.stop();
    }
  });

  describe('SessionWebSocketServer', () => {
    it('exports WS_PORT as 3002', () => {
      expect(WS_PORT).toBe(3002);
    });

    it('exports BROADCAST_INTERVAL_MS as 3000', () => {
      expect(BROADCAST_INTERVAL_MS).toBe(3000);
    });

    it('creates server on specified port', () => {
      server = new SessionWebSocketServer(3003);
      server.start();

      const wss = server.getServer();
      expect(wss).not.toBeNull();
    });

    it('throws error if started twice', () => {
      server = new SessionWebSocketServer(3003);
      server.start();

      expect(() => server.start()).toThrow('WebSocket server is already running');
    });

    it('returns client count of 0 when no clients connected', () => {
      server = new SessionWebSocketServer(3003);
      server.start();

      expect(server.getClientCount()).toBe(0);
    });

    it('stops server cleanly', () => {
      server = new SessionWebSocketServer(3003);
      server.start();
      server.stop();

      expect(server.getServer()).toBeNull();
    });

    it('can be stopped even if not started', () => {
      server = new SessionWebSocketServer(3003);
      // Should not throw
      server.stop();
      expect(server.getServer()).toBeNull();
    });
  });

  describe('WebSocket Client Connection', () => {
    it('accepts WebSocket connections', async () => {
      server = new SessionWebSocketServer(3004);
      server.start();

      const client = new WebSocket('ws://localhost:3004');

      await new Promise<void>((resolve, reject) => {
        client.on('open', () => resolve());
        client.on('error', reject);
      });

      expect(client.readyState).toBe(WebSocket.OPEN);
      expect(server.getClientCount()).toBe(1);

      client.close();
    });

    it('sends initial session data on connection', async () => {
      server = new SessionWebSocketServer(3005);
      server.start();

      const client = new WebSocket('ws://localhost:3005');
      const messagePromise = new Promise<WSSessionsMessage>((resolve, reject) => {
        client.on('message', (data) => {
          try {
            const parsed = JSON.parse(data.toString()) as WSSessionsMessage;
            resolve(parsed);
          } catch (e) {
            reject(e);
          }
        });
        client.on('error', reject);
      });

      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const message = await messagePromise;

      expect(message.type).toBe('sessions');
      expect(message.sessions).toEqual(mockSessions);
      expect(message.timestamp).toBeDefined();

      client.close();
    });

    it('sends error message when fetchSessions fails', async () => {
      mockFetchSessions.mockRejectedValueOnce(new Error('CLI not available'));

      server = new SessionWebSocketServer(3006);
      server.start();

      const client = new WebSocket('ws://localhost:3006');
      const messagePromise = new Promise<WSErrorMessage>((resolve, reject) => {
        client.on('message', (data) => {
          try {
            const parsed = JSON.parse(data.toString()) as WSErrorMessage;
            resolve(parsed);
          } catch (e) {
            reject(e);
          }
        });
        client.on('error', reject);
      });

      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      const message = await messagePromise;

      expect(message.type).toBe('error');
      expect(message.message).toBe('CLI not available');

      client.close();
    });

    it('decrements client count on disconnect', async () => {
      server = new SessionWebSocketServer(3007);
      server.start();

      const client = new WebSocket('ws://localhost:3007');

      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      expect(server.getClientCount()).toBe(1);

      client.close();

      // Wait for close to propagate
      await new Promise((resolve) => setTimeout(resolve, 100));

      expect(server.getClientCount()).toBe(0);
    });
  });

  describe('Broadcasting', () => {
    it('broadcasts to all connected clients', async () => {
      server = new SessionWebSocketServer(3008, 1000000); // Long interval, we'll manually broadcast
      server.start();

      // Set up message collectors before connecting
      const messages1: WSSessionsMessage[] = [];
      const messages2: WSSessionsMessage[] = [];

      const client1 = new WebSocket('ws://localhost:3008');
      const client2 = new WebSocket('ws://localhost:3008');

      // Set up listeners immediately
      client1.on('message', (data) => {
        messages1.push(JSON.parse(data.toString()) as WSSessionsMessage);
      });
      client2.on('message', (data) => {
        messages2.push(JSON.parse(data.toString()) as WSSessionsMessage);
      });

      // Wait for connections
      await Promise.all([
        new Promise<void>((resolve) => client1.on('open', () => resolve())),
        new Promise<void>((resolve) => client2.on('open', () => resolve())),
      ]);

      // Wait a bit for initial messages
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(server.getClientCount()).toBe(2);

      // Record how many messages we have before broadcast
      const initialCount1 = messages1.length;
      const initialCount2 = messages2.length;

      // Trigger manual broadcast
      await server.broadcast();

      // Wait a bit for broadcast messages
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Should have received at least one more message each
      expect(messages1.length).toBeGreaterThan(initialCount1);
      expect(messages2.length).toBeGreaterThan(initialCount2);

      // Last message should be sessions type
      expect(messages1[messages1.length - 1].type).toBe('sessions');
      expect(messages2[messages2.length - 1].type).toBe('sessions');

      client1.close();
      client2.close();
    });

    it('does not throw when broadcasting with no clients', async () => {
      server = new SessionWebSocketServer(3009);
      server.start();

      // Should not throw
      await server.broadcast();
    });

    it('handles broadcast errors gracefully', async () => {
      // Mock to always fail
      mockFetchSessions.mockRejectedValue(new Error('Fetch failed'));

      server = new SessionWebSocketServer(3010, 1000000);
      server.start();

      const messages: WSErrorMessage[] = [];
      const client = new WebSocket('ws://localhost:3010');

      client.on('message', (data) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'error') {
          messages.push(msg as WSErrorMessage);
        }
      });

      await new Promise<void>((resolve) => {
        client.on('open', () => resolve());
      });

      // Wait for initial message
      await new Promise((resolve) => setTimeout(resolve, 50));

      // Should have received at least one error message
      expect(messages.length).toBeGreaterThanOrEqual(1);
      expect(messages[0].type).toBe('error');
      expect(messages[0].message).toBe('Fetch failed');

      client.close();
    });
  });
});

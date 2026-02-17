/**
 * Tests for OpenClaw Session Monitor backend server
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import {
  createApp,
  normalizeSession,
  type RawSession,
  type NormalizedSession,
} from './index.js';

// Mock child_process exec
vi.mock('child_process', () => ({
  exec: vi.fn(),
}));

import { exec } from 'child_process';

const mockExec = vi.mocked(exec);

describe('normalizeSession', () => {
  it('should convert raw session to normalized format', () => {
    const raw: RawSession = {
      key: 'agent:main:test',
      kind: 'direct',
      updatedAt: 1771301684407,
      ageMs: 506743,
      sessionId: 'test-session-123',
      systemSent: true,
      abortedLastRun: false,
      inputTokens: 186,
      outputTokens: 5617,
      totalTokens: 116395,
      totalTokensFresh: true,
      model: 'claude-sonnet-4-5',
      contextTokens: 200000,
    };

    const normalized = normalizeSession(raw);

    expect(normalized).toEqual({
      key: 'agent:main:test',
      sessionId: 'test-session-123',
      model: 'claude-sonnet-4-5',
      totalTokens: 116395,
      inputTokens: 186,
      outputTokens: 5617,
      updatedAt: new Date(1771301684407).toISOString(),
      contextTokens: 200000,
      abortedLastRun: false,
      systemSent: true,
      ageMs: 506743,
      kind: 'direct',
    });
  });

  it('should default abortedLastRun to false if undefined', () => {
    const raw: RawSession = {
      key: 'test-key',
      kind: 'direct',
      updatedAt: Date.now(),
      ageMs: 1000,
      sessionId: 'test-123',
      systemSent: true,
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
      model: 'claude-sonnet-4-5',
      contextTokens: 100000,
    };

    const normalized = normalizeSession(raw);
    expect(normalized.abortedLastRun).toBe(false);
  });

  it('should convert updatedAt timestamp to ISO string', () => {
    const timestamp = 1771301684407;
    const raw: RawSession = {
      key: 'test-key',
      kind: 'direct',
      updatedAt: timestamp,
      ageMs: 1000,
      sessionId: 'test-123',
      systemSent: true,
      abortedLastRun: false,
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
      model: 'claude-opus-4-5',
      contextTokens: 200000,
    };

    const normalized = normalizeSession(raw);
    // Verify it's a valid ISO string matching the timestamp
    expect(normalized.updatedAt).toBe(new Date(timestamp).toISOString());
  });
});

describe('GET /api/health', () => {
  it('should return health status', async () => {
    const app = createApp();

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(response.body.timestamp).toBeDefined();
  });
});

describe('GET /api/sessions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should return normalized sessions array', async () => {
    const mockResponse = {
      path: '/test/sessions.json',
      count: 1,
      activeMinutes: 120,
      sessions: [
        {
          key: 'agent:main:test',
          kind: 'direct',
          updatedAt: 1771301684407,
          ageMs: 506743,
          sessionId: 'test-session-123',
          systemSent: true,
          abortedLastRun: false,
          inputTokens: 100,
          outputTokens: 500,
          totalTokens: 600,
          model: 'claude-sonnet-4-5',
          contextTokens: 200000,
        },
      ],
    };

    mockExec.mockImplementation((_cmd, callback) => {
      (callback as (error: Error | null, result: { stdout: string; stderr: string }) => void)(
        null,
        { stdout: JSON.stringify(mockResponse), stderr: '' }
      );
      return {} as ReturnType<typeof exec>;
    });

    const app = createApp();
    const response = await request(app).get('/api/sessions');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBe(1);

    const session = response.body[0] as NormalizedSession;
    expect(session.key).toBe('agent:main:test');
    expect(session.sessionId).toBe('test-session-123');
    expect(session.model).toBe('claude-sonnet-4-5');
    expect(session.totalTokens).toBe(600);
    expect(session.updatedAt).toBe(new Date(1771301684407).toISOString());
  });

  it('should accept custom active minutes parameter', async () => {
    const mockResponse = {
      path: '/test/sessions.json',
      count: 0,
      activeMinutes: 60,
      sessions: [],
    };

    mockExec.mockImplementation((cmd, callback) => {
      expect(cmd).toContain('--active 60');
      (callback as (error: Error | null, result: { stdout: string; stderr: string }) => void)(
        null,
        { stdout: JSON.stringify(mockResponse), stderr: '' }
      );
      return {} as ReturnType<typeof exec>;
    });

    const app = createApp();
    const response = await request(app).get('/api/sessions?active=60');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
  });

  it('should return 500 on exec error', async () => {
    mockExec.mockImplementation((_cmd, callback) => {
      (callback as (error: Error | null, result: { stdout: string; stderr: string } | undefined) => void)(
        new Error('Command failed'),
        undefined
      );
      return {} as ReturnType<typeof exec>;
    });

    const app = createApp();
    const response = await request(app).get('/api/sessions');

    expect(response.status).toBe(500);
    expect(response.body.error).toBe('Failed to fetch sessions');
  });

  it('should return 500 on invalid JSON', async () => {
    mockExec.mockImplementation((_cmd, callback) => {
      (callback as (error: Error | null, result: { stdout: string; stderr: string }) => void)(
        null,
        { stdout: 'not valid json', stderr: '' }
      );
      return {} as ReturnType<typeof exec>;
    });

    const app = createApp();
    const response = await request(app).get('/api/sessions');

    expect(response.status).toBe(500);
    expect(response.body.error).toBe('Failed to fetch sessions');
  });

  it('should handle multiple sessions', async () => {
    const mockResponse = {
      path: '/test/sessions.json',
      count: 3,
      activeMinutes: 120,
      sessions: [
        {
          key: 'session-1',
          kind: 'direct',
          updatedAt: Date.now(),
          ageMs: 1000,
          sessionId: 'id-1',
          systemSent: true,
          abortedLastRun: false,
          inputTokens: 100,
          outputTokens: 200,
          totalTokens: 300,
          model: 'claude-sonnet-4-5',
          contextTokens: 200000,
        },
        {
          key: 'session-2',
          kind: 'direct',
          updatedAt: Date.now() - 60000,
          ageMs: 60000,
          sessionId: 'id-2',
          systemSent: false,
          inputTokens: 50,
          outputTokens: 100,
          totalTokens: 150,
          model: 'claude-opus-4-5',
          contextTokens: 200000,
        },
        {
          key: 'session-3',
          kind: 'direct',
          updatedAt: Date.now() - 120000,
          ageMs: 120000,
          sessionId: 'id-3',
          systemSent: true,
          abortedLastRun: true,
          inputTokens: 200,
          outputTokens: 400,
          totalTokens: 600,
          model: 'claude-codex',
          contextTokens: 100000,
        },
      ],
    };

    mockExec.mockImplementation((_cmd, callback) => {
      (callback as (error: Error | null, result: { stdout: string; stderr: string }) => void)(
        null,
        { stdout: JSON.stringify(mockResponse), stderr: '' }
      );
      return {} as ReturnType<typeof exec>;
    });

    const app = createApp();
    const response = await request(app).get('/api/sessions');

    expect(response.status).toBe(200);
    expect(response.body.length).toBe(3);

    const sessions = response.body as NormalizedSession[];
    expect(sessions[0].model).toBe('claude-sonnet-4-5');
    expect(sessions[1].model).toBe('claude-opus-4-5');
    expect(sessions[2].model).toBe('claude-codex');
    expect(sessions[2].abortedLastRun).toBe(true);
  });
});

describe('CORS', () => {
  it('should allow requests from localhost:5173', async () => {
    const app = createApp();

    const response = await request(app)
      .options('/api/sessions')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET');

    expect(response.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173'
    );
  });

  it('should allow requests from 127.0.0.1:5173', async () => {
    const app = createApp();

    const response = await request(app)
      .options('/api/sessions')
      .set('Origin', 'http://127.0.0.1:5173')
      .set('Access-Control-Request-Method', 'GET');

    expect(response.headers['access-control-allow-origin']).toBe(
      'http://127.0.0.1:5173'
    );
  });
});

/**
 * Tests for OpenClaw Session Monitor backend server
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import request from 'supertest';
import {
  createApp,
  normalizeSession,
  parseJSONLLine,
  extractTextContent,
  extractToolCalls,
  convertToMessage,
  getSessionFilePath,
  scanAgentDirectories,
  getAgentsBasePath,
  type RawSession,
  type NormalizedSession,
  type JSONLMessageEntry,
  type ContentBlock,
  type SessionDetailResponse,
} from './index.js';
import { homedir } from 'os';
import { join } from 'path';

// Mock child_process exec
vi.mock('child_process', () => ({
  exec: vi.fn(),
}));

// Mock fs/promises
vi.mock('fs/promises', () => ({
  readFile: vi.fn(),
  readdir: vi.fn(),
  stat: vi.fn(),
}));

import { exec } from 'child_process';
import { readFile, readdir, stat } from 'fs/promises';

const mockReadFile = vi.mocked(readFile);
const mockReaddir = vi.mocked(readdir);
const mockStat = vi.mocked(stat);

const mockExec = vi.mocked(exec);

describe('normalizeSession', () => {
  it('should convert raw session to normalized format with default agent', () => {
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
      agentName: 'main',
    });
  });

  it('should include custom agent name when provided', () => {
    const raw: RawSession = {
      key: 'test-key',
      kind: 'direct',
      updatedAt: Date.now(),
      ageMs: 1000,
      sessionId: 'test-123',
      systemSent: true,
      abortedLastRun: false,
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
      model: 'claude-sonnet-4-5',
      contextTokens: 100000,
    };

    const normalized = normalizeSession(raw, 'feature-dev_developer');
    expect(normalized.agentName).toBe('feature-dev_developer');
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
    // Mock scanAgentDirectories to return a list of agents
    mockReaddir.mockResolvedValue(['main'] as unknown as Awaited<ReturnType<typeof readdir>>);
    mockStat.mockResolvedValue({ isDirectory: () => true } as Awaited<ReturnType<typeof stat>>);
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
    expect(session.agentName).toBe('main');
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

  it('should return empty array when agent exec fails (gracefully handles per-agent errors)', async () => {
    mockExec.mockImplementation((_cmd, callback) => {
      (callback as (error: Error | null, result: { stdout: string; stderr: string } | undefined) => void)(
        new Error('Command failed'),
        undefined
      );
      return {} as ReturnType<typeof exec>;
    });

    const app = createApp();
    const response = await request(app).get('/api/sessions');

    // Individual agent errors are caught and return empty array
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('should return empty array when agent returns invalid JSON (gracefully handles per-agent errors)', async () => {
    mockExec.mockImplementation((_cmd, callback) => {
      (callback as (error: Error | null, result: { stdout: string; stderr: string }) => void)(
        null,
        { stdout: 'not valid json', stderr: '' }
      );
      return {} as ReturnType<typeof exec>;
    });

    const app = createApp();
    const response = await request(app).get('/api/sessions');

    // Individual agent errors are caught and return empty array
    expect(response.status).toBe(200);
    expect(response.body).toEqual([]);
  });

  it('should return 500 when scanAgentDirectories fails', async () => {
    // Override the readdir mock to throw an error (not ENOENT which falls back to ['main'])
    mockReaddir.mockRejectedValue(new Error('Permission denied'));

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

// ============================================================================
// Session Detail Tests
// ============================================================================

describe('getAgentsBasePath', () => {
  it('should return the correct agents base path', () => {
    const expectedPath = join(homedir(), '.openclaw', 'agents');
    expect(getAgentsBasePath()).toBe(expectedPath);
  });
});

describe('scanAgentDirectories', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return list of agent directories', async () => {
    mockReaddir.mockResolvedValue(['main', 'feature-dev_developer', 'bug-fix_fixer'] as unknown as Awaited<ReturnType<typeof readdir>>);
    mockStat.mockResolvedValue({ isDirectory: () => true } as Awaited<ReturnType<typeof stat>>);

    const agents = await scanAgentDirectories();
    
    expect(agents).toEqual(['main', 'feature-dev_developer', 'bug-fix_fixer']);
  });

  it('should skip hidden files like .DS_Store', async () => {
    mockReaddir.mockResolvedValue(['.DS_Store', 'main', '.hidden'] as unknown as Awaited<ReturnType<typeof readdir>>);
    mockStat.mockResolvedValue({ isDirectory: () => true } as Awaited<ReturnType<typeof stat>>);

    const agents = await scanAgentDirectories();
    
    expect(agents).toEqual(['main']);
    expect(agents).not.toContain('.DS_Store');
    expect(agents).not.toContain('.hidden');
  });

  it('should only include directories, not files', async () => {
    mockReaddir.mockResolvedValue(['main', 'some-file.txt', 'another-agent'] as unknown as Awaited<ReturnType<typeof readdir>>);
    mockStat
      .mockResolvedValueOnce({ isDirectory: () => true } as Awaited<ReturnType<typeof stat>>)
      .mockResolvedValueOnce({ isDirectory: () => false } as Awaited<ReturnType<typeof stat>>)
      .mockResolvedValueOnce({ isDirectory: () => true } as Awaited<ReturnType<typeof stat>>);

    const agents = await scanAgentDirectories();
    
    expect(agents).toEqual(['main', 'another-agent']);
  });

  it('should return ["main"] as fallback when agents directory does not exist', async () => {
    const error = new Error('ENOENT') as NodeJS.ErrnoException;
    error.code = 'ENOENT';
    mockReaddir.mockRejectedValue(error);

    const agents = await scanAgentDirectories();
    
    expect(agents).toEqual(['main']);
  });

  it('should throw other errors', async () => {
    const error = new Error('Permission denied');
    mockReaddir.mockRejectedValue(error);

    await expect(scanAgentDirectories()).rejects.toThrow('Permission denied');
  });
});

describe('getSessionFilePath', () => {
  it('should return correct path for session JSONL file with default agent', () => {
    const sessionId = 'abc123-def456';
    const expectedPath = join(homedir(), '.openclaw', 'agents', 'main', 'sessions', 'abc123-def456.jsonl');
    expect(getSessionFilePath(sessionId)).toBe(expectedPath);
  });

  it('should return correct path for session JSONL file with custom agent', () => {
    const sessionId = 'abc123-def456';
    const expectedPath = join(homedir(), '.openclaw', 'agents', 'feature-dev_developer', 'sessions', 'abc123-def456.jsonl');
    expect(getSessionFilePath(sessionId, 'feature-dev_developer')).toBe(expectedPath);
  });
});

describe('parseJSONLLine', () => {
  it('should parse valid JSON', () => {
    const line = '{"type":"message","id":"123"}';
    const result = parseJSONLLine(line);
    expect(result).toEqual({ type: 'message', id: '123' });
  });

  it('should return null for empty string', () => {
    expect(parseJSONLLine('')).toBeNull();
  });

  it('should return null for whitespace-only string', () => {
    expect(parseJSONLLine('   ')).toBeNull();
  });

  it('should return null for invalid JSON', () => {
    expect(parseJSONLLine('not valid json')).toBeNull();
  });

  it('should return null for incomplete JSON', () => {
    expect(parseJSONLLine('{"type":"message"')).toBeNull();
  });

  it('should trim whitespace before parsing', () => {
    const line = '  {"type":"test"}  ';
    const result = parseJSONLLine(line);
    expect(result).toEqual({ type: 'test' });
  });
});

describe('extractTextContent', () => {
  it('should return empty string for undefined', () => {
    expect(extractTextContent(undefined)).toBe('');
  });

  it('should return string content as-is', () => {
    expect(extractTextContent('hello world')).toBe('hello world');
  });

  it('should extract text from content array', () => {
    const content: ContentBlock[] = [
      { type: 'text', text: 'Hello' },
      { type: 'text', text: 'World' },
    ];
    expect(extractTextContent(content)).toBe('Hello\nWorld');
  });

  it('should filter out non-text content blocks', () => {
    const content: ContentBlock[] = [
      { type: 'text', text: 'Hello' },
      { type: 'toolCall', id: '123', name: 'exec', arguments: {} },
      { type: 'text', text: 'World' },
    ];
    expect(extractTextContent(content)).toBe('Hello\nWorld');
  });

  it('should handle empty content array', () => {
    expect(extractTextContent([])).toBe('');
  });

  it('should handle content array with no text blocks', () => {
    const content: ContentBlock[] = [
      { type: 'toolCall', id: '123', name: 'exec', arguments: {} },
    ];
    expect(extractTextContent(content)).toBe('');
  });
});

describe('extractToolCalls', () => {
  it('should return empty array for undefined', () => {
    expect(extractToolCalls(undefined)).toEqual([]);
  });

  it('should return empty array for string content', () => {
    expect(extractToolCalls('hello')).toEqual([]);
  });

  it('should extract tool calls from content array', () => {
    const content: ContentBlock[] = [
      { type: 'toolCall', id: 'tool1', name: 'exec', arguments: { command: 'ls' } },
      { type: 'text', text: 'Some text' },
      { type: 'toolCall', id: 'tool2', name: 'read', arguments: { path: '/tmp' } },
    ];
    
    const result = extractToolCalls(content);
    
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'tool1', name: 'exec', arguments: { command: 'ls' } });
    expect(result[1]).toEqual({ id: 'tool2', name: 'read', arguments: { path: '/tmp' } });
  });

  it('should return empty array when no tool calls present', () => {
    const content: ContentBlock[] = [
      { type: 'text', text: 'Hello' },
    ];
    expect(extractToolCalls(content)).toEqual([]);
  });
});

describe('convertToMessage', () => {
  it('should convert user message entry', () => {
    const entry: JSONLMessageEntry = {
      type: 'message',
      id: 'msg-123',
      parentId: null,
      timestamp: '2026-02-15T05:12:28.460Z',
      message: {
        role: 'user',
        content: [{ type: 'text', text: 'Hello Claude' }],
        timestamp: 1771132348460,
      },
    };

    const result = convertToMessage(entry);

    expect(result).toEqual({
      id: 'msg-123',
      role: 'user',
      content: 'Hello Claude',
      timestamp: '2026-02-15T05:12:28.460Z',
    });
  });

  it('should convert assistant message with tool calls', () => {
    const entry: JSONLMessageEntry = {
      type: 'message',
      id: 'msg-456',
      parentId: 'msg-123',
      timestamp: '2026-02-15T05:12:31.294Z',
      message: {
        role: 'assistant',
        content: [
          { type: 'toolCall', id: 'toolu_123', name: 'exec', arguments: { command: 'ls -la' } },
        ],
        usage: {
          input: 100,
          output: 50,
          totalTokens: 150,
          cost: { total: 0.01 },
        },
      },
    };

    const result = convertToMessage(entry);

    expect(result.id).toBe('msg-456');
    expect(result.role).toBe('assistant');
    expect(result.toolCalls).toHaveLength(1);
    expect(result.toolCalls![0]).toEqual({
      id: 'toolu_123',
      name: 'exec',
      arguments: { command: 'ls -la' },
    });
    expect(result.usage).toEqual({
      inputTokens: 100,
      outputTokens: 50,
      totalTokens: 150,
      cost: 0.01,
    });
  });

  it('should convert toolResult to tool role', () => {
    const entry: JSONLMessageEntry = {
      type: 'message',
      id: 'msg-789',
      parentId: 'msg-456',
      timestamp: '2026-02-15T05:12:31.325Z',
      message: {
        role: 'toolResult',
        toolCallId: 'toolu_123',
        toolName: 'exec',
        content: [{ type: 'text', text: 'file1.txt\nfile2.txt' }],
        isError: false,
        details: { exitCode: 0 },
      },
    };

    const result = convertToMessage(entry);

    expect(result.id).toBe('msg-789');
    expect(result.role).toBe('tool');
    expect(result.content).toBe('file1.txt\nfile2.txt');
    expect(result.toolCallId).toBe('toolu_123');
    expect(result.toolName).toBe('exec');
    expect(result.isError).toBe(false);
  });

  it('should handle tool result with error', () => {
    const entry: JSONLMessageEntry = {
      type: 'message',
      id: 'msg-error',
      parentId: 'msg-456',
      timestamp: '2026-02-15T05:12:31.325Z',
      message: {
        role: 'toolResult',
        toolCallId: 'toolu_123',
        toolName: 'exec',
        content: [{ type: 'text', text: 'Command failed' }],
        isError: true,
      },
    };

    const result = convertToMessage(entry);

    expect(result.isError).toBe(true);
  });

  it('should not include toolCalls if empty', () => {
    const entry: JSONLMessageEntry = {
      type: 'message',
      id: 'msg-no-tools',
      parentId: null,
      timestamp: '2026-02-15T05:12:28.460Z',
      message: {
        role: 'assistant',
        content: [{ type: 'text', text: 'Just text, no tools' }],
      },
    };

    const result = convertToMessage(entry);

    expect(result.toolCalls).toBeUndefined();
  });
});

describe('GET /api/sessions/:sessionId', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should return session detail with messages', async () => {
    const mockJSONL = [
      '{"type":"session","version":3,"id":"test-session-id","timestamp":"2026-02-15T05:12:28.457Z","cwd":"/test"}',
      '{"type":"model_change","id":"model1","parentId":null,"timestamp":"2026-02-15T05:12:28.457Z","provider":"anthropic","modelId":"claude-opus-4-5"}',
      '{"type":"message","id":"msg1","parentId":"model1","timestamp":"2026-02-15T05:12:28.460Z","message":{"role":"user","content":[{"type":"text","text":"Hello"}]}}',
      '{"type":"message","id":"msg2","parentId":"msg1","timestamp":"2026-02-15T05:12:31.294Z","message":{"role":"assistant","content":[{"type":"text","text":"Hi there!"}],"usage":{"input":10,"output":20,"totalTokens":30}}}',
    ].join('\n');

    mockReadFile.mockResolvedValue(mockJSONL);

    const app = createApp();
    const response = await request(app).get('/api/sessions/test-session-id');

    expect(response.status).toBe(200);
    
    const body = response.body as SessionDetailResponse;
    expect(body.sessionId).toBe('test-session-id');
    expect(body.createdAt).toBe('2026-02-15T05:12:28.457Z');
    expect(body.model).toBe('claude-opus-4-5');
    expect(body.messageCount).toBe(2);
    expect(body.messages).toHaveLength(2);
    expect(body.agentName).toBe('main');
    
    expect(body.messages[0].role).toBe('user');
    expect(body.messages[0].content).toBe('Hello');
    
    expect(body.messages[1].role).toBe('assistant');
    expect(body.messages[1].content).toBe('Hi there!');
    expect(body.messages[1].usage).toEqual({
      inputTokens: 10,
      outputTokens: 20,
      totalTokens: 30,
      cost: undefined,
    });
  });

  it('should accept agent query parameter', async () => {
    const mockJSONL = [
      '{"type":"session","version":3,"id":"custom-agent-session","timestamp":"2026-02-15T05:12:28.457Z","cwd":"/test"}',
      '{"type":"model_change","id":"model1","parentId":null,"timestamp":"2026-02-15T05:12:28.457Z","provider":"anthropic","modelId":"claude-sonnet-4-5"}',
    ].join('\n');

    mockReadFile.mockResolvedValue(mockJSONL);

    const app = createApp();
    const response = await request(app).get('/api/sessions/custom-agent-session?agent=feature-dev_developer');

    expect(response.status).toBe(200);
    
    const body = response.body as SessionDetailResponse;
    expect(body.sessionId).toBe('custom-agent-session');
    expect(body.agentName).toBe('feature-dev_developer');
    
    // Verify the correct path was used
    const expectedPath = join(homedir(), '.openclaw', 'agents', 'feature-dev_developer', 'sessions', 'custom-agent-session.jsonl');
    expect(mockReadFile).toHaveBeenCalledWith(expectedPath, 'utf-8');
  });

  it('should include tool calls and results in response', async () => {
    const mockJSONL = [
      '{"type":"session","version":3,"id":"tool-session","timestamp":"2026-02-15T05:00:00.000Z","cwd":"/test"}',
      '{"type":"model_change","id":"model1","parentId":null,"timestamp":"2026-02-15T05:00:00.000Z","provider":"anthropic","modelId":"claude-sonnet-4-5"}',
      '{"type":"message","id":"msg1","parentId":"model1","timestamp":"2026-02-15T05:00:01.000Z","message":{"role":"user","content":[{"type":"text","text":"Run ls"}]}}',
      '{"type":"message","id":"msg2","parentId":"msg1","timestamp":"2026-02-15T05:00:02.000Z","message":{"role":"assistant","content":[{"type":"toolCall","id":"toolu_abc","name":"exec","arguments":{"command":"ls"}}]}}',
      '{"type":"message","id":"msg3","parentId":"msg2","timestamp":"2026-02-15T05:00:03.000Z","message":{"role":"toolResult","toolCallId":"toolu_abc","toolName":"exec","content":[{"type":"text","text":"file1.txt\\nfile2.txt"}],"isError":false}}',
    ].join('\n');

    mockReadFile.mockResolvedValue(mockJSONL);

    const app = createApp();
    const response = await request(app).get('/api/sessions/tool-session');

    expect(response.status).toBe(200);
    
    const body = response.body as SessionDetailResponse;
    expect(body.messages).toHaveLength(3);
    
    // Assistant message with tool call
    const assistantMsg = body.messages[1];
    expect(assistantMsg.role).toBe('assistant');
    expect(assistantMsg.toolCalls).toHaveLength(1);
    expect(assistantMsg.toolCalls![0].name).toBe('exec');
    expect(assistantMsg.toolCalls![0].arguments).toEqual({ command: 'ls' });
    
    // Tool result
    const toolMsg = body.messages[2];
    expect(toolMsg.role).toBe('tool');
    expect(toolMsg.toolCallId).toBe('toolu_abc');
    expect(toolMsg.toolName).toBe('exec');
    expect(toolMsg.isError).toBe(false);
  });

  it('should return 404 for missing session', async () => {
    const error = new Error('ENOENT: no such file or directory') as NodeJS.ErrnoException;
    error.code = 'ENOENT';
    mockReadFile.mockRejectedValue(error);

    const app = createApp();
    const response = await request(app).get('/api/sessions/nonexistent-session');

    expect(response.status).toBe(404);
    expect(response.body.error).toBe('Session not found');
    expect(response.body.sessionId).toBe('nonexistent-session');
  });

  it('should handle malformed JSONL lines gracefully', async () => {
    const mockJSONL = [
      '{"type":"session","version":3,"id":"malformed-test","timestamp":"2026-02-15T05:00:00.000Z","cwd":"/test"}',
      '{"type":"model_change","id":"model1","parentId":null,"timestamp":"2026-02-15T05:00:00.000Z","provider":"anthropic","modelId":"claude-opus-4-5"}',
      'this is not valid json',
      '{"type":"message","id":"msg1","parentId":"model1","timestamp":"2026-02-15T05:00:01.000Z","message":{"role":"user","content":[{"type":"text","text":"Hello"}]}}',
      '{"incomplete json',
      '',
      '{"type":"message","id":"msg2","parentId":"msg1","timestamp":"2026-02-15T05:00:02.000Z","message":{"role":"assistant","content":[{"type":"text","text":"World"}]}}',
    ].join('\n');

    mockReadFile.mockResolvedValue(mockJSONL);

    const app = createApp();
    const response = await request(app).get('/api/sessions/malformed-test');

    expect(response.status).toBe(200);
    
    const body = response.body as SessionDetailResponse;
    // Should still parse valid messages, skipping malformed lines
    expect(body.sessionId).toBe('malformed-test');
    expect(body.messageCount).toBe(2);
    expect(body.messages[0].content).toBe('Hello');
    expect(body.messages[1].content).toBe('World');
  });

  it('should return 500 for other errors', async () => {
    mockReadFile.mockRejectedValue(new Error('Permission denied'));

    const app = createApp();
    const response = await request(app).get('/api/sessions/error-session');

    expect(response.status).toBe(500);
    expect(response.body.error).toBe('Failed to fetch session detail');
    expect(response.body.message).toBe('Permission denied');
  });

  it('should handle empty session file', async () => {
    mockReadFile.mockResolvedValue('');

    const app = createApp();
    const response = await request(app).get('/api/sessions/empty-session');

    expect(response.status).toBe(200);
    
    const body = response.body as SessionDetailResponse;
    expect(body.sessionId).toBe('empty-session');
    expect(body.messages).toEqual([]);
    expect(body.messageCount).toBe(0);
  });
});

describe('Production Mode', () => {
  describe('createApp with serveStatic', () => {
    it('should create app without static serving when serveStatic is false', () => {
      const app = createApp(false);
      expect(app).toBeDefined();
    });

    it('should create app with static serving when serveStatic is true', () => {
      const app = createApp(true);
      expect(app).toBeDefined();
    });

    it('should still respond to API endpoints with serveStatic enabled', async () => {
      const sessions = [
        {
          key: 'test-key',
          kind: 'session',
          updatedAt: Date.now(),
          ageMs: 1000,
          sessionId: 'test-session',
          systemSent: true,
          inputTokens: 100,
          outputTokens: 50,
          totalTokens: 150,
          model: 'test-model',
          contextTokens: 1000,
        },
      ];

      mockReaddir.mockResolvedValueOnce(['main'] as unknown as Awaited<ReturnType<typeof readdir>>);
      mockStat.mockResolvedValueOnce({ isDirectory: () => true } as Awaited<ReturnType<typeof stat>>);
      mockExec.mockImplementation((_cmd, callback) => {
        if (typeof callback === 'function') {
          callback(null, { stdout: JSON.stringify({ path: '/test', count: 1, activeMinutes: 120, sessions }), stderr: '' });
        }
        return {} as ReturnType<typeof exec>;
      });

      const app = createApp(true);
      const response = await request(app).get('/api/sessions');
      expect(response.status).toBe(200);
      expect(response.body).toBeInstanceOf(Array);
    });

    it('should return health check in production mode', async () => {
      const app = createApp(true);
      const response = await request(app).get('/api/health');
      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('status', 'ok');
    });
  });

  describe('CORS configuration', () => {
    it('should include preview server port in CORS origins', async () => {
      const app = createApp(false);
      const response = await request(app)
        .get('/api/health')
        .set('Origin', 'http://localhost:4173');
      expect(response.status).toBe(200);
    });
  });
});

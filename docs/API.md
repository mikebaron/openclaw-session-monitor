# API Reference

OpenClaw Session Monitor exposes a REST API and WebSocket connection for accessing session data.

## Base URLs

| Service | URL | Description |
|---------|-----|-------------|
| REST API | `http://localhost:3001/api` | HTTP endpoints |
| WebSocket | `ws://localhost:3002` | Real-time updates |

## REST API Endpoints

### Health Check

Check if the server is running.

```
GET /api/health
```

#### Response

```json
{
  "status": "ok",
  "timestamp": "2024-02-18T08:00:00.000Z"
}
```

#### Status Codes

| Code | Description |
|------|-------------|
| 200 | Server is healthy |

#### Example

```bash
curl http://localhost:3001/api/health
```

---

### List Sessions

Get all active sessions across all agents.

```
GET /api/sessions
```

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `active` | number | `120` | Show sessions active within this many minutes |

#### Response

Returns an array of normalized session objects.

```json
[
  {
    "key": "session-abc123",
    "sessionId": "abc123",
    "model": "claude-3-sonnet",
    "totalTokens": 1500,
    "inputTokens": 1000,
    "outputTokens": 500,
    "updatedAt": "2024-02-18T08:00:00.000Z",
    "contextTokens": 1500,
    "abortedLastRun": false,
    "systemSent": true,
    "ageMs": 60000,
    "kind": "chat",
    "agentName": "main"
  },
  {
    "key": "session-def456",
    "sessionId": "def456",
    "model": "claude-3-opus",
    "totalTokens": 5000,
    "inputTokens": 3000,
    "outputTokens": 2000,
    "updatedAt": "2024-02-18T07:55:00.000Z",
    "contextTokens": 5000,
    "abortedLastRun": false,
    "systemSent": true,
    "ageMs": 360000,
    "kind": "chat",
    "agentName": "feature-dev_developer"
  }
]
```

#### Session Object Fields

| Field | Type | Description |
|-------|------|-------------|
| `key` | string | Unique session key |
| `sessionId` | string | Human-readable session ID |
| `model` | string | Model being used (e.g., "claude-3-sonnet") |
| `totalTokens` | number | Total tokens used in session |
| `inputTokens` | number | Input/prompt tokens used |
| `outputTokens` | number | Output/completion tokens used |
| `updatedAt` | string | ISO 8601 timestamp of last update |
| `contextTokens` | number | Tokens currently in context window |
| `abortedLastRun` | boolean | Whether the last run was aborted |
| `systemSent` | boolean | Whether the system prompt has been sent |
| `ageMs` | number | Age of session in milliseconds |
| `kind` | string | Session kind (e.g., "chat") |
| `agentName` | string | Name of the agent (e.g., "main") |

#### Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 500 | Server error (e.g., OpenClaw CLI failed) |

#### Examples

```bash
# Get all active sessions (default: last 120 minutes)
curl http://localhost:3001/api/sessions

# Get sessions from last 30 minutes
curl http://localhost:3001/api/sessions?active=30

# Get sessions from last 24 hours
curl http://localhost:3001/api/sessions?active=1440
```

---

### Get Session Detail

Get full conversation history and details for a specific session.

```
GET /api/sessions/:sessionId
```

#### Path Parameters

| Parameter | Type | Description |
|-----------|------|-------------|
| `sessionId` | string | The session ID |

#### Query Parameters

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `agent` | string | `main` | Agent name where the session is located |

#### Response

```json
{
  "sessionId": "abc123",
  "createdAt": "2024-02-18T07:00:00.000Z",
  "model": "claude-3-sonnet",
  "messages": [
    {
      "id": "msg-1",
      "role": "user",
      "content": "Hello, how are you?",
      "timestamp": "2024-02-18T07:00:01.000Z"
    },
    {
      "id": "msg-2",
      "role": "assistant",
      "content": "I'm doing well, thank you! How can I help you today?",
      "timestamp": "2024-02-18T07:00:02.000Z",
      "usage": {
        "inputTokens": 10,
        "outputTokens": 15,
        "totalTokens": 25,
        "cost": 0.0001
      }
    },
    {
      "id": "msg-3",
      "role": "assistant",
      "content": "Let me check that file for you.",
      "timestamp": "2024-02-18T07:00:05.000Z",
      "toolCalls": [
        {
          "id": "call-1",
          "name": "read_file",
          "arguments": {
            "path": "/etc/hosts"
          }
        }
      ]
    },
    {
      "id": "msg-4",
      "role": "tool",
      "content": "127.0.0.1 localhost\n::1 localhost",
      "timestamp": "2024-02-18T07:00:06.000Z",
      "toolCallId": "call-1",
      "toolName": "read_file",
      "isError": false
    }
  ],
  "messageCount": 4,
  "agentName": "main"
}
```

#### Session Detail Fields

| Field | Type | Description |
|-------|------|-------------|
| `sessionId` | string | The session ID |
| `createdAt` | string | ISO 8601 timestamp when session was created |
| `model` | string | Primary model used in session |
| `messages` | array | Array of message objects |
| `messageCount` | number | Total number of messages |
| `agentName` | string | Agent name |

#### Message Object Fields

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Unique message ID |
| `role` | string | Message role: "user", "assistant", "tool", "system" |
| `content` | string | Message content (text) |
| `timestamp` | string | ISO 8601 timestamp |
| `toolCalls` | array | (Optional) Tool calls made by assistant |
| `toolCallId` | string | (Optional) Tool call ID this message responds to |
| `toolName` | string | (Optional) Name of the tool that was called |
| `isError` | boolean | (Optional) Whether tool call resulted in error |
| `usage` | object | (Optional) Token usage for this message |

#### Tool Call Object

| Field | Type | Description |
|-------|------|-------------|
| `id` | string | Unique tool call ID |
| `name` | string | Name of the tool |
| `arguments` | object | Arguments passed to the tool |

#### Usage Object

| Field | Type | Description |
|-------|------|-------------|
| `inputTokens` | number | Input tokens for this message |
| `outputTokens` | number | Output tokens for this message |
| `totalTokens` | number | Total tokens for this message |
| `cost` | number | (Optional) Cost in USD |

#### Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 404 | Session not found |
| 500 | Server error |

#### Error Response (404)

```json
{
  "error": "Session not found",
  "sessionId": "nonexistent-session"
}
```

#### Error Response (500)

```json
{
  "error": "Failed to fetch session detail",
  "message": "Permission denied"
}
```

#### Examples

```bash
# Get session detail from main agent
curl http://localhost:3001/api/sessions/abc123

# Get session detail from specific agent
curl http://localhost:3001/api/sessions/abc123?agent=feature-dev_developer
```

---

## WebSocket API

Real-time session updates via WebSocket connection.

### Connection

```
ws://localhost:3002
```

#### JavaScript Example

```javascript
const ws = new WebSocket('ws://localhost:3002');

ws.onopen = () => {
  console.log('Connected to session monitor');
};

ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  
  if (data.type === 'sessions') {
    console.log('Sessions updated:', data.sessions);
  } else if (data.type === 'error') {
    console.error('Error:', data.message);
  }
};

ws.onclose = () => {
  console.log('Disconnected from session monitor');
};
```

### Message Types

#### Sessions Message

Broadcast every 3 seconds with current session data.

```json
{
  "type": "sessions",
  "sessions": [
    {
      "key": "session-abc123",
      "sessionId": "abc123",
      "model": "claude-3-sonnet",
      "totalTokens": 1500,
      "inputTokens": 1000,
      "outputTokens": 500,
      "updatedAt": "2024-02-18T08:00:00.000Z",
      "contextTokens": 1500,
      "abortedLastRun": false,
      "systemSent": true,
      "ageMs": 60000,
      "kind": "chat",
      "agentName": "main"
    }
  ],
  "timestamp": "2024-02-18T08:00:03.000Z"
}
```

#### Error Message

Sent when there's an error fetching sessions.

```json
{
  "type": "error",
  "message": "Failed to execute openclaw command",
  "timestamp": "2024-02-18T08:00:03.000Z"
}
```

### Behavior

1. **Initial Data**: When a client connects, they immediately receive the current session data
2. **Broadcast Interval**: Sessions are broadcast to all clients every 3 seconds
3. **Automatic Reconnection**: Clients should implement reconnection logic for dropped connections

### Reconnection Example

```javascript
function connectWebSocket() {
  const ws = new WebSocket('ws://localhost:3002');
  
  ws.onclose = () => {
    console.log('Connection lost, reconnecting in 5 seconds...');
    setTimeout(connectWebSocket, 5000);
  };
  
  ws.onerror = (error) => {
    console.error('WebSocket error:', error);
    ws.close();
  };
  
  ws.onmessage = (event) => {
    const data = JSON.parse(event.data);
    handleSessionUpdate(data);
  };
  
  return ws;
}
```

---

## TypeScript Types

### Session Types

```typescript
interface NormalizedSession {
  key: string;
  sessionId: string;
  model: string;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  updatedAt: string;
  contextTokens: number;
  abortedLastRun: boolean;
  systemSent: boolean;
  ageMs: number;
  kind: string;
  agentName: string;
}

interface SessionDetailResponse {
  sessionId: string;
  createdAt: string;
  model: string;
  messages: ParsedMessage[];
  messageCount: number;
  agentName: string;
}

interface ParsedMessage {
  id: string;
  role: 'user' | 'assistant' | 'tool' | 'system';
  content: string;
  timestamp: string;
  toolCalls?: ToolCall[];
  toolCallId?: string;
  toolName?: string;
  isError?: boolean;
  usage?: TokenUsage;
}

interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  cost?: number;
}
```

### WebSocket Message Types

```typescript
interface WSSessionsMessage {
  type: 'sessions';
  sessions: NormalizedSession[];
  timestamp: string;
}

interface WSErrorMessage {
  type: 'error';
  message: string;
  timestamp: string;
}

type WSMessage = WSSessionsMessage | WSErrorMessage;
```

---

## Error Handling

### Common Error Responses

| HTTP Status | Error | Cause |
|-------------|-------|-------|
| 404 | Session not found | Session ID doesn't exist or session file was deleted |
| 500 | Failed to fetch sessions | OpenClaw CLI command failed |
| 500 | Failed to fetch session detail | File read error or malformed JSONL |

### Handling Errors in Code

```typescript
async function fetchSessions(): Promise<NormalizedSession[]> {
  const response = await fetch('http://localhost:3001/api/sessions');
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch sessions');
  }
  
  return response.json();
}

async function fetchSessionDetail(
  sessionId: string, 
  agent: string = 'main'
): Promise<SessionDetailResponse> {
  const response = await fetch(
    `http://localhost:3001/api/sessions/${sessionId}?agent=${agent}`
  );
  
  if (response.status === 404) {
    throw new Error('Session not found');
  }
  
  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch session detail');
  }
  
  return response.json();
}
```

---

## Rate Limiting

The API does not implement rate limiting. However, for optimal performance:

- **Session list**: Poll at most every 10 seconds (or use WebSocket)
- **Session detail**: Fetch on-demand only

The WebSocket provides real-time updates every 3 seconds, making polling unnecessary for session list data.

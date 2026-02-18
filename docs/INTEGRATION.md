# OpenClaw Integration Guide

This guide explains how OpenClaw Session Monitor integrates with OpenClaw and how to configure it for your environment.

## How It Works

OpenClaw Session Monitor reads session data from OpenClaw's local storage:

1. **Session Discovery**: The monitor scans `~/.openclaw/agents/` to find all agent directories
2. **Session Listing**: Uses `openclaw sessions --json` CLI command to get active sessions
3. **Session Details**: Reads JSONL files from `~/.openclaw/agents/{agent}/sessions/`
4. **Real-Time Updates**: WebSocket broadcasts session changes every 3 seconds

## Prerequisites

### OpenClaw Installation

OpenClaw must be installed and accessible from the command line:

```bash
# Verify OpenClaw is installed
openclaw --version

# Check if sessions exist
openclaw sessions --json
```

### Required Directory Structure

The monitor expects this directory structure:

```
~/.openclaw/
└── agents/
    ├── main/                    # Default agent
    │   └── sessions/
    │       ├── session-1.jsonl
    │       └── session-2.jsonl
    ├── feature-dev_developer/   # Custom agent
    │   └── sessions/
    │       └── session-3.jsonl
    └── other-agent/
        └── sessions/
            └── ...
```

## Session Data Format

### Session List (from CLI)

When calling `openclaw sessions --json`, the monitor expects this format:

```json
{
  "path": "/Users/user/.openclaw/agents/main",
  "count": 2,
  "activeMinutes": 120,
  "sessions": [
    {
      "key": "session-abc123",
      "kind": "chat",
      "updatedAt": 1708234567890,
      "ageMs": 60000,
      "sessionId": "abc123",
      "systemSent": true,
      "abortedLastRun": false,
      "inputTokens": 1000,
      "outputTokens": 500,
      "totalTokens": 1500,
      "model": "claude-3-sonnet",
      "contextTokens": 1500
    }
  ]
}
```

### Session Detail (JSONL)

Each session is stored as a JSONL file with one JSON object per line:

```jsonl
{"type":"session","version":1,"id":"abc123","timestamp":"2024-02-18T00:00:00Z","cwd":"/path/to/cwd"}
{"type":"model_change","id":"m1","parentId":null,"timestamp":"2024-02-18T00:00:01Z","provider":"anthropic","modelId":"claude-3-sonnet"}
{"type":"message","id":"msg1","parentId":null,"timestamp":"2024-02-18T00:00:02Z","message":{"role":"user","content":"Hello"}}
{"type":"message","id":"msg2","parentId":"msg1","timestamp":"2024-02-18T00:00:03Z","message":{"role":"assistant","content":[{"type":"text","text":"Hi there!"}],"usage":{"input":10,"output":5,"totalTokens":15}}}
```

### Entry Types

#### Session Entry
```json
{
  "type": "session",
  "version": 1,
  "id": "session-id",
  "timestamp": "2024-02-18T00:00:00Z",
  "cwd": "/working/directory"
}
```

#### Model Change Entry
```json
{
  "type": "model_change",
  "id": "unique-id",
  "parentId": null,
  "timestamp": "2024-02-18T00:00:00Z",
  "provider": "anthropic",
  "modelId": "claude-3-sonnet"
}
```

#### Message Entry
```json
{
  "type": "message",
  "id": "msg-id",
  "parentId": "parent-msg-id",
  "timestamp": "2024-02-18T00:00:00Z",
  "message": {
    "role": "user|assistant|toolResult|system",
    "content": "string or content array",
    "toolCallId": "optional tool call ID",
    "toolName": "optional tool name",
    "isError": false,
    "usage": {
      "input": 100,
      "output": 50,
      "totalTokens": 150,
      "cost": { "total": 0.001 }
    }
  }
}
```

#### Content Array Format

Assistant messages may use content arrays instead of plain strings:

```json
{
  "content": [
    { "type": "text", "text": "I'll help you with that." },
    { "type": "toolCall", "id": "call-123", "name": "read_file", "arguments": { "path": "/etc/hosts" } }
  ]
}
```

## Multi-Agent Setup

The monitor automatically discovers all agents in `~/.openclaw/agents/`:

1. Scans the agents directory for subdirectories
2. Queries each agent separately: `openclaw sessions --json --agent {name}`
3. Merges all sessions with their agent name
4. Displays agent badges on session cards

### Agent Naming

Agent names are derived from directory names:
- `main` → Main agent (default)
- `feature-dev_developer` → Feature development developer
- `review-agent` → Review agent

## Configuration

### Environment Variables

Create a `.env` file in the project root:

```bash
# Backend server port (default: 3001)
PORT=3001

# WebSocket server port (default: 3002)
WS_PORT=3002

# How long (in minutes) to consider sessions "active" (default: 120)
ACTIVE_MINUTES=120

# For production deployments
NODE_ENV=production
```

### Frontend Configuration

For non-localhost deployments, configure the frontend:

```bash
# API URL (leave empty for same-origin)
VITE_API_URL=http://your-server:3001

# WebSocket URL (leave empty for auto-detect)
VITE_WS_URL=ws://your-server:3002
```

## Stall Detection

The monitor detects stalled sessions based on:

1. **Time Since Update**: Sessions not updated recently may be stalled
2. **Age Thresholds**:
   - Warning (yellow): Session older than 5 minutes without activity
   - Critical (red): Session older than 15 minutes without activity
3. **Aborted Flag**: If `abortedLastRun` is true, session shows error state

## Troubleshooting

### No Sessions Appearing

1. **Check OpenClaw is working**:
   ```bash
   openclaw sessions --json
   ```
   If this returns an error or empty sessions, the issue is with OpenClaw, not the monitor.

2. **Check the agents directory exists**:
   ```bash
   ls -la ~/.openclaw/agents/
   ```

3. **Verify session files exist**:
   ```bash
   ls -la ~/.openclaw/agents/main/sessions/
   ```

4. **Check the backend server is running**:
   ```bash
   curl http://localhost:3001/api/health
   ```

### WebSocket Not Connecting

1. **Check WebSocket server is running** (look for console message on startup)

2. **Check port is available**:
   ```bash
   lsof -i :3002
   ```

3. **Check firewall/security software** isn't blocking WebSocket connections

4. **Verify WebSocket URL** in browser console:
   ```javascript
   new WebSocket('ws://localhost:3002')
   ```

### Session Details Not Loading

1. **Check session file exists**:
   ```bash
   cat ~/.openclaw/agents/main/sessions/{session-id}.jsonl
   ```

2. **Verify file is valid JSONL** (one JSON object per line):
   ```bash
   head -5 ~/.openclaw/agents/main/sessions/{session-id}.jsonl | jq .
   ```

3. **Check API endpoint**:
   ```bash
   curl http://localhost:3001/api/sessions/{session-id}?agent=main
   ```

### CORS Errors

If you see CORS errors in the browser console:

1. **Check allowed origins** in `server/index.ts`
2. **Add your frontend URL** to the CORS configuration
3. **For development**, ensure you're accessing via `localhost`, not `127.0.0.1`

### Performance Issues

If the dashboard is slow:

1. **Reduce active minutes**:
   ```bash
   ACTIVE_MINUTES=30 npm run server
   ```

2. **Check number of sessions**:
   ```bash
   openclaw sessions --json | jq '.count'
   ```

3. **Clear old sessions** if there are too many

### Backend Server Won't Start

1. **Check port is available**:
   ```bash
   lsof -i :3001
   ```

2. **Check Node.js version**:
   ```bash
   node --version  # Should be 18+
   ```

3. **Reinstall dependencies**:
   ```bash
   rm -rf node_modules
   npm install
   ```

## API Rate Limiting

The monitor makes the following API calls:

- **Session list**: Once per 10 seconds (polling) + real-time via WebSocket
- **Session detail**: On-demand when user opens modal

These rates should not cause any issues with local OpenClaw operations.

## Security Considerations

1. **Local Only**: The monitor is designed for local development use
2. **No Authentication**: There's no built-in authentication
3. **Session Data**: Contains your conversation history - don't expose publicly
4. **For Production**: Add authentication before deploying to shared environments

## Getting Help

If you encounter issues not covered here:

1. Check the [API Documentation](API.md)
2. Check the browser console for errors
3. Check the server logs
4. File an issue on the repository

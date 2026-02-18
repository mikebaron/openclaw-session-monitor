# OpenClaw Session Monitor

A standalone web-based visualization plugin for monitoring active OpenClaw sessions in real-time.

## Overview

OpenClaw Session Monitor provides a beautiful, intuitive interface for visualizing and monitoring all active OpenClaw sessions at a glance. It helps identify stuck sessions, track token usage, and understand what's happening across your AI workflows.

## Screenshots

### Dashboard Overview
![Dashboard Overview](screenshots/dashboard-dark.png)
*Session monitor dashboard showing all active sessions with metrics*

### Session Card
![Session Card](screenshots/session-card-dark.png)
*Individual session card with status, model, and timing information*

### Session Detail Modal
![Session Detail Modal](screenshots/session-detail-dark.png)
*Detailed view with message history and activity timeline*

### Light Theme
The monitor also supports a light theme for better visibility in bright environments:

![Dashboard Light Theme](screenshots/dashboard-light.png)

> **Note**: To generate screenshots, run `npm run screenshots` with the server running.

## Features

### Session Management
- ✅ **US-001**: Project initialized with Vite + React + TypeScript
- ✅ **US-002**: TypeScript types for session data with type guards
- ✅ **US-003**: Express backend with sessions endpoint
- ✅ **US-004**: Session data fetching hook with auto-refresh

### Session Visualization
- ✅ **US-005**: Session card component with status indicators
- ✅ **US-006**: Session grid layout with responsive design
- ✅ **US-007**: Stall detection visual indicators (warning/critical states)
- ✅ **US-008**: Session detail endpoint for full conversation history
- ✅ **US-009**: Session detail modal with message history
- ✅ **US-014**: Session timeline visualization with activity over time

### Filtering & Organization
- ✅ **US-010**: Model filter and sort controls
- ✅ **US-012**: Multi-agent support (scan all agent directories)
- ✅ **US-013**: Session metrics dashboard header with statistics

### Real-Time Updates
- ✅ **US-011**: WebSocket for real-time session updates (3-second broadcast)

### User Interface
- ✅ **US-015**: Dark/light theme toggle with persistence

### Production & DevOps
- ✅ **US-016**: Production build configuration with optimization
- ✅ **US-017**: Comprehensive documentation (README, API docs, integration guide)
- ✅ **US-018**: Screenshot generation script for documentation

## Tech Stack

- **Frontend**: React 19 + TypeScript + Vite 7
- **Styling**: Tailwind CSS v4
- **Backend**: Express 5 + TypeScript
- **Real-Time**: WebSocket (ws)
- **Testing**: Vitest + React Testing Library

## Prerequisites

- **Node.js 18+** (LTS recommended)
- **npm 9+** (comes with Node.js)
- **OpenClaw CLI** installed and configured

Verify your setup:

```bash
node --version  # Should be v18.0.0 or higher
npm --version   # Should be v9.0.0 or higher
openclaw --version  # Should output version number
```

## Installation

```bash
# Clone the repository
git clone <repository-url>
cd openclaw-session-monitor

# Install dependencies
npm install

# Copy environment configuration
cp .env.example .env

# Start development server (frontend only)
npm run dev

# Or start both frontend and backend
npm run dev:all
```

The app will be available at http://localhost:5173 (frontend) and http://localhost:3001 (backend API).

## Development

### Available Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start Vite development server (frontend only) |
| `npm run dev:all` | Start both backend and frontend concurrently |
| `npm run server` | Start Express backend server only |
| `npm run build` | Build frontend and backend for production |
| `npm run start` | Run production server (serves built frontend) |
| `npm run start:prod` | Build and run production server |
| `npm run preview` | Preview production build with Vite |
| `npm run test` | Run all tests (client + server) |
| `npm run test:client` | Run frontend tests only |
| `npm run test:server` | Run backend tests only |
| `npm run test:watch` | Run tests in watch mode |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run lint` | Run ESLint |
| `npm run screenshots` | Generate UI screenshots for documentation |

### Development Workflow

1. Start the backend server:
   ```bash
   npm run server
   ```

2. In another terminal, start the frontend:
   ```bash
   npm run dev
   ```

3. Open http://localhost:5173 in your browser

4. Make changes - the frontend will hot-reload automatically

### Running Tests

```bash
# Run all tests once
npm test

# Run tests in watch mode during development
npm run test:watch

# Run only frontend tests
npm run test:client

# Run only backend tests
npm run test:server
```

### Type Checking

```bash
# Check types for both frontend and backend
npm run typecheck
```

## Production

### Building for Production

```bash
# Build the application
npm run build

# This creates:
# - dist/         Frontend static files
# - server/*.js   Compiled server files
```

### Running in Production

```bash
# Option 1: Build and run in one command
npm run start:prod

# Option 2: If already built
npm run start
```

The production server:
- Serves the frontend from `dist/`
- Provides the API at `/api/*`
- Runs WebSocket server on port 3002
- Runs on port 3001 by default (configurable via `PORT` env var)

### Environment Variables

See `.env.example` for all available configuration options:

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3001` | Backend server port |
| `WS_PORT` | `3002` | WebSocket server port |
| `VITE_API_URL` | (empty) | API URL for frontend (empty = same origin) |
| `VITE_WS_URL` | (empty) | WebSocket URL (empty = auto-detect) |
| `ACTIVE_MINUTES` | `120` | Sessions older than this are hidden |
| `NODE_ENV` | `development` | Set to `production` for production mode |

### Deployment

1. Build the application:
   ```bash
   npm run build
   ```

2. Set environment variables:
   ```bash
   export NODE_ENV=production
   export PORT=3001
   export WS_PORT=3002
   ```

3. Start the server:
   ```bash
   npm run start
   ```

4. (Optional) Use a process manager like PM2:
   ```bash
   npm install -g pm2
   pm2 start npm --name "session-monitor" -- run start
   ```

## Project Structure

```
openclaw-session-monitor/
├── src/                    # Frontend source code
│   ├── components/         # React components
│   │   ├── FilterBar.tsx         # Filter and sort controls
│   │   ├── MetricsDashboard.tsx  # Metrics header
│   │   ├── SessionCard.tsx       # Individual session card
│   │   ├── SessionDetailModal.tsx # Session detail modal
│   │   ├── SessionGrid.tsx       # Grid layout
│   │   ├── SessionTimeline.tsx   # Timeline visualization
│   │   └── ThemeToggle.tsx       # Theme switcher
│   ├── context/            # React context providers
│   │   └── ThemeContext.tsx      # Theme context
│   ├── hooks/              # Custom React hooks
│   │   ├── useSessions.ts        # Session list hook
│   │   └── useSessionDetail.ts   # Session detail hook
│   ├── types/              # TypeScript type definitions
│   │   └── session.ts            # Session types
│   ├── config.ts           # Frontend configuration
│   ├── App.tsx             # Main App component
│   ├── main.tsx            # Entry point
│   └── index.css           # Global styles
├── server/                 # Backend source code
│   ├── index.ts            # Express server & API
│   └── websocket.ts        # WebSocket server
├── docs/                   # Documentation
│   ├── API.md              # API reference
│   └── INTEGRATION.md      # Integration guide
├── public/                 # Static assets
├── dist/                   # Production build output
├── .env.example            # Environment template
├── package.json            # Dependencies and scripts
├── vite.config.ts          # Vite configuration
├── tsconfig.json           # TypeScript configuration
└── vitest.config.ts        # Vitest configuration
```

## Documentation

- [API Reference](docs/API.md) - REST API and WebSocket documentation
- [Integration Guide](docs/INTEGRATION.md) - How to integrate with OpenClaw

## Integration with OpenClaw

OpenClaw Session Monitor reads session data from OpenClaw's local session storage. See the [Integration Guide](docs/INTEGRATION.md) for detailed setup instructions.

Quick start:
1. Ensure OpenClaw is installed and has been used (sessions exist)
2. Start the session monitor: `npm run dev:all`
3. Open http://localhost:5173

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Make your changes
4. Run tests: `npm test`
5. Run type checking: `npm run typecheck`
6. Commit: `git commit -m 'feat: add my feature'`
7. Push: `git push origin feature/my-feature`
8. Create a pull request

## License

MIT

# OpenClaw Session Monitor

A standalone web-based visualization plugin for monitoring active OpenClaw sessions in real-time.

## Overview

OpenClaw Session Monitor provides a beautiful, intuitive interface for visualizing and monitoring all active OpenClaw sessions at a glance. It helps identify stuck sessions, track token usage, and understand what's happening across your AI workflows.

## Features (Planned)

- **Visual Session Representation**: Creative visualization of active sessions (node graph, timeline, or activity grid)
- **Interactive Elements**: Hover for quick preview, click for detailed view
- **Live Session Data**: Model info, current activity, live output streaming, token usage, timing, cost metrics
- **Stuck Session Detection**: Highlight stalled or stuck sessions
- **Session Details**: Full conversation history, tool calls, performance metrics

## Tech Stack

- **Frontend**: React + TypeScript + Vite
- **Styling**: Tailwind CSS
- **Testing**: Vitest + React Testing Library

## Getting Started

### Prerequisites

- Node.js 18+
- npm 9+

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd openclaw-session-monitor

# Install dependencies
npm install

# Start development server
npm run dev
```

The app will be available at http://localhost:5173

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run test` - Run tests
- `npm run test:watch` - Run tests in watch mode
- `npm run typecheck` - Run TypeScript type checking
- `npm run lint` - Run ESLint

## Project Structure

```
src/
├── api/          # API client and data fetching
├── components/   # React components
├── hooks/        # Custom React hooks
├── types/        # TypeScript type definitions
├── test/         # Test utilities and setup
├── App.tsx       # Main App component
├── main.tsx      # Entry point
└── index.css     # Global styles
```

## Integration with OpenClaw

(Coming soon - Integration guide for connecting to OpenClaw sessions API)

## License

MIT

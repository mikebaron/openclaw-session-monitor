/**
 * Frontend configuration module
 *
 * Provides centralized access to environment variables and app configuration.
 * All VITE_ prefixed variables are available at build time.
 */

/**
 * Get the API base URL
 *
 * In development, Vite's dev server proxies /api to the backend.
 * In production, the Express server serves both static files and API.
 * If VITE_API_URL is set, it will be used as the base URL.
 *
 * @returns The API base URL (empty string for same-origin, or full URL)
 */
export function getApiBaseUrl(): string {
  // Use environment variable if set
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) {
    // Remove trailing slash if present
    return envUrl.replace(/\/$/, '');
  }

  // Default to same-origin (empty string = relative URLs)
  return '';
}

/**
 * Get the WebSocket URL for real-time updates
 *
 * @returns The WebSocket URL
 */
export function getWebSocketUrl(): string {
  // Use environment variable if set
  const envUrl = import.meta.env.VITE_WS_URL;
  if (envUrl) {
    return envUrl;
  }

  // Determine WebSocket URL based on current location
  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.hostname;
    // Default WebSocket port
    const wsPort = 3002;
    return `${protocol}//${host}:${wsPort}`;
  }

  // Fallback for SSR or non-browser environments
  return 'ws://localhost:3002';
}

/**
 * Application configuration object
 */
export const config = {
  /** API base URL */
  apiBaseUrl: getApiBaseUrl(),

  /** WebSocket URL */
  wsUrl: getWebSocketUrl(),

  /** App version from build-time define */
  version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0',

  /** Whether we're in production mode */
  isProduction: import.meta.env.PROD,

  /** Whether we're in development mode */
  isDevelopment: import.meta.env.DEV,
} as const;

// TypeScript declaration for build-time define
declare const __APP_VERSION__: string;

export default config;

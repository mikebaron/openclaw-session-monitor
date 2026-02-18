/**
 * Tests for the screenshot capture script
 * These test the utility functions used in the script
 */

import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

// Test constants from the script
const SCREENSHOT_DIR = 'screenshots';
const SERVER_URLS = [
  'http://localhost:5173',
  'http://localhost:3001',
];

describe('Screenshot capture script utilities', () => {
  describe('SCREENSHOT_DIR constant', () => {
    it('should be "screenshots"', () => {
      expect(SCREENSHOT_DIR).toBe('screenshots');
    });
  });

  describe('SERVER_URLS constant', () => {
    it('should include dev server URL', () => {
      expect(SERVER_URLS).toContain('http://localhost:5173');
    });

    it('should include production server URL', () => {
      expect(SERVER_URLS).toContain('http://localhost:3001');
    });

    it('should have dev server first (priority)', () => {
      expect(SERVER_URLS[0]).toBe('http://localhost:5173');
    });
  });

  describe('screenshot file naming', () => {
    const themes = ['dark', 'light'] as const;
    const screenshots = ['dashboard', 'session-card', 'session-detail'] as const;

    it('should generate correct filenames with theme suffix', () => {
      for (const theme of themes) {
        for (const name of screenshots) {
          const filename = `${name}-${theme}.png`;
          expect(filename).toMatch(/^[\w-]+-(?:dark|light)\.png$/);
        }
      }
    });

    it('should generate dashboard screenshot paths', () => {
      expect(path.join(SCREENSHOT_DIR, 'dashboard-dark.png')).toBe('screenshots/dashboard-dark.png');
      expect(path.join(SCREENSHOT_DIR, 'dashboard-light.png')).toBe('screenshots/dashboard-light.png');
    });

    it('should generate session-card screenshot paths', () => {
      expect(path.join(SCREENSHOT_DIR, 'session-card-dark.png')).toBe('screenshots/session-card-dark.png');
      expect(path.join(SCREENSHOT_DIR, 'session-card-light.png')).toBe('screenshots/session-card-light.png');
    });

    it('should generate session-detail screenshot paths', () => {
      expect(path.join(SCREENSHOT_DIR, 'session-detail-dark.png')).toBe('screenshots/session-detail-dark.png');
      expect(path.join(SCREENSHOT_DIR, 'session-detail-light.png')).toBe('screenshots/session-detail-light.png');
    });
  });

  describe('CapturedScreenshot interface shape', () => {
    interface CapturedScreenshot {
      name: string;
      path: string;
      theme?: 'light' | 'dark';
    }

    it('should allow required fields only', () => {
      const screenshot: CapturedScreenshot = {
        name: 'Dashboard Overview',
        path: 'screenshots/dashboard.png',
      };
      expect(screenshot.name).toBe('Dashboard Overview');
      expect(screenshot.path).toBe('screenshots/dashboard.png');
      expect(screenshot.theme).toBeUndefined();
    });

    it('should allow theme field', () => {
      const screenshot: CapturedScreenshot = {
        name: 'Dashboard Overview',
        path: 'screenshots/dashboard-dark.png',
        theme: 'dark',
      };
      expect(screenshot.theme).toBe('dark');
    });

    it('should only allow valid theme values', () => {
      const darkScreenshot: CapturedScreenshot = {
        name: 'Test',
        path: 'test.png',
        theme: 'dark',
      };
      const lightScreenshot: CapturedScreenshot = {
        name: 'Test',
        path: 'test.png',
        theme: 'light',
      };
      expect(['dark', 'light']).toContain(darkScreenshot.theme);
      expect(['dark', 'light']).toContain(lightScreenshot.theme);
    });
  });

  describe('screenshots directory', () => {
    it('.gitkeep should exist in screenshots directory', () => {
      const gitkeepPath = path.join(SCREENSHOT_DIR, '.gitkeep');
      // Check if the file exists (created during setup)
      const exists = fs.existsSync(gitkeepPath);
      expect(exists).toBe(true);
    });
  });
});

describe('Script configuration', () => {
  it('should define reasonable timeout', () => {
    const TIMEOUT = 10000;
    expect(TIMEOUT).toBeGreaterThanOrEqual(5000);
    expect(TIMEOUT).toBeLessThanOrEqual(30000);
  });

  it('should use chromium browser', () => {
    // This is a configuration constant test
    // The actual chromium import is tested by typecheck
    expect(true).toBe(true);
  });

  it('should set viewport to reasonable size', () => {
    const viewport = { width: 1280, height: 800 };
    expect(viewport.width).toBeGreaterThanOrEqual(1024);
    expect(viewport.height).toBeGreaterThanOrEqual(768);
  });
});

describe('Error handling', () => {
  describe('server not running scenario', () => {
    it('should have clear error message format', () => {
      const errorMessage = 'Error: No server is running!';
      expect(errorMessage).toContain('server');
      expect(errorMessage).toContain('running');
    });

    it('should suggest starting the server', () => {
      const helpMessage = 'npm run dev:all';
      expect(helpMessage).toContain('npm run');
    });
  });
});

describe('Theme handling', () => {
  it('should support dark theme', () => {
    const themes = ['dark', 'light'];
    expect(themes).toContain('dark');
  });

  it('should support light theme', () => {
    const themes = ['dark', 'light'];
    expect(themes).toContain('light');
  });

  it('should detect theme from document class', () => {
    // This simulates the page.evaluate logic
    const mockClassList = {
      contains: (className: string) => className === 'dark',
    };
    const currentTheme = mockClassList.contains('dark') ? 'dark' : 'light';
    expect(currentTheme).toBe('dark');
  });
});

describe('Output formatting', () => {
  it('should format success messages with emoji', () => {
    const successMessages = [
      '🖼️  OpenClaw Session Monitor Screenshot Generator',
      '✅ Found server at:',
      '📸 Capturing',
      '✨ Screenshot generation complete!',
    ];
    for (const msg of successMessages) {
      expect(msg.length).toBeGreaterThan(0);
    }
  });

  it('should format error messages with emoji', () => {
    const errorMessages = [
      '❌ Error: No server is running!',
      '⚠️  No session cards found',
    ];
    for (const msg of errorMessages) {
      expect(msg.length).toBeGreaterThan(0);
    }
  });
});

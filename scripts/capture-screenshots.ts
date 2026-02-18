#!/usr/bin/env npx tsx
/**
 * Screenshot capture script for OpenClaw Session Monitor
 * Uses Playwright to capture UI screenshots for documentation
 *
 * Usage: npm run screenshots
 * Requires: Server running at http://localhost:5173 or http://localhost:3001
 */

import { chromium } from 'playwright';
import type { Browser, Page } from 'playwright';
import * as fs from 'node:fs';
import * as path from 'node:path';

const SCREENSHOT_DIR = 'screenshots';
const TIMEOUT = 10000;

// Server URLs to try (dev server first, then production)
const SERVER_URLS = [
  'http://localhost:5173',
  'http://localhost:3001',
];

interface CapturedScreenshot {
  name: string;
  path: string;
  theme?: 'light' | 'dark';
}

/**
 * Check if a server is running at the given URL
 */
async function isServerRunning(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return response.ok || response.status === 200;
  } catch {
    return false;
  }
}

/**
 * Find a running server from the list of URLs
 */
async function findRunningServer(): Promise<string | null> {
  for (const url of SERVER_URLS) {
    if (await isServerRunning(url)) {
      return url;
    }
  }
  return null;
}

/**
 * Ensure the screenshots directory exists
 */
function ensureScreenshotDir(): void {
  if (!fs.existsSync(SCREENSHOT_DIR)) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }
}

/**
 * Get the theme toggle button and check if it exists
 */
async function hasThemeToggle(page: Page): Promise<boolean> {
  try {
    const toggle = await page.$('[data-testid="theme-toggle"]');
    return toggle !== null;
  } catch {
    return false;
  }
}

/**
 * Set the theme by clicking the toggle if needed
 */
async function setTheme(page: Page, targetTheme: 'light' | 'dark'): Promise<void> {
  // Check current theme from document root class
  // The function inside evaluate runs in the browser context where document exists
  const currentTheme = await page.evaluate((): string => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const doc = (globalThis as any).document;
    return doc.documentElement.classList.contains('dark') ? 'dark' : 'light';
  });

  if (currentTheme !== targetTheme) {
    const toggle = await page.$('[data-testid="theme-toggle"]');
    if (toggle) {
      await toggle.click();
      // Wait for theme transition
      await page.waitForTimeout(300);
    }
  }
}

/**
 * Capture dashboard overview screenshot
 */
async function captureDashboard(page: Page, theme?: 'light' | 'dark'): Promise<CapturedScreenshot> {
  const suffix = theme ? `-${theme}` : '';
  const filename = `dashboard${suffix}.png`;
  const filepath = path.join(SCREENSHOT_DIR, filename);

  // Wait for the main content to load
  await page.waitForSelector('[data-testid="metrics-dashboard"], [data-testid="session-grid"]', { 
    timeout: TIMEOUT,
    state: 'visible'
  }).catch(() => {
    // If specific testids don't exist, just wait for body
  });

  // Wait a bit for any animations
  await page.waitForTimeout(500);

  await page.screenshot({
    path: filepath,
    fullPage: false,
  });

  return { name: 'Dashboard Overview', path: filepath, theme };
}

/**
 * Capture session card close-up screenshot
 */
async function captureSessionCard(page: Page, theme?: 'light' | 'dark'): Promise<CapturedScreenshot | null> {
  const suffix = theme ? `-${theme}` : '';
  const filename = `session-card${suffix}.png`;
  const filepath = path.join(SCREENSHOT_DIR, filename);

  // Find a session card
  const card = await page.$('[data-testid="session-card"]').catch(() => null);
  
  if (!card) {
    console.log('  ⚠️  No session cards found - skipping card screenshot');
    return null;
  }

  // Scroll to the card and capture it
  await card.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);

  await card.screenshot({
    path: filepath,
  });

  return { name: 'Session Card', path: filepath, theme };
}

/**
 * Capture session detail modal screenshot
 */
async function captureSessionDetail(page: Page, theme?: 'light' | 'dark'): Promise<CapturedScreenshot | null> {
  const suffix = theme ? `-${theme}` : '';
  const filename = `session-detail${suffix}.png`;
  const filepath = path.join(SCREENSHOT_DIR, filename);

  // Find and click a session card to open the modal
  const card = await page.$('[data-testid="session-card"]').catch(() => null);
  
  if (!card) {
    console.log('  ⚠️  No session cards found - skipping detail modal screenshot');
    return null;
  }

  // Click the card to open the detail modal
  await card.click();
  
  // Wait for modal to appear
  const modal = await page.waitForSelector('[data-testid="session-detail-modal"]', {
    timeout: TIMEOUT,
    state: 'visible',
  }).catch(() => null);

  if (!modal) {
    console.log('  ⚠️  Session detail modal did not open - skipping');
    return null;
  }

  // Wait for content to load
  await page.waitForTimeout(500);

  await modal.screenshot({
    path: filepath,
  });

  // Close the modal by clicking outside or pressing Escape
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  return { name: 'Session Detail Modal', path: filepath, theme };
}

/**
 * Capture all screenshots for a given theme
 */
async function captureAllForTheme(
  page: Page,
  theme?: 'light' | 'dark'
): Promise<CapturedScreenshot[]> {
  const screenshots: CapturedScreenshot[] = [];

  if (theme) {
    await setTheme(page, theme);
    console.log(`\n📸 Capturing ${theme} theme screenshots...`);
  } else {
    console.log('\n📸 Capturing screenshots...');
  }

  // Dashboard
  const dashboard = await captureDashboard(page, theme);
  screenshots.push(dashboard);
  console.log(`  ✅ ${dashboard.name}: ${dashboard.path}`);

  // Session Card
  const card = await captureSessionCard(page, theme);
  if (card) {
    screenshots.push(card);
    console.log(`  ✅ ${card.name}: ${card.path}`);
  }

  // Session Detail Modal
  const detail = await captureSessionDetail(page, theme);
  if (detail) {
    screenshots.push(detail);
    console.log(`  ✅ ${detail.name}: ${detail.path}`);
  }

  return screenshots;
}

/**
 * Main function to capture all screenshots
 */
async function main(): Promise<void> {
  console.log('🖼️  OpenClaw Session Monitor Screenshot Generator\n');

  // Check for running server
  console.log('🔍 Looking for running server...');
  const serverUrl = await findRunningServer();

  if (!serverUrl) {
    console.error('\n❌ Error: No server is running!');
    console.error('\nPlease start the server first:');
    console.error('  npm run dev:all     # For development');
    console.error('  npm run start:prod  # For production');
    console.error(`\nExpected servers at: ${SERVER_URLS.join(' or ')}`);
    process.exit(1);
  }

  console.log(`✅ Found server at: ${serverUrl}`);

  // Ensure screenshot directory exists
  ensureScreenshotDir();

  let browser: Browser | null = null;

  try {
    // Launch browser
    console.log('\n🚀 Launching browser...');
    browser = await chromium.launch({
      headless: true,
    });

    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });

    const page = await context.newPage();

    // Navigate to the app
    console.log(`📍 Navigating to ${serverUrl}...`);
    await page.goto(serverUrl, { waitUntil: 'networkidle' });

    // Wait for app to be ready
    await page.waitForTimeout(1000);

    const allScreenshots: CapturedScreenshot[] = [];

    // Check if theme toggle exists
    const themeToggleExists = await hasThemeToggle(page);

    if (themeToggleExists) {
      // Capture both themes
      const darkScreenshots = await captureAllForTheme(page, 'dark');
      allScreenshots.push(...darkScreenshots);

      const lightScreenshots = await captureAllForTheme(page, 'light');
      allScreenshots.push(...lightScreenshots);
    } else {
      // Capture without theme variants
      const screenshots = await captureAllForTheme(page);
      allScreenshots.push(...screenshots);
    }

    // Summary
    console.log('\n✨ Screenshot generation complete!');
    console.log(`📁 Output directory: ${path.resolve(SCREENSHOT_DIR)}`);
    console.log(`📊 Generated ${allScreenshots.length} screenshot(s):\n`);

    for (const screenshot of allScreenshots) {
      const themeSuffix = screenshot.theme ? ` (${screenshot.theme})` : '';
      console.log(`   • ${screenshot.name}${themeSuffix}: ${screenshot.path}`);
    }

    console.log('');

  } catch (error) {
    console.error('\n❌ Error capturing screenshots:', error);
    process.exit(1);
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}

// Run the script
main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});

import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import App from './App'

describe('App', () => {
  beforeEach(() => {
    // Reset localStorage before each test
    localStorage.clear()
    // Reset document classes
    document.documentElement.classList.remove('light', 'dark')
  })

  it('renders OpenClaw Session Monitor heading', () => {
    render(<App />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'OpenClaw Session Monitor'
    )
  })

  it('renders the subtitle', () => {
    render(<App />)
    expect(
      screen.getByText(/Real-time visualization of active OpenClaw sessions/i)
    ).toBeInTheDocument()
  })

  it('renders the main content area', () => {
    render(<App />)
    expect(
      screen.getByText(/Session visualization coming soon/i)
    ).toBeInTheDocument()
  })

  describe('ThemeProvider integration', () => {
    it('renders theme toggle button', () => {
      render(<App />)
      expect(screen.getByTestId('theme-toggle')).toBeInTheDocument()
    })

    it('theme toggle is clickable and changes theme', () => {
      render(<App />)
      const toggle = screen.getByTestId('theme-toggle')
      
      // Default theme should be dark (shows sun icon to switch to light)
      expect(toggle.getAttribute('aria-label')).toBe('Switch to light mode')
      
      // Click to switch to light mode
      fireEvent.click(toggle)
      
      // Should now show moon icon (to switch to dark)
      expect(toggle.getAttribute('aria-label')).toBe('Switch to dark mode')
    })

    it('adds dark class to document root by default', () => {
      render(<App />)
      // Dark is the default theme
      expect(document.documentElement.classList.contains('dark')).toBe(true)
    })

    it('adds light class to document root when switched', () => {
      render(<App />)
      const toggle = screen.getByTestId('theme-toggle')
      
      fireEvent.click(toggle)
      
      expect(document.documentElement.classList.contains('light')).toBe(true)
      expect(document.documentElement.classList.contains('dark')).toBe(false)
    })

    it('persists theme preference to localStorage', () => {
      render(<App />)
      const toggle = screen.getByTestId('theme-toggle')
      
      fireEvent.click(toggle)
      
      expect(localStorage.getItem('openclaw-theme')).toBe('light')
    })

    it('uses theme-aware background styling', () => {
      render(<App />)
      const mainContainer = document.querySelector('.min-h-screen')
      expect(mainContainer).toBeInTheDocument()
      // Check for dark: prefix classes (indicating theme support)
      expect(mainContainer?.className).toContain('dark:from-slate-900')
      expect(mainContainer?.className).toContain('from-slate-100')
    })

    it('header uses theme-aware text colors', () => {
      render(<App />)
      const heading = screen.getByRole('heading', { level: 1 })
      expect(heading.className).toContain('text-slate-900')
      expect(heading.className).toContain('dark:text-white')
    })
  })
})

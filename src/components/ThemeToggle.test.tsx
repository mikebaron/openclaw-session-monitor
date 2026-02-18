import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeToggle } from './ThemeToggle';
import { ThemeProvider } from '../context/ThemeContext';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value;
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

describe('ThemeToggle', () => {
  beforeEach(() => {
    localStorageMock.clear();
    document.documentElement.classList.remove('light', 'dark');
  });

  describe('Component rendering', () => {
    it('renders with data-testid="theme-toggle"', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-toggle')).toBeInTheDocument();
    });

    it('renders as a button element', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-toggle').tagName).toBe('BUTTON');
    });

    it('has aria-label for accessibility', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      const button = screen.getByTestId('theme-toggle');
      expect(button).toHaveAttribute('aria-label');
    });

    it('accepts className prop', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle className="custom-class" />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-toggle')).toHaveClass('custom-class');
    });
  });

  describe('Icon display', () => {
    it('displays sun icon in dark mode', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('sun-icon')).toBeInTheDocument();
      expect(screen.queryByTestId('moon-icon')).not.toBeInTheDocument();
    });

    it('displays moon icon in light mode', () => {
      render(
        <ThemeProvider initialTheme="light">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('moon-icon')).toBeInTheDocument();
      expect(screen.queryByTestId('sun-icon')).not.toBeInTheDocument();
    });
  });

  describe('aria-label', () => {
    it('has "Switch to light mode" aria-label in dark mode', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-toggle')).toHaveAttribute(
        'aria-label',
        'Switch to light mode'
      );
    });

    it('has "Switch to dark mode" aria-label in light mode', () => {
      render(
        <ThemeProvider initialTheme="light">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-toggle')).toHaveAttribute(
        'aria-label',
        'Switch to dark mode'
      );
    });
  });

  describe('Click behavior', () => {
    it('clicking toggle switches theme from dark to light', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('sun-icon')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('theme-toggle'));

      expect(screen.getByTestId('moon-icon')).toBeInTheDocument();
    });

    it('clicking toggle switches theme from light to dark', () => {
      render(
        <ThemeProvider initialTheme="light">
          <ThemeToggle />
        </ThemeProvider>
      );

      expect(screen.getByTestId('moon-icon')).toBeInTheDocument();

      fireEvent.click(screen.getByTestId('theme-toggle'));

      expect(screen.getByTestId('sun-icon')).toBeInTheDocument();
    });

    it('clicking toggle updates localStorage', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      fireEvent.click(screen.getByTestId('theme-toggle'));

      expect(localStorageMock.getItem('openclaw-theme')).toBe('light');
    });

    it('clicking toggle multiple times alternates theme', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      // Start dark
      expect(screen.getByTestId('sun-icon')).toBeInTheDocument();

      // Toggle to light
      fireEvent.click(screen.getByTestId('theme-toggle'));
      expect(screen.getByTestId('moon-icon')).toBeInTheDocument();

      // Toggle back to dark
      fireEvent.click(screen.getByTestId('theme-toggle'));
      expect(screen.getByTestId('sun-icon')).toBeInTheDocument();

      // Toggle to light again
      fireEvent.click(screen.getByTestId('theme-toggle'));
      expect(screen.getByTestId('moon-icon')).toBeInTheDocument();
    });

    it('clicking toggle updates aria-label', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      const button = screen.getByTestId('theme-toggle');
      expect(button).toHaveAttribute('aria-label', 'Switch to light mode');

      fireEvent.click(button);

      expect(button).toHaveAttribute('aria-label', 'Switch to dark mode');
    });
  });

  describe('Styling', () => {
    it('has dark mode styling classes when theme is dark', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      const button = screen.getByTestId('theme-toggle');
      expect(button).toHaveClass('bg-slate-700');
    });

    it('has light mode styling classes when theme is light', () => {
      render(
        <ThemeProvider initialTheme="light">
          <ThemeToggle />
        </ThemeProvider>
      );

      const button = screen.getByTestId('theme-toggle');
      expect(button).toHaveClass('bg-slate-200');
    });

    it('has transition classes for smooth animation', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <ThemeToggle />
        </ThemeProvider>
      );

      const button = screen.getByTestId('theme-toggle');
      expect(button).toHaveClass('transition-colors');
    });
  });
});

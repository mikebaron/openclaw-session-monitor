import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import {
  ThemeProvider,
  useTheme,
  getStoredTheme,
  saveTheme,
} from './ThemeContext';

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

describe('ThemeContext', () => {
  beforeEach(() => {
    localStorageMock.clear();
    document.documentElement.classList.remove('light', 'dark');
  });

  afterEach(() => {
    localStorageMock.clear();
  });

  describe('getStoredTheme', () => {
    it('returns "dark" when localStorage is empty', () => {
      expect(getStoredTheme()).toBe('dark');
    });

    it('returns "dark" when localStorage has "dark"', () => {
      localStorageMock.setItem('openclaw-theme', 'dark');
      expect(getStoredTheme()).toBe('dark');
    });

    it('returns "light" when localStorage has "light"', () => {
      localStorageMock.setItem('openclaw-theme', 'light');
      expect(getStoredTheme()).toBe('light');
    });

    it('returns "dark" when localStorage has invalid value', () => {
      localStorageMock.setItem('openclaw-theme', 'invalid');
      expect(getStoredTheme()).toBe('dark');
    });
  });

  describe('saveTheme', () => {
    it('saves "dark" to localStorage', () => {
      saveTheme('dark');
      expect(localStorageMock.getItem('openclaw-theme')).toBe('dark');
    });

    it('saves "light" to localStorage', () => {
      saveTheme('light');
      expect(localStorageMock.getItem('openclaw-theme')).toBe('light');
    });
  });

  describe('ThemeProvider', () => {
    it('provides theme value to children', () => {
      const TestComponent = () => {
        const { theme } = useTheme();
        return <div data-testid="theme-value">{theme}</div>;
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-value')).toHaveTextContent('dark');
    });

    it('initializes with "dark" theme by default', () => {
      const TestComponent = () => {
        const { theme } = useTheme();
        return <div data-testid="theme-value">{theme}</div>;
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-value')).toHaveTextContent('dark');
    });

    it('initializes with stored theme from localStorage', () => {
      localStorageMock.setItem('openclaw-theme', 'light');

      const TestComponent = () => {
        const { theme } = useTheme();
        return <div data-testid="theme-value">{theme}</div>;
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-value')).toHaveTextContent('light');
    });

    it('accepts initialTheme prop for testing', () => {
      const TestComponent = () => {
        const { theme } = useTheme();
        return <div data-testid="theme-value">{theme}</div>;
      };

      render(
        <ThemeProvider initialTheme="light">
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-value')).toHaveTextContent('light');
    });

    it('provides toggleTheme function', () => {
      const TestComponent = () => {
        const { toggleTheme } = useTheme();
        return (
          <button onClick={toggleTheme} data-testid="toggle">
            Toggle
          </button>
        );
      };

      render(
        <ThemeProvider>
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('toggle')).toBeInTheDocument();
    });

    it('toggleTheme switches from dark to light', () => {
      const TestComponent = () => {
        const { theme, toggleTheme } = useTheme();
        return (
          <>
            <div data-testid="theme-value">{theme}</div>
            <button onClick={toggleTheme} data-testid="toggle">
              Toggle
            </button>
          </>
        );
      };

      render(
        <ThemeProvider initialTheme="dark">
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-value')).toHaveTextContent('dark');
      
      act(() => {
        screen.getByTestId('toggle').click();
      });

      expect(screen.getByTestId('theme-value')).toHaveTextContent('light');
    });

    it('toggleTheme switches from light to dark', () => {
      const TestComponent = () => {
        const { theme, toggleTheme } = useTheme();
        return (
          <>
            <div data-testid="theme-value">{theme}</div>
            <button onClick={toggleTheme} data-testid="toggle">
              Toggle
            </button>
          </>
        );
      };

      render(
        <ThemeProvider initialTheme="light">
          <TestComponent />
        </ThemeProvider>
      );

      expect(screen.getByTestId('theme-value')).toHaveTextContent('light');
      
      act(() => {
        screen.getByTestId('toggle').click();
      });

      expect(screen.getByTestId('theme-value')).toHaveTextContent('dark');
    });

    it('toggleTheme persists to localStorage', () => {
      const TestComponent = () => {
        const { toggleTheme } = useTheme();
        return (
          <button onClick={toggleTheme} data-testid="toggle">
            Toggle
          </button>
        );
      };

      render(
        <ThemeProvider initialTheme="dark">
          <TestComponent />
        </ThemeProvider>
      );

      act(() => {
        screen.getByTestId('toggle').click();
      });

      expect(localStorageMock.getItem('openclaw-theme')).toBe('light');
    });

    it('adds theme class to document root', () => {
      render(
        <ThemeProvider initialTheme="dark">
          <div>Test</div>
        </ThemeProvider>
      );

      expect(document.documentElement.classList.contains('dark')).toBe(true);
    });

    it('updates document class when theme changes', () => {
      const TestComponent = () => {
        const { toggleTheme } = useTheme();
        return (
          <button onClick={toggleTheme} data-testid="toggle">
            Toggle
          </button>
        );
      };

      render(
        <ThemeProvider initialTheme="dark">
          <TestComponent />
        </ThemeProvider>
      );

      expect(document.documentElement.classList.contains('dark')).toBe(true);
      expect(document.documentElement.classList.contains('light')).toBe(false);

      act(() => {
        screen.getByTestId('toggle').click();
      });

      expect(document.documentElement.classList.contains('light')).toBe(true);
      expect(document.documentElement.classList.contains('dark')).toBe(false);
    });
  });

  describe('useTheme', () => {
    it('throws error when used outside ThemeProvider', () => {
      const TestComponent = () => {
        useTheme();
        return <div>Test</div>;
      };

      // Suppress console.error for this test
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
      
      expect(() => render(<TestComponent />)).toThrow(
        'useTheme must be used within a ThemeProvider'
      );

      consoleSpy.mockRestore();
    });

    it('returns theme and toggleTheme from context', () => {
      const wrapper = ({ children }: { children: React.ReactNode }) => (
        <ThemeProvider initialTheme="dark">{children}</ThemeProvider>
      );

      const { result } = renderHook(() => useTheme(), { wrapper });

      expect(result.current.theme).toBe('dark');
      expect(typeof result.current.toggleTheme).toBe('function');
    });
  });
});

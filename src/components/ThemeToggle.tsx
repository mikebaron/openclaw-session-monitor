import { useTheme } from '../context/ThemeContext';

export interface ThemeToggleProps {
  /** Additional CSS classes */
  className?: string;
}

/**
 * Sun icon for dark mode (click to switch to light)
 */
function SunIcon() {
  return (
    <svg
      data-testid="sun-icon"
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
      />
    </svg>
  );
}

/**
 * Moon icon for light mode (click to switch to dark)
 */
function MoonIcon() {
  return (
    <svg
      data-testid="moon-icon"
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2}
        d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
      />
    </svg>
  );
}

/**
 * ThemeToggle button for switching between dark and light themes.
 * Displays sun icon in dark mode, moon icon in light mode.
 */
export function ThemeToggle({ className = '' }: ThemeToggleProps) {
  const { theme, toggleTheme } = useTheme();

  const ariaLabel = theme === 'dark' 
    ? 'Switch to light mode' 
    : 'Switch to dark mode';

  return (
    <button
      data-testid="theme-toggle"
      onClick={toggleTheme}
      aria-label={ariaLabel}
      className={`
        p-2 rounded-lg transition-colors duration-200
        ${theme === 'dark' 
          ? 'bg-slate-700 hover:bg-slate-600 text-yellow-400' 
          : 'bg-slate-200 hover:bg-slate-300 text-slate-700'}
        ${className}
      `.trim()}
    >
      {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
    </button>
  );
}

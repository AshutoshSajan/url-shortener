import { useEffect, useState } from 'react';

export type ThemePreference = 'light' | 'dark' | 'system';

export const THEME_STORAGE_KEY = 'theme-preference';
const VALID_PREFERENCES: readonly ThemePreference[] = ['light', 'dark', 'system'];

export function isThemePreference(value: unknown): value is ThemePreference {
  return (
    typeof value === 'string' && (VALID_PREFERENCES as readonly string[]).includes(value)
  );
}

export function normalizePreference(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : 'system';
}

export function readStoredPreference(storage: Storage = window.localStorage): ThemePreference {
  try {
    return normalizePreference(storage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

export function writeStoredPreference(
  preference: ThemePreference,
  storage: Storage = window.localStorage
): void {
  try {
    storage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be unavailable in private or embedded contexts.
  }
}

export function resolveTheme(
  preference: ThemePreference,
  query: MediaQueryList
): 'light' | 'dark' {
  if (preference !== 'system') {
    return preference;
  }

  return query.matches ? 'dark' : 'light';
}

export function applyTheme(preference: ThemePreference, query: MediaQueryList): void {
  const root = document.documentElement;
  root.dataset.theme = resolveTheme(preference, query);
  root.dataset.themePreference = preference;
}

export function getInitialPreference(): ThemePreference {
  const inlinePreference = document.documentElement.dataset.themePreference;
  return isThemePreference(inlinePreference) ? inlinePreference : readStoredPreference();
}

const THEME_OPTIONS: readonly ThemePreference[] = ['light', 'dark', 'system'];

function ThemeIcon({ preference }: { preference: ThemePreference }) {
  if (preference === 'light') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
      </svg>
    );
  }

  if (preference === 'dark') {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="3" width="20" height="14" rx="2" />
      <path d="M8 21h8M12 17v4" />
    </svg>
  );
}

export function ThemeSwitcher() {
  const [preference, setPreference] = useState<ThemePreference>(getInitialPreference);
  const [query] = useState<MediaQueryList>(() =>
    window.matchMedia('(prefers-color-scheme: dark)')
  );

  useEffect(() => {
    applyTheme(preference, query);
  }, [preference, query]);

  useEffect(() => {
    const handleChange = () => {
      if (preference === 'system') {
        applyTheme('system', query);
      }
    };

    query.addEventListener('change', handleChange);
    return () => query.removeEventListener('change', handleChange);
  }, [preference, query]);

  const selectPreference = (nextPreference: ThemePreference) => {
    writeStoredPreference(nextPreference);
    setPreference(nextPreference);
  };

  return (
    <div className="theme-switcher" role="group" aria-label="Color theme">
      {THEME_OPTIONS.map((option) => {
        const active = preference === option;
        const label = option.charAt(0).toUpperCase() + option.slice(1);

        return (
          <button
            key={option}
            type="button"
            className={`theme-option${active ? ' is-active' : ''}`}
            aria-label={`Use ${option} theme`}
            aria-pressed={active}
            title={`${label} theme`}
            onClick={() => selectPreference(option)}
          >
            <ThemeIcon preference={option} />
            <span className="theme-label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}

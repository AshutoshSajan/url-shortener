(() => {
  const STORAGE_KEY = 'theme-preference';
  const VALID_PREFERENCES = ['light', 'dark', 'system'];
  const root = document.documentElement;
  const darkModeQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  function normalizePreference(value) {
    return VALID_PREFERENCES.includes(value) ? value : 'system';
  }

  function readStoredPreference() {
    try {
      return normalizePreference(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
      return 'system';
    }
  }

  function resolveTheme(preference) {
    if (preference !== 'system') {
      return preference;
    }

    return darkModeQuery && darkModeQuery.matches ? 'dark' : 'light';
  }

  function updateButtons(preference) {
    document.querySelectorAll('[data-theme-set]').forEach((button) => {
      const isActive = button.getAttribute('data-theme-set') === preference;
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      button.classList.toggle('is-active', isActive);
    });
  }

  function applyTheme(preference, persist) {
    const normalized = normalizePreference(preference);
    root.dataset.theme = resolveTheme(normalized);
    root.dataset.themePreference = normalized;

    if (persist) {
      try {
        localStorage.setItem(STORAGE_KEY, normalized);
      } catch (error) {
        // Storage can be unavailable in private or embedded contexts.
      }
    }

    updateButtons(normalized);
  }

  function initThemeSwitcher() {
    let preference = normalizedInlinePreference();
    applyTheme(preference, false);

    document.querySelectorAll('[data-theme-set]').forEach((button) => {
      button.addEventListener('click', () => {
        const nextPreference = button.getAttribute('data-theme-set');
        if (!VALID_PREFERENCES.includes(nextPreference)) {
          return;
        }
        preference = nextPreference;
        applyTheme(preference, true);
      });
    });

    if (darkModeQuery) {
      darkModeQuery.addEventListener('change', () => {
        if (root.dataset.themePreference === 'system') {
          applyTheme('system', false);
        }
      });
    }
  }

  function normalizedInlinePreference() {
    const inlinePreference = root.dataset.themePreference;
    if (VALID_PREFERENCES.includes(inlinePreference)) {
      return inlinePreference;
    }

    return readStoredPreference();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThemeSwitcher);
  } else {
    initThemeSwitcher();
  }
})();

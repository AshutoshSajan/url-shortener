// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../src/client/App.js';
import { ApiError, apiRequest, createShortUrl, getErrorMessage, loginUser } from '../src/client/api.js';
import {
  applyTheme,
  getInitialPreference,
  isThemePreference,
  normalizePreference,
  readStoredPreference,
  resolveTheme,
  ThemeSwitcher,
  writeStoredPreference,
} from '../src/client/theme.js';

type JsonInit = {
  ok?: boolean;
  status?: number;
  jsonError?: boolean;
};

function jsonResponse(body: unknown, { ok = true, status = 200, jsonError = false }: JsonInit = {}): Response {
  return {
    ok,
    status,
    json: async () => {
      if (jsonError) {
        throw new SyntaxError('Invalid JSON');
      }
      return body;
    },
  } as Response;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function installMatchMedia(matches: boolean) {
  let currentMatches = matches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();
  const query = {
    get matches() {
      return currentMatches;
    },
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: string, listener: (event: MediaQueryListEvent) => void) => {
      listeners.delete(listener);
    }),
    dispatchEvent: vi.fn(),
  } as unknown as MediaQueryList;

  const matchMedia = vi.fn(() => query);
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: matchMedia,
  });

  return {
    query,
    matchMedia,
    triggerChange(nextMatches: boolean) {
      currentMatches = nextMatches;
      for (const listener of listeners) {
        listener({ matches: nextMatches } as MediaQueryListEvent);
      }
    },
  };
}

function renderAt(path: string) {
  window.history.pushState({}, '', path);
  return render(<App />);
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.themePreference;
  window.history.pushState({}, '', '/');
});

describe('client API helper', () => {
  it('sends JSON requests and parses successful responses', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        msg: 'Short link created',
        url: { id: '1', url: 'https://example.com', slug: 'example' },
      })
    );
    const shortened = await createShortUrl({
      url: 'https://example.com',
      slug: 'example',
    });
    expect(shortened.url.slug).toBe('example');
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/urls', {
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      body: JSON.stringify({ url: 'https://example.com', slug: 'example' }),
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        success: true,
        msg: 'Signed in successfully',
        user: {
          id: '1',
          firstName: 'Alice',
          lastName: null,
          userName: 'alice',
          email: 'alice@example.com',
        },
      })
    );
    const loggedIn = await loginUser({ email: 'alice@example.com', password: 'Password123!' });
    expect(loggedIn.msg).toBe('Signed in successfully');

    fetchMock.mockResolvedValueOnce(jsonResponse({ ok: true }));
    const generic = await apiRequest<{ ok: boolean }>('/health', { method: 'GET' });
    expect(generic).toEqual({ ok: true });

    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(apiRequest('/health', { method: 'GET' })).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      message: 'Unable to reach the server. Check your connection and try again.',
    });
  });

  it('throws ApiError with a server message or fallback status', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce(jsonResponse({ msg: 'Bad slug' }, { ok: false, status: 400 }));
    const badSlug = createShortUrl({ url: 'https://example.com', slug: 'bad' });
    await expect(badSlug).rejects.toBeInstanceOf(ApiError);
    await expect(badSlug).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Bad slug',
      status: 400,
    });

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ err: 'Server exploded' }, { ok: false, status: 500 })
    );
    await expect(
      loginUser({ email: 'alice@example.com', password: 'Password123!' })
    ).rejects.toThrow('Server exploded');

    fetchMock.mockResolvedValueOnce(
      jsonResponse(null, { ok: false, status: 503, jsonError: true })
    );
    await expect(
      apiRequest('/api/v1/urls', { method: 'POST', body: '{}' })
    ).rejects.toThrow('Request failed with status 503');
  });

  it('extracts messages from errors and non-error values', () => {
    expect(getErrorMessage(new Error('broken'))).toBe('broken');
    expect(getErrorMessage('offline')).toBe('offline');
  });
});

describe('theme utilities', () => {
  it('validates and normalizes theme preferences', () => {
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('neon')).toBe(false);
    expect(isThemePreference(42)).toBe(false);
    expect(normalizePreference('dark')).toBe('dark');
    expect(normalizePreference('invalid')).toBe('system');
  });

  it('reads and writes preferences with storage fallbacks', () => {
    localStorage.setItem('theme-preference', 'light');
    expect(readStoredPreference()).toBe('light');
    expect(readStoredPreference(localStorage)).toBe('light');

    const throwingStorage = {
      getItem: () => {
        throw new Error('storage blocked');
      },
      setItem: () => {
        throw new Error('storage blocked');
      },
    } as unknown as Storage;

    expect(readStoredPreference(throwingStorage)).toBe('system');
    expect(() => writeStoredPreference('dark', throwingStorage)).not.toThrow();

    writeStoredPreference('dark', localStorage);
    expect(localStorage.getItem('theme-preference')).toBe('dark');
  });

  it('resolves and applies themes from explicit and system preferences', () => {
    const media = installMatchMedia(true);
    expect(resolveTheme('light', media.query)).toBe('light');
    expect(resolveTheme('dark', media.query)).toBe('dark');
    expect(resolveTheme('system', media.query)).toBe('dark');

    media.triggerChange(false);
    expect(resolveTheme('system', media.query)).toBe('light');

    applyTheme('system', media.query);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.dataset.themePreference).toBe('system');

    document.documentElement.dataset.themePreference = 'dark';
    expect(getInitialPreference()).toBe('dark');

    delete document.documentElement.dataset.themePreference;
    localStorage.setItem('theme-preference', 'light');
    expect(getInitialPreference()).toBe('light');
  });

  it('switches themes, persists selection and reacts to system changes', async () => {
    const user = userEvent.setup();
    const media = installMatchMedia(false);
    localStorage.setItem('theme-preference', 'system');

    const { unmount } = render(<ThemeSwitcher />);

    expect(media.matchMedia).toHaveBeenCalledWith('(prefers-color-scheme: dark)');
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(
      screen.getByRole('button', { name: 'Use system theme' }).getAttribute('aria-pressed')
    ).toBe('true');
    expect(
      screen.getByRole('button', { name: 'Use light theme' }).getAttribute('aria-pressed')
    ).toBe('false');

    await user.click(screen.getByRole('button', { name: 'Use dark theme' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.dataset.themePreference).toBe('dark');
    expect(localStorage.getItem('theme-preference')).toBe('dark');
    expect(
      screen.getByRole('button', { name: 'Use dark theme' }).getAttribute('aria-pressed')
    ).toBe('true');

    media.triggerChange(false);
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Use system theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');

    act(() => {
      media.triggerChange(true);
    });
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Use light theme' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('theme-preference')).toBe('light');

    unmount();
  });
});

describe('application routes and layout', () => {
  it('renders the home page with navigation, theme switcher and footer', () => {
    installMatchMedia(false);
    renderAt('/');

    expect(screen.getByText('Short links,')).toBeTruthy();
    expect(screen.getByText('made simple.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Shorten' }).getAttribute('href')).toBe('/shorten');
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
    expect(screen.getByRole('link', { name: 'Get started' }).getAttribute('href')).toBe('/register');
    expect(screen.getByRole('link', { name: 'Shorten a URL' }).getAttribute('href')).toBe('/shorten');
    expect(screen.getByRole('group', { name: 'Color theme' })).toBeTruthy();
    expect(screen.getByText(/Built with React, TypeScript, Express/)).toBeTruthy();
  });

  it('renders the shorten, login and register pages', () => {
    installMatchMedia(false);

    const shorten = renderAt('/shorten');
    expect(screen.getByRole('heading', { name: 'Shorten a URL' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Shorten' }).getAttribute('aria-current')).toBe('page');
    expect(screen.queryByRole('alert')).toBeNull();
    shorten.unmount();

    const login = renderAt('/login');
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeTruthy();
    login.unmount();

    const register = renderAt('/register');
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Get started' }).getAttribute('aria-current')).toBe(
      'page'
    );
    expect(screen.getByText(/Use at least 8 characters/)).toBeTruthy();
    register.unmount();
  });

  it('navigates between pages through links and redirects unknown paths', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    renderAt('/');

    await user.click(screen.getByRole('link', { name: 'Shorten a URL' }));
    expect(screen.getByRole('heading', { name: 'Shorten a URL' })).toBeTruthy();

    await user.click(screen.getByRole('link', { name: 'Sign in' }));
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeTruthy();

    await user.click(screen.getByRole('link', { name: 'Create one' }));
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeTruthy();

    const signInLinks = screen.getAllByRole('link', { name: 'Sign in' });
    await user.click(signInLinks[1]!);
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeTruthy();

    cleanup();
    renderAt('/not-a-real-page');
    await waitFor(() => {
      expect(screen.getByText('Short links,')).toBeTruthy();
    });
  });
});

describe('shorten page form', () => {
  it('submits a URL, shows loading state and renders the created short link', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);

    renderAt('/shorten');

    await user.type(screen.getByLabelText('Destination URL'), 'https://example.com/long');
    await user.type(screen.getByLabelText('Custom slug (optional)'), 'my-link');
    await user.click(screen.getByRole('button', { name: 'Create short link' }));

    const loadingButton = await screen.findByRole('button', { name: 'Creating...' });
    expect((loadingButton as HTMLButtonElement).disabled).toBe(true);

    await act(async () => {
      pending.resolve(
        jsonResponse(
          {
            success: true,
            msg: 'Short link created',
            url: { id: '1', url: 'https://example.com/long', slug: 'my-link' },
          },
          { ok: true, status: 201 }
        )
      );
    });

    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('Short link created');
    const link = status.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/my-link');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.textContent).toBe('/my-link');
    expect(screen.getByRole('button', { name: 'Create short link' })).toBeTruthy();

    const writeText = vi.spyOn(navigator.clipboard, 'writeText');
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/my-link`);
    expect(await screen.findByRole('button', { name: 'Copied!' })).toBeTruthy();

    writeText.mockRejectedValueOnce(new Error('Clipboard blocked'));
    await user.click(screen.getByRole('button', { name: 'Copied!' }));
    expect(await screen.findByRole('button', { name: 'Copy failed' })).toBeTruthy();
  });

  it('shows server validation errors and network failures', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ success: false, msg: 'slug is required' }, { ok: false, status: 400 })
    );
    renderAt('/shorten');

    await user.type(screen.getByLabelText('Destination URL'), 'https://example.com/long');
    await user.type(screen.getByLabelText('Custom slug (optional)'), 'my-link');
    await user.click(screen.getByRole('button', { name: 'Create short link' }));

    expect((await screen.findByRole('alert')).textContent).toContain('slug is required');

    fetchMock.mockRejectedValueOnce('network down');
    await user.click(screen.getByRole('button', { name: 'Create short link' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Unable to reach the server'
    );
  });

  it('lets the server generate a slug when the custom slug is blank', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        {
          success: true,
          msg: 'Short link created',
          url: { id: '1', url: 'https://example.com/long', slug: 'generated123' },
        },
        { ok: true, status: 201 }
      )
    );

    renderAt('/shorten');

    await user.type(screen.getByLabelText('Destination URL'), 'https://example.com/long');
    await user.click(screen.getByRole('button', { name: 'Create short link' }));

    expect(await screen.findByRole('status')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/urls', {
      headers: { 'Content-Type': 'application/json' },
      method: 'POST',
      body: JSON.stringify({ url: 'https://example.com/long' }),
    });
  });
});

describe('login page form', () => {
  it('submits credentials and shows success', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);

    renderAt('/login');

    await user.type(screen.getByLabelText('Email address'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      (await screen.findByRole('button', { name: 'Signing in...' }) as HTMLButtonElement).disabled
    ).toBe(true);

    await act(async () => {
      pending.resolve(
        jsonResponse({
          success: true,
          msg: 'Signed in successfully',
          user: {
            id: '1',
            firstName: 'Alice',
            lastName: 'Smith',
            userName: 'alice',
            email: 'alice@example.com',
          },
        })
      );
    });

    expect((await screen.findByRole('status')).textContent).toContain('Signed in successfully');
    expect(screen.getByRole('link', { name: 'Shorten a URL' }).getAttribute('href')).toBe(
      '/shorten'
    );
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
  });

  it('lets users reveal and hide their password', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    renderAt('/login');

    const password = screen.getByLabelText('Password') as HTMLInputElement;
    expect(password.type).toBe('password');
    const show = screen.getByRole('button', { name: 'Show password' });
    expect(show.getAttribute('aria-pressed')).toBe('false');

    await user.click(show);
    expect(password.type).toBe('text');
    const hide = screen.getByRole('button', { name: 'Hide password' });
    expect(hide.getAttribute('aria-pressed')).toBe('true');

    await user.click(hide);
    expect(password.type).toBe('password');
  });

  it('shows invalid credential errors', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { success: false, msg: 'Invalid email or password' },
        { ok: false, status: 401 }
      )
    );

    renderAt('/login');

    await user.type(screen.getByLabelText('Email address'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Invalid email or password');
  });
});

describe('registration page form', () => {
  it('submits account details and shows loading and success states', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const pending = deferred<Response>();
    fetchMock.mockReturnValueOnce(pending.promise);

    renderAt('/register');

    await user.type(screen.getByLabelText('First name'), 'Alice');
    await user.type(screen.getByLabelText('Last name'), 'Smith');
    await user.type(screen.getByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Phone number'), '1234567890');
    await user.type(screen.getByLabelText('Email address'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.type(screen.getByLabelText('Confirm password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(
      (await screen.findByRole('button', { name: 'Creating account...' }) as HTMLButtonElement)
        .disabled
    ).toBe(true);

    await act(async () => {
      pending.resolve(
        jsonResponse(
          {
            success: true,
            msg: 'Account created',
            user: {
              id: '1',
              firstName: 'Alice',
              lastName: 'Smith',
              userName: 'alice',
              email: 'alice@example.com',
            },
          },
          { ok: true, status: 201 }
        )
      );
    });

    expect((await screen.findByRole('status')).textContent).toContain('Account created');
    expect(screen.getByRole('link', { name: 'Sign in now' }).getAttribute('href')).toBe('/login');
    expect(screen.getByRole('button', { name: 'Create account' })).toBeTruthy();
  });

  it('shows registration errors', async () => {
    installMatchMedia(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockResolvedValueOnce(
      jsonResponse(
        { success: false, msg: 'Passwords do not match' },
        { ok: false, status: 400 }
      )
    );

    renderAt('/register');

    await user.type(screen.getByLabelText('First name'), 'Alice');
    await user.type(screen.getByLabelText('Username'), 'alice');
    await user.type(screen.getByLabelText('Phone number'), '1234567890');
    await user.type(screen.getByLabelText('Email address'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'Password123!');
    await user.type(screen.getByLabelText('Confirm password'), 'Password123!');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Passwords do not match');
  });
});

describe('client entry point', () => {
  it('mounts the React application into the root element', async () => {
    installMatchMedia(false);
    document.body.innerHTML = '<div id="root"></div>';

    await import('../src/client/main.js');

    expect(await screen.findByText('made simple.')).toBeTruthy();
  });
});

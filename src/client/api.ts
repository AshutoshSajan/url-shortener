export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiFailure {
  msg?: string;
  err?: string;
}

export async function apiRequest<T>(path: string, init: RequestInit): Promise<T> {
  try {
    const response = await fetch(path, {
      headers: { 'Content-Type': 'application/json' },
      ...init,
    });

    let body: unknown = null;
    try {
      body = await response.json();
    } catch {
      body = null;
    }

    if (!response.ok) {
      const failure = body as ApiFailure | null;
      const message =
        failure?.msg || failure?.err || `Request failed with status ${response.status}`;
      throw new ApiError(message, response.status);
    }

    return body as T;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      0
    );
  }
}

export function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export interface ShortenPayload {
  url: string;
  slug?: string;
}

export interface ShortenResponse {
  success: true;
  msg: string;
  url: {
    id: string;
    url: string;
    slug: string;
  };
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  firstName: string;
  lastName: string;
  userName: string;
  phone: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface AuthUser {
  id: string;
  firstName: string;
  lastName: string | null;
  userName: string;
  email: string;
}

export interface AuthResponse {
  success: true;
  msg: string;
  user: AuthUser;
}

export interface CurrentUserResponse {
  success: true;
  user: AuthUser;
}

export interface LogoutResponse {
  success: true;
  msg: string;
}

export function createShortUrl(payload: ShortenPayload): Promise<ShortenResponse> {
  return apiRequest<ShortenResponse>('/api/v1/urls', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/v1/users/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function registerUser(payload: RegisterPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/api/v1/users/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getCurrentUser(): Promise<CurrentUserResponse> {
  return apiRequest<CurrentUserResponse>('/api/v1/users/me', {
    method: 'GET',
  });
}

export function logoutUser(): Promise<LogoutResponse> {
  return apiRequest<LogoutResponse>('/api/v1/users/logout', {
    method: 'POST',
  });
}

import type { Request, Response } from 'express';
import { vi } from 'vitest';

export function mockRequest(overrides: Record<string, unknown> = {}): Request {
  return { params: {}, ...overrides } as unknown as Request;
}

export function mockResponse(): Response {
  const res: Record<string, unknown> = { locals: {} };
  for (const method of ['status', 'json', 'send', 'render', 'redirect', 'clearCookie']) {
    res[method] = vi.fn(() => res);
  }
  return res as unknown as Response;
}

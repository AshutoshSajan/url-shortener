import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

const originalNodeEnv = process.env.NODE_ENV;
const originalSessionSecret = process.env.SESSION_SECRET;

afterEach(() => {
  process.env.NODE_ENV = originalNodeEnv;
  process.env.SESSION_SECRET = originalSessionSecret;
  vi.restoreAllMocks();
});

describe('production app configuration', () => {
  it('starts with a provided session secret and serves health checks', async () => {
    vi.resetModules();
    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = 'production-session-secret';

    const { default: productionApp } = await import('../src/app.js');
    const { default: productionSequelize } = await import('../src/config/database.js');

    const response = await request(productionApp).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });

    await productionSequelize.close();
  });

  it('requires a session secret in production', async () => {
    vi.resetModules();
    process.env.NODE_ENV = 'production';
    process.env.SESSION_SECRET = '';

    const { default: productionSequelize } = await import('../src/config/database.js');
    await expect(import('../src/app.js')).rejects.toThrow(
      'SESSION_SECRET is required in production'
    );
    await productionSequelize.close();
  });
});

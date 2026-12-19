import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const tempRoot = '/tmp/opencode/url-shortener-turso-app';
const databasePath = path.join(tempRoot, 'turso.sqlite3');
const databaseUrl = `file:${databasePath}`;

interface LoadedApp {
  app: Awaited<typeof import('../src/app.js')>['default'];
  sequelize: Awaited<typeof import('../src/models/index.js')>['sequelize'];
}

function cookieFrom(response: request.Response): string {
  const header = response.headers['set-cookie'];
  const first = Array.isArray(header) ? header[0] : header;
  if (!first) {
    throw new Error('Expected a session cookie');
  }
  return first.split(';')[0] ?? '';
}

async function loadTursoApp(): Promise<LoadedApp> {
  vi.resetModules();
  const [appModule, modelsModule] = await Promise.all([
    import('../src/app.js'),
    import('../src/models/index.js'),
  ]);
  return {
    app: appModule.default,
    sequelize: modelsModule.sequelize,
  };
}

async function seedAdmin(): Promise<void> {
  process.env.ADMIN_EMAIL = 'admin@example.com';
  process.env.ADMIN_PASS = 'AdminPass123!';
  try {
    const { initializeDatabase } = await import('../src/db.js');
    await initializeDatabase();
  } finally {
    process.env.ADMIN_EMAIL = '';
    process.env.ADMIN_PASS = '';
  }
}

let current: LoadedApp | null = null;

beforeAll(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
  fs.mkdirSync(tempRoot, { recursive: true });
  process.env.TURSO_DATABASE_URL = databaseUrl;
  process.env.TURSO_AUTH_TOKEN = 'test-token';
});

afterAll(async () => {
  if (current) {
    await current.sequelize.close();
    current = null;
  }
  process.env.TURSO_DATABASE_URL = '';
  process.env.TURSO_AUTH_TOKEN = '';
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('Turso/libSQL application integration', () => {
  it('syncs schema, seeds admin, stores sessions and persists data across restarts', async () => {
    current = await loadTursoApp();
    await seedAdmin();

    const blocked = await request(current.app).post('/api/v1/urls').send({
      url: 'https://example.com/blocked',
      slug: 'blocked',
    });
    expect(blocked.status).toBe(401);

    const agent = request.agent(current.app);
    const adminLogin = await agent.post('/api/v1/users/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    expect(adminLogin.status).toBe(200);
    const adminId = adminLogin.body.user.id as string;

    const me = await agent.get('/api/v1/users/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('admin@example.com');

    const stores = await agent.get('/api/v1/stores');
    expect(stores.status).toBe(200);
    expect(stores.body.length).toBeGreaterThan(0);

    const created = await agent.post('/api/v1/urls').send({
      url: 'https://example.com/turso-destination',
      slug: 'turso-link',
    });
    expect(created.status).toBe(201);

    const duplicate = await agent.post('/api/v1/urls').send({
      url: 'https://example.com/another-destination',
      slug: 'turso-link',
    });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.success).toBe(false);

    const redirect = await request(current.app).get('/turso-link');
    expect(redirect.status).toBe(302);
    expect(redirect.headers.location).toBe('https://example.com/turso-destination');

    const registration = {
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      phone: '1234567890',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    };
    const registered = await request(current.app)
      .post('/api/v1/users/register')
      .send(registration);
    expect(registered.status).toBe(201);

    const duplicateRegistration = await request(current.app)
      .post('/api/v1/users/register')
      .send({ ...registration, userName: 'alice2' });
    expect(duplicateRegistration.status).toBe(400);
    expect(duplicateRegistration.body.success).toBe(false);

    const aliceAgent = request.agent(current.app);
    const aliceLogin = await aliceAgent.post('/api/v1/users/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(aliceLogin.status).toBe(200);
    const aliceCookie = cookieFrom(aliceLogin);

    const logout = await agent.post('/api/v1/users/logout');
    expect(logout.status).toBe(200);
    const afterLogout = await agent.get('/api/v1/users/me');
    expect(afterLogout.status).toBe(401);

    await current.sequelize.close();
    current = null;

    current = await loadTursoApp();
    const reconnected = current;
    await seedAdmin();

    const persistedRedirect = await request(reconnected.app).get('/turso-link');
    expect(persistedRedirect.status).toBe(302);
    expect(persistedRedirect.headers.location).toBe('https://example.com/turso-destination');

    const persistedSession = await request(reconnected.app)
      .get('/api/v1/users/me')
      .set('Cookie', aliceCookie);
    expect(persistedSession.status).toBe(200);
    expect(persistedSession.body.user.userName).toBe('alice');

    const reconnectedAgent = request.agent(reconnected.app);
    const adminLoginAgain = await reconnectedAgent.post('/api/v1/users/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    expect(adminLoginAgain.status).toBe(200);
    expect(adminLoginAgain.body.user.id).toBe(adminId);
  });
});

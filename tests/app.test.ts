import type { Request } from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import app, { errorHandler } from '../src/app.js';
import { initializeDatabase } from '../src/db.js';
import { sequelize, Store, Url, User } from '../src/models/index.js';
import { mockResponse } from './mockHttp.js';

const missingUuid = '550e8400-e29b-41d4-a716-446655440099';
let aliceId = '';
let adminAgent: ReturnType<typeof request.agent>;
let userAgent: ReturnType<typeof request.agent>;

beforeAll(async () => {
  process.env.ADMIN_EMAIL = 'admin@example.com';
  process.env.ADMIN_PASS = 'AdminPass123!';
  await initializeDatabase();
  process.env.ADMIN_EMAIL = '';
  process.env.ADMIN_PASS = '';

  adminAgent = request.agent(app);
  const login = await adminAgent.post('/api/v1/users/login').send({
    email: 'admin@example.com',
    password: 'AdminPass123!',
  });
  expect(login.status).toBe(200);
});

afterAll(async () => {
  await sequelize.close();
});

describe('page routes', () => {
  it('serves health checks and the React application shell', async () => {
    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ status: 'ok' });

    for (const route of ['/', '/shorten', '/login', '/register']) {
      const page = await request(app).get(route);
      expect(page.status).toBe(200);
      expect(page.text).toContain('<div id="root"></div>');
      expect(page.text).toContain('/src/client/main.tsx');
    }
  });

  it('returns JSON 404 responses for unknown API routes', async () => {
    const response = await request(app).get('/api/v1/unknown');
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ success: false, msg: 'Not Found' });
  });

  it('redirects multi-segment GET requests to home', async () => {
    const response = await request(app).get('/some/unknown/deep/path');
    expect(response.status).toBe(302);
    expect(response.headers.location).toBe('/');
  });
});

describe('user routes', () => {
  it('rejects invalid registration payloads with validation errors', async () => {
    const missing = await request(app).post('/api/v1/users/register').send({});
    expect(missing.status).toBe(400);
    expect(missing.body.success).toBe(false);
    expect(missing.body.msg).toContain('name is required');
    expect(missing.body.errors.length).toBeGreaterThan(0);

    const mismatch = await request(app).post('/api/v1/users/register').send({
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      phone: '1234567890',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'different123',
    });
    expect(mismatch.status).toBe(400);
    expect(mismatch.body.success).toBe(false);
    expect(mismatch.body.msg).toContain('Passwords do not match');
  });

  it('registers a user and rejects duplicate account details', async () => {
    const payload = {
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      phone: '1234567890',
      email: 'alice@example.com',
      password: 'Password123!',
      confirmPassword: 'Password123!',
    };

    const created = await request(app).post('/api/v1/users/register').send(payload);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      success: true,
      msg: 'Account created',
      user: {
        firstName: 'Alice',
        lastName: 'Smith',
        userName: 'alice',
        email: 'alice@example.com',
      },
    });
    expect(created.body.user).not.toHaveProperty('password');

    const user = await User.findOne({ where: { email: 'alice@example.com' } });
    expect(user).not.toBeNull();
    aliceId = user!.id;

    const duplicate = await request(app)
      .post('/api/v1/users/register')
      .send({ ...payload, userName: 'alice2' });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.success).toBe(false);
    expect(typeof duplicate.body.msg).toBe('string');
  });

  it('validates and authenticates login attempts', async () => {
    const invalid = await request(app)
      .post('/api/v1/users/login')
      .send({ email: "admin@example.com' OR '1'='1", password: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.success).toBe(false);
    expect(invalid.body.msg).toContain('should be a proper email address');

    const missing = await request(app)
      .post('/api/v1/users/login')
      .send({ email: 'missing@example.com', password: 'Password123!' });
    expect(missing.status).toBe(401);
    expect(missing.body).toEqual({ success: false, msg: 'Invalid email or password' });

    const wrongPassword = await request(app)
      .post('/api/v1/users/login')
      .send({ email: 'alice@example.com', password: 'wrong-password' });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body).toEqual({
      success: false,
      msg: 'Invalid email or password',
    });

    const success = await request(app)
      .post('/api/v1/users/login')
      .send({ email: 'alice@example.com', password: 'Password123!' });
    expect(success.status).toBe(200);
    expect(success.body).toMatchObject({
      success: true,
      msg: 'Signed in successfully',
      user: {
        id: aliceId,
        email: 'alice@example.com',
        userName: 'alice',
      },
    });
    expect(success.body.user).not.toHaveProperty('password');
  });

  it('lists users and fetches users without leaking passwords', async () => {
    const list = await adminAgent.get('/api/v1/users');
    expect(list.status).toBe(200);
    expect(list.body.success).toBe(true);
    expect(list.body.users.length).toBeGreaterThan(0);
    for (const user of list.body.users) {
      expect(user).not.toHaveProperty('password');
    }

    const byEmail = await adminAgent.get('/api/v1/users/by-email').query({
      email: 'alice@example.com',
    });
    expect(byEmail.status).toBe(200);
    expect(byEmail.body.email).toBe('alice@example.com');
    expect(byEmail.body).not.toHaveProperty('password');

    const missingByEmail = await adminAgent.get('/api/v1/users/by-email').query({
      email: 'missing@example.com',
    });
    expect(missingByEmail.status).toBe(404);
    expect(missingByEmail.body).toEqual({ success: false, msg: 'user not found' });

    const byId = await adminAgent.get(`/api/v1/users/${aliceId}`);
    expect(byId.status).toBe(200);
    expect(byId.body.id).toBe(aliceId);
    expect(byId.body).not.toHaveProperty('password');

    const invalidId = await adminAgent.get('/api/v1/users/not-a-uuid');
    expect(invalidId.status).toBe(400);
    expect(invalidId.body.success).toBe(false);

    const missingById = await adminAgent.get(`/api/v1/users/${missingUuid}`);
    expect(missingById.status).toBe(404);
    expect(missingById.body).toEqual({ success: false, msg: 'user not found' });
  });

  it('blocks SQL injection attempts through validated query inputs', async () => {
    const injection = await adminAgent.get('/api/v1/users/by-email').query({
      email: "' OR 1=1 --",
    });
    expect(injection.status).toBe(400);
    expect(injection.body.success).toBe(false);

    const users = await User.findAll();
    expect(users.length).toBeGreaterThan(0);
  });

  it('updates users and validates update payloads', async () => {
    const updated = await adminAgent
      .put(`/api/v1/users/${aliceId}`)
      .send({ firstName: 'Alicia', lastName: 'Jones' });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({ success: true, msg: 'User updated' });

    const fetched = await adminAgent.get(`/api/v1/users/${aliceId}`);
    expect(fetched.body.firstName).toBe('Alicia');
    expect(fetched.body.lastName).toBe('Jones');

    const invalidBody = await adminAgent
      .put(`/api/v1/users/${aliceId}`)
      .send({ firstName: 'Al' });
    expect(invalidBody.status).toBe(400);
    expect(invalidBody.body.success).toBe(false);
    expect(invalidBody.body.msg).toContain('name must be between 3 and 30 letters');

    const invalidId = await adminAgent
      .put('/api/v1/users/not-a-uuid')
      .send({ firstName: 'Alicia' });
    expect(invalidId.status).toBe(400);

    const missing = await adminAgent
      .put(`/api/v1/users/${missingUuid}`)
      .send({ firstName: 'Alicia' });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ success: false, msg: 'user not found' });
  });

  it('deletes users and handles missing or invalid ids', async () => {
    const temp = await request(app).post('/api/v1/users/register').send({
      firstName: 'Bob',
      lastName: 'Builder',
      userName: 'bob',
      phone: '0987654321',
      email: 'bob@example.com',
      password: 'Password123!',
    });
    expect(temp.status).toBe(201);
    const bob = await User.findOne({ where: { email: 'bob@example.com' } });
    expect(bob).not.toBeNull();

    const deleted = await adminAgent.delete(`/api/v1/users/${bob!.id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({ success: true, msg: 'User deleted' });

    const missing = await adminAgent.delete(`/api/v1/users/${missingUuid}`);
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ success: false, msg: 'user not found' });

    const invalidId = await adminAgent.delete('/api/v1/users/not-a-uuid');
    expect(invalidId.status).toBe(400);
  });
});


describe('authentication', () => {
  it('rejects protected requests without a signed-in session', async () => {
    const protectedRequests = [
      request(app).post('/api/v1/urls').send({
        url: 'https://example.com/blocked',
        slug: 'blocked-link',
      }),
      request(app)
        .put(`/api/v1/urls/update/${missingUuid}`)
        .send({ url: 'https://example.com/blocked' }),
      request(app).delete(`/api/v1/urls/${missingUuid}`),
      request(app).get('/api/v1/users'),
      request(app).get('/api/v1/users/me'),
      request(app).get('/api/v1/users/by-email').query({
        email: 'admin@example.com',
      }),
      request(app).get(`/api/v1/users/${missingUuid}`),
      request(app).put(`/api/v1/users/${missingUuid}`).send({
        firstName: 'Blocked',
      }),
      request(app).delete(`/api/v1/users/${missingUuid}`),
      request(app).get('/api/v1/stores'),
      request(app).get(`/api/v1/stores/${missingUuid}`),
      request(app).post('/api/v1/stores'),
      request(app).put('/api/v1/stores'),
      request(app).delete('/api/v1/stores'),
    ];

    for (const pending of protectedRequests) {
      const response = await pending;
      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        success: false,
        msg: 'Please sign in to continue',
      });
    }
  });

  it('creates, reports and clears login sessions', async () => {
    const agent = request.agent(app);

    const login = await agent.post('/api/v1/users/login').send({
      email: 'admin@example.com',
      password: 'AdminPass123!',
    });
    expect(login.status).toBe(200);

    const me = await agent.get('/api/v1/users/me');
    expect(me.status).toBe(200);
    expect(me.body).toEqual({
      success: true,
      user: {
        id: expect.any(String),
        firstName: 'Admin',
        lastName: 'User',
        userName: 'admin',
        email: 'admin@example.com',
      },
    });

    const logout = await agent.post('/api/v1/users/logout');
    expect(logout.status).toBe(200);
    expect(logout.body).toEqual({ success: true, msg: 'Signed out successfully' });

    const afterLogout = await agent.get('/api/v1/users/me');
    expect(afterLogout.status).toBe(401);
  });
});

describe('url routes', () => {
  beforeAll(async () => {
    userAgent = request.agent(app);
    const login = await userAgent.post('/api/v1/users/login').send({
      email: 'alice@example.com',
      password: 'Password123!',
    });
    expect(login.status).toBe(200);
  });

  it('creates short URLs and returns validation or duplicate errors', async () => {
    const invalidUrl = await userAgent.post('/api/v1/urls').send({
      url: 'http://example.com',
      slug: 'example-link',
    });
    expect(invalidUrl.status).toBe(400);
    expect(invalidUrl.body.success).toBe(false);
    expect(invalidUrl.body.msg).toContain('urls must use the https:// protocol');

    const injection = await userAgent.post('/api/v1/urls').send({
      url: 'https://example.com/safe',
      slug: "x'; DROP TABLE \"Urls\";--",
    });
    expect(injection.status).toBe(400);
    expect(injection.body.msg).toContain('slug may only contain letters');

    const missing = await userAgent.post('/api/v1/urls').send({});
    expect(missing.status).toBe(400);
    expect(missing.body.success).toBe(false);
    expect(missing.body.msg).toContain('url is required');

    const created = await userAgent.post('/api/v1/urls').send({
      url: 'https://example.com/very/long/destination',
      slug: 'example-link',
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      success: true,
      msg: 'Short link created',
      url: {
        url: 'https://example.com/very/long/destination',
        slug: 'example-link',
      },
    });

    const url = await Url.findOne({ where: { slug: 'example-link' } });
    expect(url).not.toBeNull();

    const duplicate = await userAgent.post('/api/v1/urls').send({
      url: 'https://example.com/other',
      slug: 'example-link',
    });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.success).toBe(false);
    expect(typeof duplicate.body.msg).toBe('string');
  });

  it('redirects known slugs without a session and rejects unknown or invalid slugs', async () => {
    const rootRedirect = await request(app).get('/example-link');
    expect(rootRedirect.status).toBe(302);
    expect(rootRedirect.headers.location).toBe('https://example.com/very/long/destination');

    const apiRedirect = await request(app).get('/api/v1/urls/example-link');
    expect(apiRedirect.status).toBe(302);
    expect(apiRedirect.headers.location).toBe('https://example.com/very/long/destination');

    const missingRoot = await request(app).get('/missing-link');
    expect(missingRoot.status).toBe(404);
    expect(missingRoot.text).toBe('URL not found');

    const invalidRoot = await request(app).get('/bad.slug');
    expect(invalidRoot.status).toBe(404);
    expect(invalidRoot.text).toBe('URL not found');

    const missingApi = await request(app).get('/api/v1/urls/missing-link');
    expect(missingApi.status).toBe(404);
    expect(missingApi.text).toBe('URL not found');

    const invalidApi = await request(app).get('/api/v1/urls/bad.slug');
    expect(invalidApi.status).toBe(400);
    expect(invalidApi.body.success).toBe(false);

    const injection = await request(app).get(
      `/api/v1/urls/${encodeURIComponent("' OR '1'='1")}`
    );
    expect(injection.status).toBe(400);
    expect(injection.body.success).toBe(false);

    const stillThere = await Url.findOne({ where: { slug: 'example-link' } });
    expect(stillThere).not.toBeNull();
  });

  it('updates URLs and validates ids and payloads', async () => {
    const url = await Url.findOne({ where: { slug: 'example-link' } });
    expect(url).not.toBeNull();

    const updated = await userAgent
      .put(`/api/v1/urls/update/${url!.id}`)
      .send({ url: 'https://example.org/updated' });
    expect(updated.status).toBe(200);
    expect(updated.body).toEqual({ success: true });

    const redirect = await request(app).get('/example-link');
    expect(redirect.headers.location).toBe('https://example.org/updated');

    const invalidId = await userAgent
      .put('/api/v1/urls/update/not-a-uuid')
      .send({ url: 'https://example.org/updated' });
    expect(invalidId.status).toBe(400);

    const invalidBody = await userAgent
      .put(`/api/v1/urls/update/${url!.id}`)
      .send({});
    expect(invalidBody.status).toBe(400);
    expect(invalidBody.body.msg).toContain('nothing to update');

    const invalidUrl = await userAgent
      .put(`/api/v1/urls/update/${url!.id}`)
      .send({ url: 'ftp://example.org' });
    expect(invalidUrl.status).toBe(400);

    const missing = await userAgent
      .put(`/api/v1/urls/update/${missingUuid}`)
      .send({ slug: 'renamed-link' });
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ success: false, msg: 'url not found' });
  });

  it('deletes URLs and handles missing or invalid ids', async () => {
    const temp = await userAgent.post('/api/v1/urls').send({
      url: 'https://example.com/temporary',
      slug: 'temp-link',
    });
    expect(temp.status).toBe(201);
    const tempUrl = await Url.findOne({ where: { slug: 'temp-link' } });
    expect(tempUrl).not.toBeNull();

    const deleted = await userAgent.delete(`/api/v1/urls/${tempUrl!.id}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body).toEqual({ success: true });

    const missing = await userAgent.delete(`/api/v1/urls/${missingUuid}`);
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ success: false, msg: 'url not found' });

    const invalidId = await userAgent.delete('/api/v1/urls/not-a-uuid');
    expect(invalidId.status).toBe(400);

    const gone = await request(app).get('/temp-link');
    expect(gone.status).toBe(404);
  });
});

describe('store routes', () => {
  it('lists stores with user details but without passwords', async () => {
    const response = await adminAgent.get('/api/v1/stores');
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body)).toBe(true);
    expect(response.body.length).toBeGreaterThan(0);
    expect(JSON.stringify(response.body)).not.toContain('"password"');
  });

  it('fetches stores by id and validates ids', async () => {
    const store = await Store.findOne();
    expect(store).not.toBeNull();

    const found = await adminAgent.get(`/api/v1/stores/${store!.id}`);
    expect(found.status).toBe(200);
    expect(found.body.id).toBe(store!.id);
    expect(found.body.User).toBeDefined();
    expect(found.body.User).not.toHaveProperty('password');

    const invalidId = await adminAgent.get('/api/v1/stores/not-a-uuid');
    expect(invalidId.status).toBe(400);
    expect(invalidId.body.success).toBe(false);

    const missing = await adminAgent.get(`/api/v1/stores/${missingUuid}`);
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ success: false, msg: 'store not found' });
  });

  it('returns placeholder store mutations', async () => {
    const created = await adminAgent.post('/api/v1/stores');
    expect(created.text).toBe('create store');

    const updated = await adminAgent.put('/api/v1/stores');
    expect(updated.text).toBe('update store');

    const deleted = await adminAgent.delete('/api/v1/stores');
    expect(deleted.text).toBe('delete store');
  });
});

describe('error handling', () => {
  it('returns JSON 404 errors for unmatched non-GET requests', async () => {
    const response = await request(app).post('/completely-unknown').send({});
    expect(response.status).toBe(404);
    expect(response.body).toEqual({ success: false, msg: 'Not Found' });
  });

  it('returns detailed JSON errors in development', () => {
    const error = { status: 400, message: 'Bad request', stack: 'stack trace' };
    const req = { app: { get: vi.fn(() => 'development') } } as unknown as Request;
    const res = mockResponse();
    const next = vi.fn();

    errorHandler(error, req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Bad request',
      error: 'Bad request',
      stack: 'stack trace',
    });
  });

  it('falls back to a generic message in development when the error has no message', () => {
    const error = { status: 400 };
    const req = { app: { get: vi.fn(() => 'development') } } as unknown as Request;
    const res = mockResponse();

    errorHandler(error, req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Internal Server Error',
      error: undefined,
      stack: undefined,
    });
  });

  it('hides error details outside development for client errors', () => {
    const error = { statusCode: 418, message: 'Sensitive internal detail' };
    const req = { app: { get: vi.fn(() => 'test') } } as unknown as Request;
    const res = mockResponse();

    errorHandler(error, req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(418);
    expect(res.json).toHaveBeenCalledWith({ success: false, msg: 'Request failed' });
  });

  it('uses generic not found and server error messages outside development', () => {
    const notFound = { status: 404, message: 'missing' };
    const notFoundReq = { app: { get: vi.fn(() => 'test') } } as unknown as Request;
    const notFoundRes = mockResponse();

    errorHandler(notFound, notFoundReq, notFoundRes, vi.fn());

    expect(notFoundRes.status).toHaveBeenCalledWith(404);
    expect(notFoundRes.json).toHaveBeenCalledWith({ success: false, msg: 'Not Found' });

    const serverError = { statusCode: 503, message: 'down' };
    const errorReq = { app: { get: vi.fn(() => 'test') } } as unknown as Request;
    const errorRes = mockResponse();

    errorHandler(serverError, errorReq, errorRes, vi.fn());

    expect(errorRes.status).toHaveBeenCalledWith(503);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Internal Server Error',
    });
  });

  it('falls back to HTTP 500 when no status is provided', () => {
    const error = {};
    const req = { app: { get: vi.fn(() => 'test') } } as unknown as Request;
    const res = mockResponse();

    errorHandler(error, req, res, vi.fn());

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Internal Server Error',
    });
  });
});

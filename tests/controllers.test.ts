import bcrypt from 'bcrypt';
import { afterEach, describe, expect, it, vi } from 'vitest';
import storesController from '../src/controllers/storesController.js';
import urlsController from '../src/controllers/urlsController.js';
import usersController from '../src/controllers/usersController.js';
import { Store, Url, User } from '../src/models/index.js';
import { mockRequest, mockResponse } from './mockHttp.js';

const uuid = '550e8400-e29b-41d4-a716-446655440000';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('usersController', () => {
  it('lists users without passwords', async () => {
    vi.spyOn(User, 'findAll').mockResolvedValueOnce([{ id: uuid }] as never);
    const res = mockResponse();

    await usersController.getAllUsers(mockRequest(), res);

    expect(User.findAll).toHaveBeenCalledWith({ attributes: { exclude: ['password'] } });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, users: [{ id: uuid }] });
  });

  it('handles list users errors', async () => {
    vi.spyOn(User, 'findAll').mockRejectedValueOnce(new Error('list failed'));
    const res = mockResponse();

    await usersController.getAllUsers(mockRequest(), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      err: 'list failed',
      msg: 'server error',
    });
  });

  it('finds users by email', async () => {
    vi.spyOn(User, 'findOne').mockResolvedValueOnce({ id: uuid } as never);
    const res = mockResponse();

    await usersController.getUserByEmail(
      mockRequest({ validated: { email: 'alice@example.com' } }),
      res
    );

    expect(User.findOne).toHaveBeenCalledWith({
      where: { email: 'alice@example.com' },
      attributes: { exclude: ['password'] },
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ id: uuid });
  });

  it('handles missing users by email and lookup errors', async () => {
    vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
    const missingRes = mockResponse();
    await usersController.getUserByEmail(
      mockRequest({ validated: { email: 'missing@example.com' } }),
      missingRes
    );
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.json).toHaveBeenCalledWith({ success: false, msg: 'user not found' });

    vi.spyOn(User, 'findOne').mockRejectedValueOnce(new Error('lookup failed'));
    const errorRes = mockResponse();
    await usersController.getUserByEmail(
      mockRequest({ validated: { email: 'alice@example.com' } }),
      errorRes
    );
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      err: 'lookup failed',
      msg: 'server error',
    });
  });

  it('finds users by id', async () => {
    vi.spyOn(User, 'findByPk').mockResolvedValueOnce({ id: uuid } as never);
    const res = mockResponse();

    await usersController.getUser(mockRequest({ params: { id: uuid } }), res);

    expect(User.findByPk).toHaveBeenCalledWith(uuid, {
      attributes: { exclude: ['password'] },
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ id: uuid });
  });

  it('handles missing users by id and lookup errors', async () => {
    vi.spyOn(User, 'findByPk').mockResolvedValueOnce(null);
    const missingRes = mockResponse();
    await usersController.getUser(mockRequest({ params: { id: uuid } }), missingRes);
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.json).toHaveBeenCalledWith({ success: false, msg: 'user not found' });

    vi.spyOn(User, 'findByPk').mockRejectedValueOnce(new Error('lookup failed'));
    const errorRes = mockResponse();
    await usersController.getUser(mockRequest({ params: { id: uuid } }), errorRes);
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      err: 'lookup failed',
      msg: 'server error',
    });
  });

  it('logs in a user with a matching password and starts a session', async () => {
    const hash = await bcrypt.hash('Password123!', 4);
    vi.spyOn(User, 'findOne').mockResolvedValueOnce({
      id: uuid,
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      email: 'alice@example.com',
      password: hash,
    } as never);
    const session = {
      userId: undefined as string | undefined,
      regenerate: vi.fn((callback: (error?: Error | null) => void) => callback(null)),
    };
    const res = mockResponse();

    await usersController.loginUser(
      mockRequest({
        validated: { email: 'alice@example.com', password: 'Password123!' },
        session,
      }),
      res
    );

    expect(session.regenerate).toHaveBeenCalledTimes(1);
    expect(session.userId).toBe(uuid);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      msg: 'Signed in successfully',
      user: {
        id: uuid,
        firstName: 'Alice',
        lastName: 'Smith',
        userName: 'alice',
        email: 'alice@example.com',
      },
    });
  });

  it('handles session regeneration errors during login', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const hash = await bcrypt.hash('Password123!', 4);
    vi.spyOn(User, 'findOne').mockResolvedValueOnce({
      id: uuid,
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      email: 'alice@example.com',
      password: hash,
    } as never);
    const session = {
      regenerate: vi.fn((callback: (error?: Error | null) => void) =>
        callback(new Error('session store failed'))
      ),
    };
    const res = mockResponse();

    await usersController.loginUser(
      mockRequest({
        validated: { email: 'alice@example.com', password: 'Password123!' },
        session,
      }),
      res
    );

    expect(consoleSpy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Unable to log in right now',
    });
  });

  it('returns the current user from the session', async () => {
    vi.spyOn(User, 'findByPk').mockResolvedValueOnce({
      id: uuid,
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      email: 'alice@example.com',
    } as never);
    const res = mockResponse();

    await usersController.getCurrentUser(
      mockRequest({ session: { userId: uuid } }),
      res
    );

    expect(User.findByPk).toHaveBeenCalledWith(uuid, {
      attributes: { exclude: ['password'] },
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      user: {
        id: uuid,
        firstName: 'Alice',
        lastName: 'Smith',
        userName: 'alice',
        email: 'alice@example.com',
      },
    });
  });

  it('rejects current-user lookups without a valid session and handles failures', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const anonymousRes = mockResponse();
    await usersController.getCurrentUser(mockRequest({ session: {} }), anonymousRes);
    expect(anonymousRes.status).toHaveBeenCalledWith(401);
    expect(anonymousRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Please sign in to continue',
    });

    vi.spyOn(User, 'findByPk').mockResolvedValueOnce(null);
    const missingRes = mockResponse();
    await usersController.getCurrentUser(
      mockRequest({ session: { userId: uuid } }),
      missingRes
    );
    expect(missingRes.status).toHaveBeenCalledWith(401);
    expect(missingRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Please sign in to continue',
    });

    vi.spyOn(User, 'findByPk').mockRejectedValueOnce(new Error('lookup failed'));
    const errorRes = mockResponse();
    await usersController.getCurrentUser(
      mockRequest({ session: { userId: uuid } }),
      errorRes
    );
    expect(consoleSpy).toHaveBeenCalled();
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Unable to load your account right now',
    });
  });

  it('logs out authenticated users and destroys their session', async () => {
    const session = {
      destroy: vi.fn((callback: (error?: Error | null) => void) => callback(null)),
    };
    const res = mockResponse();

    await usersController.logoutUser(mockRequest({ session }), res);

    expect(session.destroy).toHaveBeenCalledTimes(1);
    expect(res.clearCookie).toHaveBeenCalledWith('connect.sid');
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      msg: 'Signed out successfully',
    });
  });

  it('handles logout failures', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const session = {
      destroy: vi.fn((callback: (error?: Error | null) => void) =>
        callback(new Error('destroy failed'))
      ),
    };
    const res = mockResponse();

    await usersController.logoutUser(mockRequest({ session }), res);

    expect(consoleSpy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Unable to sign out right now',
    });
  });

  it('rejects unknown users and wrong passwords on login', async () => {
    const missingRes = mockResponse();
    vi.spyOn(User, 'findOne').mockResolvedValueOnce(null);
    await usersController.loginUser(
      mockRequest({ validated: { email: 'missing@example.com', password: 'Password123!' } }),
      missingRes
    );
    expect(missingRes.status).toHaveBeenCalledWith(401);
    expect(missingRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Invalid email or password',
    });

    const hash = await bcrypt.hash('Password123!', 4);
    vi.spyOn(User, 'findOne').mockResolvedValueOnce({ password: hash } as never);
    const wrongRes = mockResponse();
    await usersController.loginUser(
      mockRequest({ validated: { email: 'alice@example.com', password: 'wrong-password' } }),
      wrongRes
    );
    expect(wrongRes.status).toHaveBeenCalledWith(401);
    expect(wrongRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Invalid email or password',
    });
  });

  it('handles login failures', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(User, 'findOne').mockRejectedValueOnce(new Error('login failed'));
    const res = mockResponse();

    await usersController.loginUser(
      mockRequest({ validated: { email: 'alice@example.com', password: 'Password123!' } }),
      res
    );

    expect(consoleSpy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Unable to log in right now',
    });
  });

  it('registers users and returns a safe user payload', async () => {
    vi.spyOn(User, 'create').mockResolvedValueOnce({
      id: uuid,
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      email: 'alice@example.com',
    } as never);
    const res = mockResponse();
    const body = {
      firstName: 'Alice',
      lastName: 'Smith',
      userName: 'alice',
      phone: '1234567890',
      email: 'alice@example.com',
      password: 'Password123!',
    };

    await usersController.registerUser(mockRequest({ validated: body }), res);

    expect(User.create).toHaveBeenCalledWith(body);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      msg: 'Account created',
      user: {
        id: uuid,
        firstName: 'Alice',
        lastName: 'Smith',
        userName: 'alice',
        email: 'alice@example.com',
      },
    });
  });

  it('handles registration failures', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(User, 'create').mockRejectedValueOnce(new Error('Email address already in use!'));
    const res = mockResponse();

    await usersController.registerUser(
      mockRequest({
        validated: {
          firstName: 'Alice',
          lastName: 'Smith',
          userName: 'alice',
          phone: '1234567890',
          email: 'alice@example.com',
          password: 'Password123!',
        },
      }),
      res
    );

    expect(consoleSpy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'Email address already in use!',
    });
  });

  it('updates existing users', async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(User, 'findByPk').mockResolvedValueOnce({ id: uuid, update } as never);
    const res = mockResponse();

    await usersController.updateUser(
      mockRequest({ params: { id: uuid }, validated: { firstName: 'Alicia' } }),
      res
    );

    expect(update).toHaveBeenCalledWith({ firstName: 'Alicia' });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, msg: 'User updated' });
  });

  it('handles missing users and failures when updating users', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(User, 'findByPk').mockResolvedValueOnce(null);
    const missingRes = mockResponse();
    await usersController.updateUser(
      mockRequest({ params: { id: uuid }, validated: { firstName: 'Alicia' } }),
      missingRes
    );
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'user not found',
    });

    vi.spyOn(User, 'findByPk').mockRejectedValueOnce(new Error('update failed'));
    const errorRes = mockResponse();
    await usersController.updateUser(
      mockRequest({ params: { id: uuid }, validated: { firstName: 'Alicia' } }),
      errorRes
    );
    expect(consoleSpy).toHaveBeenCalled();
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      msg: 'update failed',
    });
  });

  it('deletes existing users', async () => {
    vi.spyOn(User, 'destroy').mockResolvedValueOnce(1);
    const res = mockResponse();

    await usersController.deleteUser(mockRequest({ params: { id: uuid } }), res);

    expect(User.destroy).toHaveBeenCalledWith({ where: { id: uuid } });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true, msg: 'User deleted' });
  });

  it('handles missing users and failures when deleting users', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(User, 'destroy').mockResolvedValueOnce(0);
    const missingRes = mockResponse();
    await usersController.deleteUser(mockRequest({ params: { id: uuid } }), missingRes);
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.json).toHaveBeenCalledWith({ success: false, msg: 'user not found' });

    vi.spyOn(User, 'destroy').mockRejectedValueOnce(new Error('delete failed'));
    const errorRes = mockResponse();
    await usersController.deleteUser(mockRequest({ params: { id: uuid } }), errorRes);
    expect(consoleSpy).toHaveBeenCalled();
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      err: 'delete failed',
      msg: 'server error',
    });
  });
});

describe('urlsController', () => {
  it('creates short URLs', async () => {
    vi.spyOn(Url, 'create').mockResolvedValueOnce({
      id: uuid,
      url: 'https://example.com',
      slug: 'example',
    } as never);
    const res = mockResponse();

    await urlsController.createUrl(
      mockRequest({
        validated: { url: 'https://example.com', slug: 'example' },
      }),
      res
    );

    expect(Url.create).toHaveBeenCalledWith({
      url: 'https://example.com',
      slug: 'example',
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      success: true,
      msg: 'Short link created',
      url: { id: uuid, url: 'https://example.com', slug: 'example' },
    });
  });

  it('generates a slug when a custom slug is omitted', async () => {
    vi.spyOn(Url, 'create').mockResolvedValueOnce({
      id: uuid,
      url: 'https://example.com',
      slug: 'generated',
    } as never);
    const res = mockResponse();

    await urlsController.createUrl(
      mockRequest({
        validated: { url: 'https://example.com' },
      }),
      res
    );

    const created = vi.mocked(Url.create).mock.calls[0]![0] as { url: string; slug: string };
    expect(created.url).toBe('https://example.com');
    expect(created.slug).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(created.slug.length).toBeGreaterThan(0);
    expect(res.status).toHaveBeenCalledWith(201);
  });

  it('handles URL creation failures', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(Url, 'create').mockRejectedValueOnce(new Error('slug already in use!'));
    const res = mockResponse();

    await urlsController.createUrl(
      mockRequest({
        validated: { url: 'https://example.com', slug: 'example' },
      }),
      res
    );

    expect(consoleSpy).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: 'slug already in use!',
    });
  });

  it('redirects known slugs', async () => {
    vi.spyOn(Url, 'findOne').mockResolvedValueOnce({
      url: 'https://example.com/destination',
    } as never);
    const res = mockResponse();

    await urlsController.getUrlBySlug(mockRequest({ params: { slug: 'example' } }), res);

    expect(Url.findOne).toHaveBeenCalledWith({ where: { slug: 'example' } });
    expect(res.redirect).toHaveBeenCalledWith('https://example.com/destination');
  });

  it('handles missing slugs and lookup failures', async () => {
    vi.spyOn(Url, 'findOne').mockResolvedValueOnce(null);
    const missingRes = mockResponse();
    await urlsController.getUrlBySlug(mockRequest({ params: { slug: 'missing' } }), missingRes);
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.send).toHaveBeenCalledWith('URL not found');

    vi.spyOn(Url, 'findOne').mockRejectedValueOnce(new Error('lookup failed'));
    const errorRes = mockResponse();
    await urlsController.getUrlBySlug(mockRequest({ params: { slug: 'example' } }), errorRes);
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      err: 'lookup failed',
      msg: 'server error',
    });
  });

  it('updates existing URLs', async () => {
    vi.spyOn(Url, 'update').mockResolvedValueOnce([1] as never);
    const res = mockResponse();

    await urlsController.updateUrl(
      mockRequest({ params: { id: uuid }, validated: { url: 'https://example.org' } }),
      res
    );

    expect(Url.update).toHaveBeenCalledWith(
      { url: 'https://example.org' },
      { where: { id: uuid } }
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true });
  });

  it('handles missing URLs and failures when updating', async () => {
    vi.spyOn(Url, 'update').mockResolvedValueOnce([0] as never);
    const missingRes = mockResponse();
    await urlsController.updateUrl(
      mockRequest({ params: { id: uuid }, validated: { slug: 'new-slug' } }),
      missingRes
    );
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.json).toHaveBeenCalledWith({ success: false, msg: 'url not found' });

    vi.spyOn(Url, 'update').mockRejectedValueOnce(new Error('update failed'));
    const errorRes = mockResponse();
    await urlsController.updateUrl(
      mockRequest({ params: { id: uuid }, validated: { slug: 'new-slug' } }),
      errorRes
    );
    expect(errorRes.status).toHaveBeenCalledWith(400);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      err: 'update failed',
      msg: 'server error',
    });
  });

  it('deletes existing URLs', async () => {
    vi.spyOn(Url, 'destroy').mockResolvedValueOnce(1);
    const res = mockResponse();

    await urlsController.deleteUrl(mockRequest({ params: { id: uuid } }), res);

    expect(Url.destroy).toHaveBeenCalledWith({ where: { id: uuid } });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ success: true });
  });

  it('handles missing URLs and failures when deleting', async () => {
    vi.spyOn(Url, 'destroy').mockResolvedValueOnce(0);
    const missingRes = mockResponse();
    await urlsController.deleteUrl(mockRequest({ params: { id: uuid } }), missingRes);
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.json).toHaveBeenCalledWith({ success: false, msg: 'url not found' });

    vi.spyOn(Url, 'destroy').mockRejectedValueOnce(new Error('delete failed'));
    const errorRes = mockResponse();
    await urlsController.deleteUrl(mockRequest({ params: { id: uuid } }), errorRes);
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      err: 'delete failed',
      msg: 'server error',
    });
  });
});

describe('storesController', () => {
  it('finds stores by id', async () => {
    vi.spyOn(Store, 'findByPk').mockResolvedValueOnce({ id: uuid } as never);
    const res = mockResponse();

    await storesController.getStoreById(mockRequest({ params: { id: uuid } }), res);

    expect(Store.findByPk).toHaveBeenCalledWith(uuid, {
      include: [
        { model: User, attributes: { exclude: ['password'] } },
        { model: Url },
      ],
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ id: uuid });
  });

  it('handles missing stores and lookup failures', async () => {
    vi.spyOn(Store, 'findByPk').mockResolvedValueOnce(null);
    const missingRes = mockResponse();
    await storesController.getStoreById(mockRequest({ params: { id: uuid } }), missingRes);
    expect(missingRes.status).toHaveBeenCalledWith(404);
    expect(missingRes.json).toHaveBeenCalledWith({ success: false, msg: 'store not found' });

    vi.spyOn(Store, 'findByPk').mockRejectedValueOnce(new Error('store failed'));
    const errorRes = mockResponse();
    await storesController.getStoreById(mockRequest({ params: { id: uuid } }), errorRes);
    expect(errorRes.status).toHaveBeenCalledWith(500);
    expect(errorRes.json).toHaveBeenCalledWith({
      success: false,
      err: 'store failed',
      msg: 'server error',
    });
  });

  it('lists stores', async () => {
    vi.spyOn(Store, 'findAll').mockResolvedValueOnce([{ id: uuid }] as never);
    const res = mockResponse();

    await storesController.getStores(mockRequest(), res);

    expect(Store.findAll).toHaveBeenCalledWith({
      include: [
        { model: User, attributes: { exclude: ['password'] } },
        { model: Url },
      ],
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([{ id: uuid }]);
  });

  it('handles store listing failures', async () => {
    vi.spyOn(Store, 'findAll').mockRejectedValueOnce(new Error('store failed'));
    const res = mockResponse();

    await storesController.getStores(mockRequest(), res);

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      err: 'store failed',
      msg: 'server error',
    });
  });

  it('returns placeholder store mutation responses', () => {
    const createRes = mockResponse();
    storesController.createStore(mockRequest(), createRes);
    expect(createRes.send).toHaveBeenCalledWith('create store');

    const updateRes = mockResponse();
    storesController.updateStore(mockRequest(), updateRes);
    expect(updateRes.send).toHaveBeenCalledWith('update store');

    const deleteRes = mockResponse();
    storesController.deleteStore(mockRequest(), deleteRes);
    expect(deleteRes.send).toHaveBeenCalledWith('delete store');
  });
});

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { initializeDatabase, parseAdminSeed } from '../src/db.js';
import { sequelize, Store, User } from '../src/models/index.js';

const seedKeys = [
  'ADMIN_USER',
  'ADMIN_EMAIL',
  'ADMIN_PASS',
  'ADMIN_NAME',
  'ADMIN_LAST_NAME',
  'ADMIN_USERNAME',
  'ADMIN_PHONE',
] as const;

beforeEach(() => {
  for (const key of seedKeys) {
    process.env[key] = '';
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await sequelize.close();
});

describe('parseAdminSeed', () => {
  it('returns null when no admin environment variables are configured', () => {
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASS;
    expect(parseAdminSeed()).toBeNull();
  });

  it('returns null when email is present but password is missing', () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    delete process.env.ADMIN_PASS;
    expect(parseAdminSeed()).toBeNull();
  });

  it('returns null when password is present but email is missing', () => {
    delete process.env.ADMIN_EMAIL;
    process.env.ADMIN_PASS = 'Password123!';
    expect(parseAdminSeed()).toBeNull();
  });

  it('uses defaults for missing individual admin fields', () => {
    process.env.ADMIN_EMAIL = '  admin@example.com  ';
    process.env.ADMIN_PASS = 'Password123!';
    delete process.env.ADMIN_NAME;
    delete process.env.ADMIN_LAST_NAME;
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PHONE;

    expect(parseAdminSeed()).toEqual({
      firstName: 'Admin',
      lastName: 'User',
      userName: 'admin',
      phone: '1000000000',
      email: 'admin@example.com',
      password: 'Password123!',
    });
  });

  it('treats whitespace-only field values as missing', () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    process.env.ADMIN_PASS = 'Password123!';
    process.env.ADMIN_NAME = '   ';
    process.env.ADMIN_LAST_NAME = '  ';
    process.env.ADMIN_USERNAME = ' ';
    process.env.ADMIN_PHONE = '   ';

    expect(parseAdminSeed()).toMatchObject({
      firstName: 'Admin',
      lastName: 'User',
      userName: 'admin',
      phone: '1000000000',
    });
  });

  it('reads custom individual admin fields', () => {
    process.env.ADMIN_EMAIL = 'grace@example.com';
    process.env.ADMIN_PASS = 'Password123!';
    process.env.ADMIN_NAME = 'Grace';
    process.env.ADMIN_LAST_NAME = 'Hopper';
    process.env.ADMIN_USERNAME = 'grace';
    process.env.ADMIN_PHONE = '1234567890';

    expect(parseAdminSeed()).toEqual({
      firstName: 'Grace',
      lastName: 'Hopper',
      userName: 'grace',
      phone: '1234567890',
      email: 'grace@example.com',
      password: 'Password123!',
    });
  });

  it('warns and ignores malformed ADMIN_USER JSON', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    process.env.ADMIN_USER = '{bad json';
    delete process.env.ADMIN_EMAIL;
    delete process.env.ADMIN_PASS;

    expect(parseAdminSeed()).toBeNull();
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Could not parse ADMIN_USER'));
  });

  it('ignores ADMIN_USER objects without an email', () => {
    process.env.ADMIN_USER = JSON.stringify({ password: 'Password123!' });
    expect(parseAdminSeed()).toBeNull();
  });

  it('ignores ADMIN_USER objects without a password', () => {
    process.env.ADMIN_USER = JSON.stringify({ email: 'admin@example.com' });
    expect(parseAdminSeed()).toBeNull();
  });

  it('supports ADMIN_USER JSON with default optional values', () => {
    process.env.ADMIN_USER = JSON.stringify({
      email: 'admin@example.com',
      password: 'Password123!',
    });

    expect(parseAdminSeed()).toEqual({
      firstName: 'Admin',
      lastName: 'User',
      userName: 'admin',
      phone: '1000000000',
      email: 'admin@example.com',
      password: 'Password123!',
    });
  });

  it('supports ADMIN_USER JSON with all fields and the pass alias', () => {
    process.env.ADMIN_USER = JSON.stringify({
      firstName: 'Grace',
      lastName: 'Hopper',
      userName: 'grace',
      phone: '1234567890',
      email: 'grace@example.com',
      pass: 'Password123!',
    });

    expect(parseAdminSeed()).toEqual({
      firstName: 'Grace',
      lastName: 'Hopper',
      userName: 'grace',
      phone: '1234567890',
      email: 'grace@example.com',
      password: 'Password123!',
    });
  });
});

describe('initializeDatabase', () => {
  it('syncs and skips seeding when no admin is configured', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await initializeDatabase();

    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('skipping admin seed'));
    await expect(User.count()).resolves.toBe(0);
  });

  it('seeds the admin user and store idempotently', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    process.env.ADMIN_EMAIL = 'seed-admin@example.com';
    process.env.ADMIN_PASS = 'Password123!';

    await initializeDatabase();

    const user = await User.findOne({ where: { email: 'seed-admin@example.com' } });
    expect(user).not.toBeNull();
    expect(user?.isAdmin).toBe(true);
    expect(user?.password).not.toBe('Password123!');
    const store = await Store.findOne({ where: { UserId: user?.id } });
    expect(store).not.toBeNull();
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('Admin user created'));
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('Store created for admin user'));

    await initializeDatabase();

    await expect(User.count({ where: { email: 'seed-admin@example.com' } })).resolves.toBe(1);
    await expect(Store.count({ where: { UserId: user?.id } })).resolves.toBe(1);
  });
});

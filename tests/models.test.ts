import bcrypt from 'bcrypt';
import { ValidationError } from 'sequelize';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Url, User } from '../src/models/index.js';
import { beforeCreate, beforeUpdate } from '../src/models/User.js';

afterEach(() => {
  process.env.ADMIN_EMAIL = '';
  vi.restoreAllMocks();
});

function buildUser(email = 'alice@example.com') {
  return User.build({
    firstName: 'Alice',
    lastName: 'Smith',
    userName: 'alice',
    email,
    phone: '1234567890',
    password: 'Password123!',
  });
}

describe('User hooks', () => {
  it('hashes passwords and promotes the configured admin email on create', async () => {
    process.env.ADMIN_EMAIL = 'alice@example.com';
    const user = buildUser();

    await beforeCreate(user);

    expect(user.isAdmin).toBe(true);
    expect(user.password).not.toBe('Password123!');
    await expect(bcrypt.compare('Password123!', user.password)).resolves.toBe(true);
  });

  it('does not promote non-matching or unconfigured admin emails', async () => {
    process.env.ADMIN_EMAIL = 'admin@example.com';
    const mismatch = buildUser('alice@example.com');
    await beforeCreate(mismatch);
    expect(mismatch.isAdmin).toBeFalsy();

    delete process.env.ADMIN_EMAIL;
    const noAdminEmail = buildUser('bob@example.com');
    await beforeCreate(noAdminEmail);
    expect(noAdminEmail.isAdmin).toBeFalsy();
  });

  it('hashes only changed non-empty passwords on update', async () => {
    const unchanged = {
      changed: vi.fn(() => false),
      password: 'plain-password',
    } as unknown as User;
    await beforeUpdate(unchanged);
    expect(unchanged.password).toBe('plain-password');

    const empty = {
      changed: vi.fn(() => true),
      password: '',
    } as unknown as User;
    await beforeUpdate(empty);
    expect(empty.password).toBe('');

    const changed = {
      changed: vi.fn(() => true),
      password: 'new-password-123',
    } as unknown as User;
    await beforeUpdate(changed);
    expect(changed.password).not.toBe('new-password-123');
    await expect(bcrypt.compare('new-password-123', changed.password)).resolves.toBe(true);
  });
});

describe('model validation rules', () => {
  it('rejects invalid user attributes', async () => {
    const user = User.build({
      firstName: 'Al',
      userName: 'x',
      email: 'not-an-email',
      phone: '123',
      password: 'short',
    });

    await expect(user.validate()).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects invalid URL attributes', async () => {
    const url = Url.build({ url: '', slug: '' });
    await expect(url.validate()).rejects.toBeInstanceOf(ValidationError);
  });
});

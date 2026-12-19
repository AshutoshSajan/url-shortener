import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { formatValidationError, validate } from '../src/middleware/validate.js';
import {
  createUrlSchema,
  emailQuerySchema,
  emailSchema,
  firstNameSchema,
  httpsUrlSchema,
  idParamSchema,
  lastNameSchema,
  loginSchema,
  passwordSchema,
  phoneSchema,
  registerUserSchema,
  slugParamSchema,
  slugSchema,
  updateUrlSchema,
  updateUserSchema,
  userNameSchema,
} from '../src/validation/schemas.js';
import { mockRequest, mockResponse } from './mockHttp.js';

function parseError(schema: z.ZodType, value: unknown) {
  const result = schema.safeParse(value);
  expect(result.success).toBe(false);
  return result.error!;
}

describe('validation schemas', () => {
  it('validates slugs', () => {
    expect(slugSchema.parse('  my_slug-1  ')).toBe('my_slug-1');
    expect(parseError(slugSchema, 123).issues[0]!.message).toBe('slug is required');
    expect(parseError(slugSchema, '   ').issues[0]!.message).toBe('slug is required');
    expect(parseError(slugSchema, 'a'.repeat(65)).issues[0]!.message).toBe(
      'slug must be at most 64 characters'
    );
    expect(parseError(slugSchema, 'bad slug').issues[0]!.message).toBe(
      'slug may only contain letters, numbers, hyphens, and underscores'
    );
  });

  it('validates https URLs', () => {
    expect(httpsUrlSchema.parse('  https://example.com/path?q=1  ')).toBe(
      'https://example.com/path?q=1'
    );
    expect(parseError(httpsUrlSchema, 42).issues[0]!.message).toBe('url is required');
    expect(parseError(httpsUrlSchema, `https://example.com/${'a'.repeat(2048)}`).issues[0]!.message).toBe(
      'url must be at most 2048 characters'
    );
    expect(parseError(httpsUrlSchema, 'http://example.com').issues[0]!.message).toBe(
      'urls must use the https:// protocol'
    );
    expect(parseError(httpsUrlSchema, 'javascript:alert(1)').issues[0]!.message).toBe(
      'urls must use the https:// protocol'
    );
  });

  it('validates emails', () => {
    expect(emailSchema.parse('  alice@example.com  ')).toBe('alice@example.com');
    expect(parseError(emailSchema, null).issues[0]!.message).toBe('email is required');
    expect(parseError(emailSchema, `${'a'.repeat(250)}@x.com`).issues[0]!.message).toBe(
      'email must be at most 254 characters'
    );
    expect(parseError(emailSchema, 'not-an-email').issues[0]!.message).toBe(
      'should be a proper email address'
    );
  });

  it('validates names, usernames, phones and passwords', () => {
    expect(firstNameSchema.parse('  Alice  ')).toBe('Alice');
    expect(parseError(firstNameSchema, 7).issues[0]!.message).toBe('name is required');
    expect(parseError(firstNameSchema, 'Al').issues[0]!.message).toBe(
      'name must be between 3 and 30 letters'
    );
    expect(parseError(firstNameSchema, 'A'.repeat(31)).issues[0]!.message).toBe(
      'name must be between 3 and 30 letters'
    );
    expect(parseError(firstNameSchema, 'Alice2').issues[0]!.message).toBe(
      'name must only contain letters'
    );

    expect(lastNameSchema.parse('  Smith  ')).toBe('Smith');
    expect(lastNameSchema.parse('')).toBe('');
    expect(parseError(lastNameSchema, { name: 'x' }).issues[0]!.message).toBe(
      'Invalid input: expected string, received object'
    );
    expect(parseError(lastNameSchema, 'S'.repeat(31)).issues[0]!.message).toBe(
      'lastName must be at most 30 characters'
    );
    expect(parseError(lastNameSchema, 'Smith2').issues[0]!.message).toBe(
      'lastName must only contain letters'
    );

    expect(userNameSchema.parse('  alice  ')).toBe('alice');
    expect(parseError(userNameSchema, undefined).issues[0]!.message).toBe('username is required');
    expect(parseError(userNameSchema, 'ab').issues[0]!.message).toBe(
      'username must be between 3 and 30 characters'
    );
    expect(parseError(userNameSchema, 'a'.repeat(31)).issues[0]!.message).toBe(
      'username must be between 3 and 30 characters'
    );

    expect(phoneSchema.parse(' 1234567890 ')).toBe('1234567890');
    expect(parseError(phoneSchema, null).issues[0]!.message).toBe('Phone number is required');
    expect(parseError(phoneSchema, '123').issues[0]!.message).toBe(
      'phone number must contain 10 to 15 digits'
    );

    expect(passwordSchema.parse('Password123!')).toBe('Password123!');
    expect(parseError(passwordSchema, 123).issues[0]!.message).toBe('password is required');
    expect(parseError(passwordSchema, 'short').issues[0]!.message).toBe(
      'password must be at least 8 characters long'
    );
    expect(parseError(passwordSchema, 'p'.repeat(256)).issues[0]!.message).toBe(
      'password must be at most 255 characters'
    );
  });

  it('validates parameter and query objects', () => {
    const id = '550e8400-e29b-41d4-a716-446655440000';
    expect(idParamSchema.parse({ id })).toEqual({ id });
    expect(parseError(idParamSchema, { id: 'not-a-uuid' }).issues[0]!.message).toBe('invalid id');
    expect(slugParamSchema.parse({ slug: 'valid' })).toEqual({ slug: 'valid' });
    expect(emailQuerySchema.parse({ email: 'a@b.com' })).toEqual({ email: 'a@b.com' });
  });

  it('validates login payloads', () => {
    expect(loginSchema.parse({ email: 'a@b.com', password: 'x' })).toEqual({
      email: 'a@b.com',
      password: 'x',
    });
    expect(parseError(loginSchema, { email: 1, password: '' }).issues).toHaveLength(2);
    expect(parseError(loginSchema, { email: 'a@b.com', password: '' }).issues[0]!.message).toBe(
      'password is required'
    );
  });

  it('validates registration payloads and password confirmation', () => {
    const valid = {
      firstName: 'Alice',
      userName: 'alice',
      phone: '1234567890',
      email: 'alice@example.com',
      password: 'Password123!',
    };

    expect(registerUserSchema.parse(valid)).toEqual({ ...valid, lastName: '' });
    expect(registerUserSchema.parse({ ...valid, lastName: 'Smith' }).lastName).toBe('Smith');
    expect(registerUserSchema.parse({ ...valid, confirmPassword: 'Password123!' }).confirmPassword).toBe(
      'Password123!'
    );

    const mismatch = parseError(registerUserSchema, {
      ...valid,
      confirmPassword: 'different123',
    });
    expect(mismatch.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          path: ['confirmPassword'],
          message: 'Passwords do not match',
        }),
      ])
    );

    const missing = parseError(registerUserSchema, {});
    expect(missing.issues.length).toBeGreaterThan(0);
  });

  it('validates update payloads', () => {
    expect(updateUserSchema.parse({})).toEqual({});
    expect(updateUserSchema.parse({ firstName: 'Alice', lastName: 'Smith' })).toEqual({
      firstName: 'Alice',
      lastName: 'Smith',
    });
    expect(parseError(updateUserSchema, { email: 'bad' }).issues[0]!.message).toBe(
      'should be a proper email address'
    );

    expect(createUrlSchema.parse({ url: 'https://example.com', slug: 'example' })).toEqual({
      url: 'https://example.com',
      slug: 'example',
    });
    expect(createUrlSchema.parse({ url: 'https://example.com' })).toEqual({
      url: 'https://example.com',
    });
    expect(createUrlSchema.parse({ url: 'https://example.com', slug: '   ' })).toEqual({
      url: 'https://example.com',
    });
    expect(updateUrlSchema.parse({ url: 'https://example.com' })).toEqual({
      url: 'https://example.com',
    });
    expect(updateUrlSchema.parse({ slug: 'example' })).toEqual({ slug: 'example' });
    expect(parseError(updateUrlSchema, {}).issues[0]!.message).toBe('nothing to update');
  });
});

describe('validation middleware', () => {
  it('formats root and nested issues', () => {
    const rootError = parseError(
      z.object({}).refine(() => false, { error: 'root failure' }),
      {}
    );
    expect(formatValidationError(rootError)).toEqual({
      message: 'root failure',
      issues: [{ path: '', message: 'root failure' }],
    });

    const nestedError = parseError(z.object({ email: emailSchema }), { email: 'bad' });
    expect(formatValidationError(nestedError)).toEqual({
      message: 'email: should be a proper email address',
      issues: [{ path: 'email', message: 'should be a proper email address' }],
    });
  });

  it('validates the body by default and calls next', () => {
    const middleware = validate(z.object({ name: z.string() }));
    const req = mockRequest({ body: { name: 'Alice' } });
    const res = mockResponse();
    const next = vi.fn();

    middleware(req, res, next);

    expect(req.validated).toEqual({ name: 'Alice' });
    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('returns JSON errors by default', () => {
    const middleware = validate(z.object({ name: z.string() }));
    const req = mockRequest({ body: { name: 123 } });
    const res = mockResponse();
    const next = vi.fn();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      msg: expect.stringContaining('name:'),
      errors: [{ path: 'name', message: expect.any(String) }],
    });
  });

  it('supports custom sources and invalid handlers', () => {
    const onInvalid = vi.fn();
    const middleware = validate(emailQuerySchema, { source: 'query', onInvalid });
    const req = mockRequest({ query: { email: 'bad' } });
    const res = mockResponse();
    const next = vi.fn();

    middleware(req, res, next);

    expect(onInvalid).toHaveBeenCalledWith(res, expect.any(String), expect.any(Array));
    expect(res.status).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();

    const validReq = mockRequest({ query: { email: 'alice@example.com' } });
    const validNext = vi.fn();
    middleware(validReq, mockResponse(), validNext);
    expect(validNext).toHaveBeenCalledTimes(1);
    expect(validReq.validated).toEqual({ email: 'alice@example.com' });
  });

  it('supports params source', () => {
    const middleware = validate(idParamSchema, { source: 'params' });
    const req = mockRequest({ params: { id: '550e8400-e29b-41d4-a716-446655440000' } });
    const next = vi.fn();

    middleware(req, mockResponse(), next);

    expect(next).toHaveBeenCalledTimes(1);
  });
});

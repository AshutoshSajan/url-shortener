import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcrypt';
import { ValidationError } from 'sequelize';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getErrorMessage, getRouteParam, validPassword } from '../src/utils/helpers.js';
import { findProjectRoot, getProjectRoot } from '../src/utils/paths.js';

describe('helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('extracts messages from Sequelize validation errors', () => {
    const validationError = new ValidationError('Validation error', [
      { message: 'first problem' },
      { message: 'second problem' },
    ] as unknown as ConstructorParameters<typeof ValidationError>[1]);

    expect(getErrorMessage(validationError)).toBe('first problem; second problem');
  });

  it('falls back for validation errors without details', () => {
    const emptyValidationError = new ValidationError('No details', []);
    expect(getErrorMessage(emptyValidationError)).toBe('No details');
  });

  it('handles regular errors and non-error values', () => {
    expect(getErrorMessage(new Error('plain error'))).toBe('plain error');
    expect(getErrorMessage('string failure')).toBe('string failure');
    expect(getErrorMessage(42)).toBe('42');
  });

  it('normalizes route parameters', () => {
    expect(getRouteParam('slug')).toBe('slug');
    expect(getRouteParam(['first', 'second'])).toBe('first');
    expect(getRouteParam([])).toBe('');
    expect(getRouteParam(undefined)).toBe('');
  });

  it('checks matching and non-matching passwords', async () => {
    const hash = await bcrypt.hash('Password123!', 4);
    await expect(validPassword('Password123!', hash)).resolves.toBe(true);
    await expect(validPassword('wrongpass', hash)).resolves.toBe(false);
  });

  it('logs and rethrows password comparison failures', async () => {
    const failure = new Error('compare exploded');
    vi.spyOn(bcrypt, 'compare').mockRejectedValueOnce(failure);
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    await expect(validPassword('Password123!', 'hash')).rejects.toBe(failure);
    expect(consoleSpy).toHaveBeenCalledWith(
      expect.stringContaining('password matching error'),
      'compare exploded'
    );
  });
});

describe('paths', () => {
  it('finds the nearest ancestor containing package.json', () => {
    const start = path.join(process.cwd(), 'src', 'utils');
    expect(findProjectRoot(start)).toBe(process.cwd());
    expect(getProjectRoot()).toBe(process.cwd());
    expect(fs.existsSync(path.join(getProjectRoot(), 'package.json'))).toBe(true);
  });

  it('returns the working directory when no package.json exists upward', () => {
    expect(findProjectRoot('/path-that-does-not-exist-url-shortener')).toBe(process.cwd());
  });
});

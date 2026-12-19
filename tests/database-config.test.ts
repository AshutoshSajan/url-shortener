import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createSequelize,
  defaultDatabaseConfig,
  loadDatabaseConfig,
} from '../src/config/database.js';

const tempRoot = '/tmp/opencode/url-shortener-db-tests';

function getOptions(instance: ReturnType<typeof createSequelize>) {
  return (
    instance as unknown as {
      options: {
        storage?: string;
        logging?: unknown;
        dialectOptions?: Record<string, unknown>;
      };
    }
  ).options;
}

function writeConfig(name: string, content: string): string {
  fs.mkdirSync(tempRoot, { recursive: true });
  const filePath = path.join(tempRoot, name);
  fs.writeFileSync(filePath, content);
  return filePath;
}

afterEach(() => {
  vi.restoreAllMocks();
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('loadDatabaseConfig', () => {
  it('returns defaults when the config file does not exist', () => {
    expect(loadDatabaseConfig(path.join(tempRoot, 'missing.json'))).toBe(defaultDatabaseConfig);
  });

  it('parses a valid config file', () => {
    const configPath = writeConfig(
      'valid.json',
      JSON.stringify({
        development: { dialect: 'sqlite', storage: './custom.sqlite3' },
      })
    );
    expect(loadDatabaseConfig(configPath)).toEqual({
      development: { dialect: 'sqlite', storage: './custom.sqlite3' },
    });
  });

  it('falls back to defaults for invalid JSON', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const configPath = writeConfig('invalid.json', '{ not valid json');

    expect(loadDatabaseConfig(configPath)).toBe(defaultDatabaseConfig);
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Could not parse'));
  });
});

describe('createSequelize', () => {
  it('creates the default sqlite connection using test defaults', async () => {
    const instance = createSequelize();
    expect(instance.getDialect()).toBe('sqlite');
    expect(getOptions(instance).storage).toBe(':memory:');
    await instance.close();
  });

  it('supports explicit config path, logging and resolved storage paths', async () => {
    const loggingSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const configPath = writeConfig(
      'explicit.json',
      JSON.stringify({
        development: { dialect: 'sqlite', storage: './data/test.sqlite3' },
      })
    );
    const instance = createSequelize({
      env: { NODE_ENV: 'development', DB_LOGGING: 'true' },
      configPath,
      projectRoot: tempRoot,
    });

    expect(getOptions(instance).storage).toBe(
      path.resolve(tempRoot, 'data/test.sqlite3')
    );
    expect(getOptions(instance).logging).toBeTypeOf('function');
    (getOptions(instance).logging as (...args: unknown[]) => void)('query');
    expect(loggingSpy).toHaveBeenCalledWith('query');
    await instance.close();
  });

  it('uses built-in development defaults when config entries are missing', async () => {
    const configPath = writeConfig('empty.json', '{}');
    const instance = createSequelize({
      env: {},
      configPath,
      projectRoot: tempRoot,
    });

    expect(getOptions(instance).storage).toBe(
      path.resolve(tempRoot, 'database.sqlite3')
    );
    await instance.close();
  });

  it('allows configured envs without a storage value', async () => {
    const configPath = writeConfig(
      'no-storage.json',
      JSON.stringify({ test: { dialect: 'sqlite' } })
    );
    const instance = createSequelize({
      env: { NODE_ENV: 'test' },
      configPath,
      projectRoot: tempRoot,
    });

    expect(getOptions(instance).storage).toBeUndefined();
    await instance.close();
  });

  it('uses Turso/libSQL when TURSO_DATABASE_URL is configured', async () => {
    fs.mkdirSync(tempRoot, { recursive: true });
    const databasePath = path.join(tempRoot, 'turso.sqlite3');
    const instance = createSequelize({
      env: {
        TURSO_DATABASE_URL: `file:${databasePath}`,
        TURSO_AUTH_TOKEN: 'test-token',
        POSTGRES_URL: 'postgres://user:pass@localhost:5432/urls',
      },
    });

    expect(instance.getDialect()).toBe('sqlite');
    expect(getOptions(instance).storage).toBe(`file:${databasePath}`);

    await instance.query('CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)');
    await instance.query("INSERT INTO items (name) VALUES ('one')");

    await instance.transaction(async (transaction) => {
      await instance.query("INSERT INTO items (name) VALUES ('committed')", {
        transaction,
      });
    });

    await expect(
      instance.transaction(async (transaction) => {
        await instance.query("INSERT INTO items (name) VALUES ('rolled-back')", {
          transaction,
        });
        throw new Error('roll back transaction');
      })
    ).rejects.toThrow('roll back transaction');

    const [rows] = await instance.query('SELECT id, name FROM items ORDER BY id');
    expect(rows).toEqual([
      { id: 1, name: 'one' },
      { id: 2, name: 'committed' },
    ]);

    await instance.query('DROP TABLE items');
    await instance.close();
  });

  it('uses POSTGRES_URL with SSL enabled when PGSSL is true', async () => {
    const instance = createSequelize({
      env: {
        POSTGRES_URL: 'postgres://user:pass@localhost:5432/urls',
        PGSSL: 'true',
      },
    });

    expect(instance.getDialect()).toBe('postgres');
    expect(getOptions(instance).dialectOptions).toMatchObject({
      ssl: { require: true, rejectUnauthorized: false },
    });
    await instance.close();
  });

  it('uses POSTGRES_URL without SSL options by default', async () => {
    const instance = createSequelize({
      env: {
        POSTGRES_URL: 'postgres://user:pass@localhost:5432/urls',
      },
    });

    expect(instance.getDialect()).toBe('postgres');
    expect(getOptions(instance).dialectOptions?.ssl).toBeUndefined();
    await instance.close();
  });
});

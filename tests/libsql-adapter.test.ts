import fs from 'node:fs';
import path from 'node:path';
import type { InArgs } from '@libsql/client';
import { afterEach, describe, expect, it } from 'vitest';
import { createLibsqlDialectModule, LibsqlDatabase } from '../src/config/libsql.js';

const tempRoot = '/tmp/opencode/url-shortener-libsql-tests';
let databaseCounter = 0;

function databaseUrl(): string {
  fs.mkdirSync(tempRoot, { recursive: true });
  databaseCounter += 1;
  return `file:${path.join(tempRoot, `db-${databaseCounter}.sqlite3`)}`;
}

function openDatabase(url = databaseUrl()): Promise<LibsqlDatabase> {
  const dialect = createLibsqlDialectModule({ url, authToken: 'test-token' });
  return new Promise<LibsqlDatabase>((resolve, reject) => {
    let instance: LibsqlDatabase | undefined;
    instance = new dialect.Database(
      ':memory:',
      dialect.OPEN_READWRITE | dialect.OPEN_CREATE,
      (error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(instance as LibsqlDatabase);
      }
    );
  });
}

function runSql(
  db: LibsqlDatabase,
  sql: string,
  params?: InArgs
): Promise<{ lastID: number; changes: number }> {
  return new Promise((resolve, reject) => {
    const callback = function (
      this: { lastID: number; changes: number },
      error: Error | null
    ): void {
      if (error) {
        reject(error);
        return;
      }
      resolve({ lastID: this.lastID, changes: this.changes });
    };

    if (params === undefined) {
      db.run(sql, callback);
    } else {
      db.run(sql, params, callback);
    }
  });
}

function allSql(db: LibsqlDatabase, sql: string, params?: InArgs): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const callback = (
      error: Error | null,
      rows?: Record<string, unknown>[]
    ): void => {
      if (error) {
        reject(error);
        return;
      }
      resolve(rows ?? []);
    };

    if (params === undefined) {
      db.all(sql, callback);
    } else {
      db.all(sql, params, callback);
    }
  });
}

async function nextTick(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 10));
}

afterEach(() => {
  fs.rmSync(tempRoot, { recursive: true, force: true });
});

describe('libsql dialect module', () => {
  it('opens a libSQL database asynchronously and reports connection errors', async () => {
    const dialect = createLibsqlDialectModule({ url: databaseUrl() });
    expect(dialect.OPEN_READWRITE).toBe(2);
    expect(dialect.OPEN_CREATE).toBe(4);

    const db = await openDatabase();
    expect(db.filename).toBe(':memory:');
    await new Promise<void>((resolve, reject) => {
      db.close((error) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });

    const badDialect = createLibsqlDialectModule({ url: 'invalid://database' });
    const error = await new Promise<Error | null>((resolve) => {
      new badDialect.Database(':memory:', 6, (connectionError) => {
        resolve(connectionError);
      });
    });
    expect(error).toBeInstanceOf(Error);
  });

  it('runs statements, reports metadata, maps rows and serializes callbacks', async () => {
    const db = await openDatabase();

    let serialized = false;
    db.serialize(() => {
      serialized = true;
    });
    expect(serialized).toBe(true);

    const created = await runSql(
      db,
      'CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT UNIQUE)'
    );
    expect(created.changes).toBe(0);

    const first = await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['alpha']);
    expect(first).toEqual({ lastID: 1, changes: 1 });

    const second = await runSql(db, 'INSERT INTO items (name) VALUES ($1)', {
      $1: 'beta',
    });
    expect(second).toEqual({ lastID: 2, changes: 1 });

    const updated = await runSql(db, 'UPDATE items SET name = ? WHERE id = ?', [
      'gamma',
      1,
    ]);
    expect(updated).toEqual({ lastID: 2, changes: 1 });

    const rows = await allSql(db, 'SELECT id, name FROM items ORDER BY id');
    expect(rows).toEqual([
      { id: 1, name: 'gamma' },
      { id: 2, name: 'beta' },
    ]);

    const filtered = await allSql(db, 'SELECT id, name FROM items WHERE name = ?', [
      'beta',
    ]);
    expect(filtered).toEqual([{ id: 2, name: 'beta' }]);

    db.run('PRAGMA foreign_keys = ON');
    await nextTick();

    db.close();
  });

  it('supports commit, rollback, savepoints and transaction error handling', async () => {
    const url = databaseUrl();
    const db = await openDatabase(url);
    await runSql(db, 'CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT)');

    await runSql(db, 'BEGIN');
    await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['kept']);
    await runSql(db, 'COMMIT');
    expect(await allSql(db, 'SELECT name FROM items')).toEqual([{ name: 'kept' }]);

    await runSql(db, 'BEGIN IMMEDIATE');
    await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['discarded']);
    await expect(runSql(db, 'BEGIN EXCLUSIVE')).rejects.toThrow(
      'A transaction is already active on this connection'
    );
    await runSql(db, 'ROLLBACK');
    expect(await allSql(db, 'SELECT name FROM items')).toEqual([{ name: 'kept' }]);

    await runSql(db, 'BEGIN DEFERRED');
    await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['outer']);
    await runSql(db, 'SAVEPOINT item_savepoint');
    await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['inner']);
    await runSql(db, 'ROLLBACK TO SAVEPOINT item_savepoint');
    await runSql(db, 'RELEASE SAVEPOINT item_savepoint');
    await runSql(db, 'COMMIT');
    expect(await allSql(db, 'SELECT name FROM items ORDER BY id')).toEqual([
      { name: 'kept' },
      { name: 'outer' },
    ]);

    await expect(runSql(db, 'COMMIT')).rejects.toThrow(
      'Cannot commit: no active transaction'
    );
    await expect(runSql(db, 'ROLLBACK')).rejects.toThrow(
      'Cannot rollback: no active transaction'
    );

    expect(await allSql(db, 'BEGIN IMMEDIATE')).toEqual([]);
    await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['via-all']);
    expect(await allSql(db, 'COMMIT')).toEqual([]);
    expect(await allSql(db, 'SELECT name FROM items ORDER BY id')).toEqual([
      { name: 'kept' },
      { name: 'outer' },
      { name: 'via-all' },
    ]);

    await runSql(db, 'BEGIN');
    await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['closed-during-tx']);
    await new Promise<void>((resolve) => {
      db.close(() => resolve());
    });

    const reopened = await openDatabase(url);
    expect(await allSql(reopened, 'SELECT name FROM items ORDER BY id')).toEqual([
      { name: 'kept' },
      { name: 'outer' },
      { name: 'via-all' },
    ]);
    await new Promise<void>((resolve) => {
      reopened.close(() => resolve());
    });
  });

  it('returns execution errors through callbacks and ignores callbacks that are omitted', async () => {
    const db = await openDatabase();
    await runSql(db, 'CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT UNIQUE)');
    await runSql(db, 'INSERT INTO items (name) VALUES (?)', ['alpha']);

    await expect(
      runSql(db, 'INSERT INTO items (id, name) VALUES (?, ?)', [1, 'duplicate'])
    ).rejects.toMatchObject({ code: 'SQLITE_CONSTRAINT' });

    await expect(allSql(db, 'SELECT * FROM missing_table')).rejects.toThrow(
      /no such table/
    );

    db.run('INSERT INTO missing_table VALUES (1)');
    await nextTick();

    await new Promise<void>((resolve) => {
      db.close(() => resolve());
    });
  });
});

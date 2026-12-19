import { createClient } from '@libsql/client';
import type {
  Client,
  InArgs,
  ResultSet,
  Transaction,
  TransactionMode,
} from '@libsql/client';

export interface LibsqlDialectOptions {
  url: string;
  authToken?: string;
}

type ExecuteCallback = (
  this: Statement,
  error: Error | null,
  rows?: Record<string, unknown>[]
) => void;

class Statement {
  lastID: number;
  changes: number;

  constructor(lastID: number, changes: number) {
    this.lastID = lastID;
    this.changes = changes;
  }
}

const noop: ExecuteCallback = () => undefined;

function resolveArgs(
  paramsOrCallback: InArgs | ExecuteCallback | undefined,
  callback: ExecuteCallback | undefined
): { params: InArgs; callback: ExecuteCallback } {
  if (typeof paramsOrCallback === 'function') {
    return { params: [], callback: paramsOrCallback };
  }

  return { params: paramsOrCallback ?? [], callback: callback ?? noop };
}

function resultToRows(result: ResultSet): Record<string, unknown>[] {
  return result.rows.map((row) => {
    const record: Record<string, unknown> = {};
    result.columns.forEach((column, index) => {
      record[column] = row[index];
    });
    return record;
  });
}

function getTransactionCommand(sql: string): 'begin' | 'commit' | 'rollback' | null {
  const normalized = sql
    .trim()
    .replace(/;+\s*$/, '')
    .replace(/\s+/g, ' ')
    .toUpperCase();

  if (/^BEGIN(?:\s|$)/.test(normalized)) {
    return 'begin';
  }
  if (/^COMMIT(?:\s|$)/.test(normalized)) {
    return 'commit';
  }
  if (/^ROLLBACK(?:\s+TRANSACTION)?\s+TO\s/.test(normalized)) {
    return null;
  }
  if (/^ROLLBACK(?:\s|$)/.test(normalized)) {
    return 'rollback';
  }
  return null;
}

function transactionMode(sql: string): TransactionMode {
  return /\b(?:IMMEDIATE|EXCLUSIVE)\b/i.test(sql) ? 'write' : 'deferred';
}

export class LibsqlDatabase {
  filename: string;
  private client!: Client;
  private transaction: Transaction | null = null;
  private queue: Array<() => Promise<void>> = [];
  private processing = false;

  constructor(
    options: LibsqlDialectOptions,
    filename: string,
    _mode: number,
    callback: (error: Error | null) => void
  ) {
    this.filename = filename;
    try {
      this.client = createClient({ url: options.url, authToken: options.authToken });
      queueMicrotask(() => callback(null));
    } catch (error) {
      const failure = error as Error;
      queueMicrotask(() => callback(failure));
    }
  }

  serialize(callback: () => void): void {
    callback();
  }

  private enqueue(task: () => Promise<void>): void {
    this.queue.push(task);
    if (!this.processing) {
      void this.processQueue();
    }
  }

  private async processQueue(): Promise<void> {
    this.processing = true;
    try {
      while (this.queue.length > 0) {
        const task = this.queue.shift()!;
        await task();
      }
    } finally {
      this.processing = false;
    }
  }

  private async executeSql(sql: string, params: InArgs): Promise<ResultSet | null> {
    const command = getTransactionCommand(sql);

    if (command === 'begin') {
      if (this.transaction) {
        throw new Error('A transaction is already active on this connection');
      }
      this.transaction = await this.client.transaction(transactionMode(sql));
      return null;
    }

    if (command === 'commit' || command === 'rollback') {
      const transaction = this.transaction;

      if (!transaction) {
        throw new Error(`Cannot ${command}: no active transaction`);
      }

      this.transaction = null;
      try {
        if (command === 'commit') {
          await transaction.commit();
        } else {
          await transaction.rollback();
        }
      } finally {
        transaction.close();
      }
      return null;
    }

    const executor = this.transaction ?? this.client;
    return executor.execute({ sql, args: params });
  }

  private runStatement(
    sql: string,
    params: InArgs,
    callback: ExecuteCallback,
    includeRows: boolean
  ): void {
    this.enqueue(async () => {
      let meta = new Statement(0, 0);
      let rows: Record<string, unknown>[] | undefined;

      try {
        const result = await this.executeSql(sql, params);
        if (result) {
          const lastID =
            result.lastInsertRowid === undefined ? 0 : Number(result.lastInsertRowid);
          meta = new Statement(lastID, result.rowsAffected);
          rows = resultToRows(result);
        } else if (includeRows) {
          rows = [];
        }
      } catch (error) {
        callback.call(new Statement(0, 0), error as Error);
        return;
      }

      if (includeRows) {
        callback.call(meta, null, rows);
      } else {
        callback.call(meta, null);
      }
    });
  }

  run(
    sql: string,
    paramsOrCallback?: InArgs | ExecuteCallback,
    callback?: ExecuteCallback
  ): void {
    const parsed = resolveArgs(paramsOrCallback, callback);
    this.runStatement(sql, parsed.params, parsed.callback, false);
  }

  all(
    sql: string,
    paramsOrCallback?: InArgs | ExecuteCallback,
    callback?: ExecuteCallback
  ): void {
    const parsed = resolveArgs(paramsOrCallback, callback);
    this.runStatement(sql, parsed.params, parsed.callback, true);
  }

  close(callback?: (error: Error | null) => void): void {
    this.enqueue(async () => {
      this.transaction?.close();
      this.transaction = null;
      this.client.close();
      callback?.(null);
    });
  }
}

export function createLibsqlDialectModule(options: LibsqlDialectOptions) {
  class Database extends LibsqlDatabase {
    constructor(
      filename: string,
      mode: number,
      callback: (error: Error | null) => void
    ) {
      super(options, filename, mode, callback);
    }
  }

  return {
    OPEN_READWRITE: 2,
    OPEN_CREATE: 4,
    Database,
  };
}

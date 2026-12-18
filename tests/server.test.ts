import type { AddressInfo } from 'node:net';
import { pathToFileURL } from 'node:url';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import { isMainModule, runCli } from '../src/bin/www.js';
import { sequelize } from '../src/models/index.js';
import {
  getBindAddress,
  getListeningMessage,
  handleServerError,
  normalizePort,
  resolveRawPort,
  startServer,
} from '../src/server.js';

function closeServer(server: { close: (callback: () => void) => unknown }): Promise<void> {
  return new Promise((resolve) => {
    server.close(() => resolve());
  });
}

function errnoError(overrides: Partial<NodeJS.ErrnoException> = {}): NodeJS.ErrnoException {
  return Object.assign(new Error('server error'), overrides);
}

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(async () => {
  await sequelize.close();
});

describe('server helpers', () => {
  it('normalizes ports', () => {
    expect(normalizePort('3000')).toBe(3000);
    expect(normalizePort('0')).toBe(0);
    expect(normalizePort('named-pipe')).toBe('named-pipe');
    expect(normalizePort('-5')).toBe(false);
  });

  it('resolves raw port values from arguments and environment', () => {
    expect(resolveRawPort('4000', '5000')).toBe('4000');
    expect(resolveRawPort(undefined, '5000')).toBe('5000');
    expect(resolveRawPort(undefined, undefined)).toBe('3000');
  });

  it('formats bind addresses and listening messages', () => {
    expect(getBindAddress(3000)).toBe('Port 3000');
    expect(getBindAddress('/tmp/app.sock')).toBe('Pipe /tmp/app.sock');

    expect(getListeningMessage({ port: 4321 } as AddressInfo, 3000)).toBe(
      'Server is listening on port 4321...'
    );
    expect(getListeningMessage('\\\\.\\pipe\\app', 'pipe-name')).toBe(
      'Server is listening on pipe \\\\.\\pipe\\app...'
    );
    expect(getListeningMessage(null, 'pipe-name')).toBe(
      'Server is listening on port pipe-name...'
    );
    expect(getListeningMessage({ port: undefined } as unknown as AddressInfo, 3000)).toBe(
      'Server is listening on port 3000...'
    );
  });

  it('handles non-listen and known server errors', () => {
    const exit = vi.fn();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect(() => handleServerError(errnoError({ syscall: 'open' }), 3000, exit)).toThrow(
      'server error'
    );
    expect(() =>
      handleServerError(errnoError({ syscall: 'listen', code: 'ENOENT' }), 3000, exit)
    ).toThrow('server error');

    handleServerError(errnoError({ syscall: 'listen', code: 'EACCES' }), 3000, exit);
    expect(errorSpy).toHaveBeenCalledWith('Port 3000 requires elevated privileges');
    expect(exit).toHaveBeenCalledWith(1);

    exit.mockClear();
    errorSpy.mockClear();
    handleServerError(errnoError({ syscall: 'listen', code: 'EADDRINUSE' }), '/tmp/app.sock', exit);
    expect(errorSpy).toHaveBeenCalledWith('Pipe /tmp/app.sock is already in use');
    expect(exit).toHaveBeenCalledWith(1);
  });
});

describe('startServer', () => {
  it('starts with defaults on an ephemeral port and shuts down', async () => {
    const originalPort = process.env.PORT;
    process.env.PORT = '0';
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    try {
      const server = await startServer();
      expect(server).toBeDefined();
      const address = server!.address() as AddressInfo;
      expect(address.port).toBeGreaterThan(0);
      expect(
        logSpy.mock.calls.some((call) =>
          String(call[0]).includes('Server is listening on port')
        )
      ).toBe(true);
      await closeServer(server!);
    } finally {
      process.env.PORT = originalPort;
    }
  });

  it('exits via process.exit for invalid ports when no exit handler is injected', async () => {
    const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => undefined) as never);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const initialize = vi.fn();

    const server = await startServer({ portValue: '-1', initialize });

    expect(server).toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('Invalid PORT value: -1'));
    expect(exitSpy).toHaveBeenCalledWith(1);
  });

  it('starts with injected dependencies and handles runtime server errors', async () => {
    const initialize = vi.fn().mockResolvedValue(undefined);
    const exit = vi.fn();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const server = await startServer({
      app,
      portValue: '0',
      initialize,
      exit,
    });

    expect(server).toBeDefined();
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(
      logSpy.mock.calls.some((call) => String(call[0]).includes('Server is listening on port'))
    ).toBe(true);

    server!.emit(
      'error',
      errnoError({ syscall: 'listen', code: 'EADDRINUSE' })
    );
    expect(errorSpy).toHaveBeenCalledWith(expect.stringContaining('is already in use'));
    expect(exit).toHaveBeenCalledWith(1);
    await closeServer(server!);
  });

  it('logs and exits when initialization rejects with an Error', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const exit = vi.fn();

    const server = await startServer({
      portValue: '0',
      initialize: vi.fn().mockRejectedValue(new Error('database unavailable')),
      exit,
    });

    expect(server).toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith(expect.any(String), 'database unavailable');
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('logs raw initialization rejection values', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const exit = vi.fn();

    const server = await startServer({
      app,
      portValue: '0',
      initialize: vi.fn().mockRejectedValue('raw initialization failure'),
      exit,
    });

    expect(server).toBeUndefined();
    expect(errorSpy).toHaveBeenCalledWith(expect.any(String), 'raw initialization failure');
    expect(exit).toHaveBeenCalledWith(1);
  });
});

describe('CLI entrypoint guard', () => {
  it('detects when the module is the main entrypoint', () => {
    const metaUrl = pathToFileURL('/tmp/example-entry.js').href;
    expect(isMainModule(metaUrl, '/tmp/example-entry.js')).toBe(true);
    expect(isMainModule(metaUrl, '/tmp/another-entry.js')).toBe(false);
    expect(isMainModule(metaUrl, undefined)).toBe(false);
  });

  it('runs the starter only for the main module', () => {
    const metaUrl = pathToFileURL('/tmp/example-entry.js').href;
    const start = vi.fn().mockResolvedValue(undefined);
    const ignoredStart = vi.fn();

    runCli(metaUrl, '/tmp/example-entry.js', start);
    runCli(metaUrl, '/tmp/another-entry.js', ignoredStart);

    expect(start).toHaveBeenCalledTimes(1);
    expect(ignoredStart).not.toHaveBeenCalled();
  });
});

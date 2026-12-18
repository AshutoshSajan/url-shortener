import http from 'node:http';
import type { AddressInfo } from 'node:net';
import chalk from 'chalk';
import debugFactory from 'debug';
import type { Express } from 'express';
import app from './app.js';
import { initializeDatabase } from './db.js';

const debug = debugFactory('urlshortener:server');

export type Port = number | string | false;

export function normalizePort(val: string): Port {
  const port = Number.parseInt(val, 10);

  if (Number.isNaN(port)) {
    // named pipe
    return val;
  }

  if (port >= 0) {
    // port number
    return port;
  }

  return false;
}

export function resolveRawPort(
  portValue: string | undefined,
  envPort: string | undefined
): string {
  return portValue ?? envPort ?? '3000';
}

export function getBindAddress(port: number | string): string {
  return typeof port === 'string' ? `Pipe ${port}` : `Port ${port}`;
}

export function handleServerError(
  error: NodeJS.ErrnoException,
  port: number | string,
  exit: (code: number) => void
): void {
  if (error.syscall !== 'listen') {
    throw error;
  }

  const bind = getBindAddress(port);

  switch (error.code) {
    case 'EACCES':
      console.error(`${bind} requires elevated privileges`);
      exit(1);
      break;
    case 'EADDRINUSE':
      console.error(`${bind} is already in use`);
      exit(1);
      break;
    default:
      throw error;
  }
}

export function getListeningMessage(
  address: AddressInfo | string | null,
  port: number | string
): string {
  const bind =
    typeof address === 'string' ? `pipe ${address}` : `port ${address?.port ?? String(port)}`;

  return `Server is listening on ${bind}...`;
}

export interface StartServerOptions {
  app?: Express;
  portValue?: string;
  initialize?: () => Promise<void>;
  exit?: (code: number) => void;
}

export async function startServer(
  options: StartServerOptions = {}
): Promise<http.Server | undefined> {
  const expressApp = options.app ?? app;
  const initialize = options.initialize ?? initializeDatabase;
  const exit = options.exit ?? ((code: number) => process.exit(code));
  const rawPort = resolveRawPort(options.portValue, process.env.PORT);
  const port = normalizePort(rawPort);

  if (port === false) {
    console.error(chalk.red.bold(`Invalid PORT value: ${rawPort}`));
    exit(1);
    return undefined;
  }

  expressApp.set('port', port);

  const server = http.createServer(expressApp);

  server.on('error', (error: NodeJS.ErrnoException) => {
    handleServerError(error, port, exit);
  });

  server.on('listening', () => {
    const addr = server.address() as AddressInfo | string | null;
    const message = getListeningMessage(addr, port);
    console.log(chalk.green.bold(message));
    debug(message);
  });

  try {
    await initialize();
    await new Promise<void>((resolve) => {
      server.listen(port, resolve);
    });
    return server;
  } catch (error: unknown) {
    console.error(
      chalk.red.bold('Unable to initialize database:'),
      error instanceof Error ? error.message : error
    );
    exit(1);
    return undefined;
  }
}

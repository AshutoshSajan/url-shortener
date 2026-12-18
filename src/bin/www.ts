#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { startServer } from '../server.js';

export function isMainModule(metaUrl: string, entrypoint: string | undefined): boolean {
  return typeof entrypoint === 'string' && metaUrl === pathToFileURL(entrypoint).href;
}

export function runCli(
  metaUrl: string,
  entrypoint: string | undefined,
  start: () => Promise<unknown> = startServer
): void {
  if (isMainModule(metaUrl, entrypoint)) {
    void start();
  }
}

runCli(import.meta.url, process.argv[1]);

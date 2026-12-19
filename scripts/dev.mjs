import { spawn } from 'node:child_process';
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
const publicPort = Number(process.env.PORT) || 3000;
const apiPort = publicPort + 1;
const baseEnv = { ...process.env, PORT: String(publicPort) };

console.log(`\n  App: http://localhost:${publicPort}\n  API: http://localhost:${apiPort} (internal)\n`);

const processes = [
  spawn(pnpm, ['exec', 'vite-node', '--watch', '--script', 'src/bin/www.ts'], {
    stdio: 'inherit',
    env: { ...baseEnv, PORT: String(apiPort) },
  }),
  spawn(pnpm, ['exec', 'vite'], {
    stdio: 'inherit',
    env: baseEnv,
  }),
];

let shuttingDown = false;

function shutdown(code) {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;

  for (const child of processes) {
    if (!child.killed) {
      child.kill('SIGTERM');
    }
  }

  process.exitCode = code;
}

for (const child of processes) {
  child.on('exit', (code) => {
    shutdown(code ?? 0);
  });
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

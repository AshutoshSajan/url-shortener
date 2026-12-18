import { spawn } from 'node:child_process';

const pnpm = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';

const processes = [
  spawn(pnpm, ['exec', 'vite-node', '--watch', '--script', 'src/bin/www.ts'], {
    stdio: 'inherit',
  }),
  spawn(pnpm, ['exec', 'vite'], {
    stdio: 'inherit',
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

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export function findProjectRoot(startDirectory: string): string {
  let directory = startDirectory;

  while (true) {
    if (fs.existsSync(path.join(directory, 'package.json'))) {
      return directory;
    }

    const parent = path.dirname(directory);

    if (parent === directory) {
      return process.cwd();
    }

    directory = parent;
  }
}

export function getProjectRoot(): string {
  const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
  return findProjectRoot(currentDirectory);
}

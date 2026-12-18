import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  publicDir: false,
  build: {
    ssr: true,
    outDir: 'dist',
    emptyOutDir: true,
    target: 'node22',
    sourcemap: true,
    rolldownOptions: {
      input: path.resolve(rootDir, 'src/bin/www.ts'),
      output: {
        format: 'es',
        entryFileNames: 'bin/www.js',
      },
    },
  },
  ssr: {
    target: 'node',
  },
});

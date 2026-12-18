import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = {
    target: `http://localhost:${env.PORT || '3000'}`,
    changeOrigin: true,
  };

  return {
    plugins: [react()],
    build: {
      outDir: 'dist/client',
      emptyOutDir: true,
      sourcemap: true,
    },
    server: {
      port: 5173,
      proxy: {
        '/api': backend,
        '/health': backend,
        '^/(?!shorten$|login$|register$|health$)[A-Za-z0-9_-]+$': backend,
      },
    },
  };
});

import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const appPort = Number(process.env.PORT || env.PORT) || 3000;
  const apiPort = appPort + 1;
  const backend = {
    target: `http://localhost:${apiPort}`,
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
      port: appPort,
      strictPort: true,
      proxy: {
        '/api': backend,
        '/health': backend,
        '^/(?!shorten$|login$|register$|health$)[A-Za-z0-9_-]+$': backend,
      },
    },
  };
});

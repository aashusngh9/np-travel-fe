import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Same shape as production: nginx serves the app and passes /api to the backend.
    proxy: {
      '/api': {
        target: process.env.API_TARGET || 'http://localhost:8081',
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.js', globals: true },
});

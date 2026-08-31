import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    // Lets the app run same-origin (set VITE_API_URL to an empty string) when
    // the dev server is reached through a tunnel or another host.
    proxy: Object.fromEntries(
      ['/health', '/auth', '/todos'].map((path) => [
        path,
        { target: process.env.VITE_PROXY_TARGET ?? 'http://localhost:3001', changeOrigin: true },
      ])
    ),
  },
});

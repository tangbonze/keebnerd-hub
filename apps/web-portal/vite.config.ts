import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: process.env.VITE_BASE_PATH ?? './',
  resolve: {
    alias: {
      'protobufjs/minimal': 'protobufjs/minimal.js',
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'vial-coop-coep-headers',
      configureServer(server) {
        server.middlewares.use('/editors/vial', (_req, res, next) => {
          res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
          res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
          next();
        });
      },
    },
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    server: {
      deps: {
        inline: ['@zmkfirmware/zmk-studio-ts-client'],
      },
    },
  },
});

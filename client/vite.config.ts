import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['pdfjs-dist'],
  },
  resolve: {
    alias: {
      exifr: path.resolve(__dirname, 'node_modules/exifr/dist/full.esm.mjs'),
      '@zxcvbn-ts/core': path.resolve(__dirname, 'node_modules/@zxcvbn-ts/core'),
      '@zxcvbn-ts/language-common': path.resolve(__dirname, 'node_modules/@zxcvbn-ts/language-common'),
      '@zxcvbn-ts/language-en': path.resolve(__dirname, 'node_modules/@zxcvbn-ts/language-en'),
      'pdf-lib': path.resolve(__dirname, 'node_modules/pdf-lib'),
      jszip: path.resolve(__dirname, 'node_modules/jszip'),
      'pdfjs-dist': path.resolve(__dirname, 'node_modules/pdfjs-dist'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
});

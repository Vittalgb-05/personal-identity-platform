import { defineConfig } from 'vitest/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      zod: path.resolve(__dirname, 'server/node_modules/zod'),
      '@zxcvbn-ts/core': path.resolve(__dirname, 'client/node_modules/@zxcvbn-ts/core/dist/index.mjs'),
      '@zxcvbn-ts/language-common': path.resolve(
        __dirname,
        'client/node_modules/@zxcvbn-ts/language-common/dist/index.mjs'
      ),
      '@zxcvbn-ts/language-en': path.resolve(
        __dirname,
        'client/node_modules/@zxcvbn-ts/language-en/dist/index.mjs'
      ),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});

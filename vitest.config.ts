import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // packages/ui imports itself by name (shadcn/ui aliases); Next.js gets this from tsconfig.
    alias: [
      {
        find: /^@231cloud\/ui\/(.*)$/,
        replacement: fileURLToPath(new URL('./packages/ui/src/$1', import.meta.url)),
      },
      // apps/web's own `@/` imports (tsconfig paths in apps/web).
      {
        find: /^@\/(.*)$/,
        replacement: fileURLToPath(new URL('./apps/web/src/$1', import.meta.url)),
      },
    ],
  },
  test: {
    include: ['apps/*/test/**/*.test.{ts,tsx}', 'packages/*/test/**/*.test.{ts,tsx}'],
    globalSetup: ['tests/setup/postgres.ts'],
    testTimeout: 20_000,
    hookTimeout: 120_000,
  },
});

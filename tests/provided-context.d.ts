// Values the Vitest global setup (tests/setup/postgres.ts) provides to every test file.
declare module 'vitest' {
  export interface ProvidedContext {
    databaseUrl: string;
  }
}

export {};

// pnpm openapi: writes docs/api/openapi.json from the route definitions.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, relative } from 'node:path';
import {
  currentOpenApiDocument,
  OPENAPI_FILE,
  serializeDocument,
} from '../src/openapi/document.ts';

mkdirSync(dirname(OPENAPI_FILE), { recursive: true });
writeFileSync(OPENAPI_FILE, serializeDocument(currentOpenApiDocument()));
console.log(`Wrote ${relative(process.cwd(), OPENAPI_FILE)}`);

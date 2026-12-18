/**
 * Runs a Node program and restarts it when a source file is edited.
 *
 * Usage: node scripts/dev-watch.ts <dir>... -- <node arguments>
 *
 * Why not `node --watch`: on Windows, reading a file updates its last-access time and
 * the file watcher reports that as a change. Every time Next.js (or a test) read a shared
 * package, the API and worker restarted and dropped requests. Here a change counts only
 * when a file's modified time changes, or a file appears or disappears.
 */
import { type ChildProcess, spawn } from 'node:child_process';
import { readdirSync, statSync, watch } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const split = args.indexOf('--');
if (split < 1 || split === args.length - 1) {
  console.error('Usage: node scripts/dev-watch.ts <dir>... -- <node arguments>');
  process.exit(2);
}
const dirs = args.slice(0, split).map((dir) => resolve(dir));
const nodeArgs = args.slice(split + 1);

const MISSING = -1;
const modified = new Map<string, number>();

function modifiedTime(path: string): number {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return MISSING;
  }
}

for (const dir of dirs) {
  for (const name of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
    const path = join(dir, name);
    modified.set(path, modifiedTime(path));
  }
}

let child: ChildProcess | undefined;
let pending: ReturnType<typeof setTimeout> | undefined;

function start(): void {
  const current = spawn(process.execPath, nodeArgs, { stdio: 'inherit' });
  child = current;
  current.on('exit', (code, signal) => {
    if (child === current && signal === null) {
      console.log(`[dev-watch] exited with code ${String(code)}; waiting for a change`);
      child = undefined;
    }
  });
}

function restart(path: string): void {
  console.log(`[dev-watch] ${path} changed, restarting`);
  const old = child;
  child = undefined;
  if (old && old.exitCode === null && old.signalCode === null) {
    old.once('exit', start);
    old.kill();
  } else {
    start();
  }
}

for (const dir of dirs) {
  watch(dir, { recursive: true }, (_event, name) => {
    if (!name) return;
    const path = join(dir, name);
    const time = modifiedTime(path);
    if (modified.get(path) === time) return; // read, not an edit
    modified.set(path, time);
    clearTimeout(pending);
    pending = setTimeout(() => restart(path), 150);
  });
}

function stop(): void {
  child?.kill();
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);

start();

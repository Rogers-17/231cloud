/**
 * Browser tests against a production build, in one command (docs/DEVELOPMENT.md §CI):
 * starts the API, the worker and `next start`, waits until they answer, runs Playwright,
 * then stops what it started. CI runs exactly this; locally it uses other ports than
 * `pnpm dev` (web 3001, API 4100), so both can run at once.
 *
 *   pnpm build   (with API_ORIGIN=http://127.0.0.1:4100, so /api/v1 reaches this API)
 *   pnpm test:e2e:run [playwright arguments]
 *
 * Ports: E2E_WEB_PORT, E2E_API_PORT. Server logs: <temp>/231cloud-e2e/*.log.
 */
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { createWriteStream, existsSync } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB_DIR = path.join(ROOT, 'apps', 'web');
const LOG_DIR = path.join(tmpdir(), '231cloud-e2e');
const WEB_PORT = Number(process.env.E2E_WEB_PORT ?? 3001);
const API_PORT = Number(process.env.E2E_API_PORT ?? 4100);
const WEB_URL = `http://localhost:${WEB_PORT}`;
const API_HEALTH = `http://127.0.0.1:${API_PORT}/api/v1/health`;
const START_TIMEOUT_MS = 60_000;
const isWindows = process.platform === 'win32';

interface Server {
  name: string;
  child: ChildProcess;
  logFile: string;
}

const servers: Server[] = [];

function fail(message: string): never {
  console.error(`\ne2e-run: ${message}`);
  stopAll();
  process.exit(1);
}

function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

function start(
  name: string,
  args: string[],
  cwd: string,
  env: NodeJS.ProcessEnv,
): Server {
  const logFile = path.join(LOG_DIR, `${name}.log`);
  const log = createWriteStream(logFile);
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    // Its own process group on Linux/macOS, so stopping it also stops anything it started.
    detached: !isWindows,
    windowsHide: true,
  });
  child.stdout?.pipe(log);
  child.stderr?.pipe(log);
  const server = { name, child, logFile };
  servers.push(server);
  return server;
}

/** Stops a server and everything it started (taskkill on Windows, process group elsewhere). */
function stop(server: Server): void {
  const { pid, exitCode, signalCode } = server.child;
  if (pid === undefined || exitCode !== null || signalCode !== null) return;
  if (isWindows) {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      // Already gone.
    }
  }
}

function stopAll(): void {
  for (const server of servers) stop(server);
}

async function lastLines(file: string, count = 30): Promise<string> {
  const text = await readFile(file, 'utf8').catch(() => '');
  return text.trimEnd().split('\n').slice(-count).join('\n');
}

async function waitFor(url: string, label: string): Promise<void> {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const exited = servers.find((s) => s.child.exitCode !== null);
    if (exited) {
      fail(
        `the ${exited.name} stopped while starting (exit code ${exited.child.exitCode}). ` +
          `Last lines of ${exited.logFile}:\n${await lastLines(exited.logFile)}`,
      );
    }
    try {
      const response = await fetch(url, { redirect: 'manual' });
      if (response.status < 500) return;
    } catch {
      // Not listening yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  const logs = await Promise.all(
    servers.map(async (s) => `--- ${s.logFile}\n${await lastLines(s.logFile)}`),
  );
  fail(
    `${label} did not answer within ${START_TIMEOUT_MS / 1000} s.\n${logs.join('\n')}`,
  );
}

process.on('SIGINT', () => {
  stopAll();
  process.exit(130);
});

if (!existsSync(path.join(ROOT, '.env'))) {
  fail('no .env: run `pnpm db:start` first (it creates one from .env.example).');
}
if (!existsSync(path.join(WEB_DIR, '.next', 'BUILD_ID'))) {
  fail(
    `no production build: run \`pnpm build\` with API_ORIGIN=http://127.0.0.1:${API_PORT} first.`,
  );
}
for (const port of [WEB_PORT, API_PORT]) {
  if (await portInUse(port)) {
    fail(
      `port ${port} is already in use. Stop that server or set E2E_WEB_PORT/E2E_API_PORT.`,
    );
  }
}
await mkdir(LOG_DIR, { recursive: true });

// Values set here win over .env: Node's --env-file never overrides an existing variable.
const serverEnv = { ...process.env, API_PORT: String(API_PORT), APP_URL: WEB_URL };
start('api', ['--env-file=.env', 'apps/api/src/server.ts'], ROOT, serverEnv);
start('worker', ['--env-file=.env', 'apps/worker/src/main.ts'], ROOT, serverEnv);

const nextBin = createRequire(path.join(WEB_DIR, 'package.json')).resolve(
  'next/dist/bin/next',
);
const webEnv: NodeJS.ProcessEnv = {
  ...process.env,
  API_ORIGIN: `http://127.0.0.1:${API_PORT}`,
};
delete webEnv.NODE_ENV; // `next start` sets production itself and warns about other values
start('web', [nextBin, 'start', '--port', String(WEB_PORT)], WEB_DIR, webEnv);

await waitFor(API_HEALTH, 'The API');
await waitFor(`${WEB_URL}/sign-in`, 'The web app');
console.log(
  `e2e-run: API on ${API_PORT}, worker, web on ${WEB_URL}. Logs in ${LOG_DIR}\n`,
);

const playwrightCli = createRequire(path.join(ROOT, 'package.json')).resolve(
  '@playwright/test/cli',
);
// Asynchronous on purpose: the event loop keeps copying server output into the logs, so a
// chatty server never blocks on a full pipe while the tests run.
const status = await new Promise<number>((resolve) => {
  const tests = spawn(
    process.execPath,
    [playwrightCli, 'test', ...process.argv.slice(2)],
    {
      cwd: ROOT,
      stdio: 'inherit',
      env: { ...process.env, E2E_BASE_URL: WEB_URL, E2E_PRODUCTION: '1' },
    },
  );
  tests.once('error', () => resolve(1));
  tests.once('exit', (code) => resolve(code ?? 1));
});

stopAll();
console.log(`\ne2e-run: servers stopped. Logs in ${LOG_DIR}`);
process.exit(status);

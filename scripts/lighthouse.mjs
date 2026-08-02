import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

import { chromium } from '@playwright/test';

const require = createRequire(import.meta.url);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const reportDirectory = resolve(root, process.env.LIGHTHOUSE_REPORT_DIR ?? 'lighthouse-reports');
const reportPath = resolve(reportDirectory, 'report.json');
const viteCli = resolve(dirname(require.resolve('vite/package.json')), 'bin/vite.js');

async function availablePort() {
  if (process.env.LIGHTHOUSE_PORT) return Number(process.env.LIGHTHOUSE_PORT);

  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        server.close();
        reject(new Error('Could not allocate a Lighthouse preview port'));
        return;
      }
      server.close((error) => (error ? reject(error) : resolvePort(address.port)));
    });
  });
}

async function waitForPreview(url, preview) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (preview.exitCode !== null) throw new Error(`Preview exited with code ${preview.exitCode}`);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
    } catch {
      // The preview is still starting.
    }
    await delay(100);
  }
  throw new Error('Lighthouse preview did not become ready');
}

async function stopProcess(process) {
  if (process.exitCode !== null) return;
  process.kill('SIGTERM');
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if (process.exitCode !== null) return;
    await delay(50);
  }
  process.kill('SIGKILL');
}

async function runCommand(command, arguments_, options) {
  const child = spawn(command, arguments_, options);
  let standardOutput = '';
  let standardError = '';
  child.stdout?.on('data', (chunk) => {
    standardOutput += String(chunk);
  });
  child.stderr?.on('data', (chunk) => {
    standardError += String(chunk);
  });

  const exitCode = await new Promise((resolveExit, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => resolveExit(code ?? 1));
  });
  if (exitCode !== 0) {
    throw new Error(`${standardError || standardOutput || `Command exited with code ${exitCode}`}`.trim());
  }
}

const port = await availablePort();
const url = `http://127.0.0.1:${port}`;
const preview = spawn(
  process.execPath,
  [viteCli, 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { cwd: root, stdio: 'ignore' },
);

try {
  await waitForPreview(url, preview);
  await mkdir(reportDirectory, { recursive: true });
  await runCommand(
    process.execPath,
    [
      require.resolve('lighthouse/cli/index.js'),
      url,
      '--chrome-flags=--headless --no-sandbox --disable-dev-shm-usage',
      '--output=json',
      `--output-path=${reportPath}`,
      '--quiet',
    ],
    {
      cwd: root,
      env: { ...process.env, CHROME_PATH: chromium.executablePath() },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );

  const report = JSON.parse(await readFile(reportPath, 'utf8'));
  const categories = Object.entries(report.categories ?? {});
  const scores = categories.map(([id, category]) => ({ id, score: Math.round((category.score ?? 0) * 100) }));
  const strict = process.env.LIGHTHOUSE_STRICT === '1';
  const failures = strict ? scores.filter(({ score }) => score !== 100) : [];
  const metrics = [
    'first-contentful-paint',
    'largest-contentful-paint',
    'total-blocking-time',
    'cumulative-layout-shift',
  ]
    .map((id) => `${id}=${report.audits?.[id]?.displayValue ?? 'n/a'}`)
    .join(', ');

  console.log(`Lighthouse: ${scores.map(({ id, score }) => `${id} ${score}`).join(', ')}`);
  console.log(`Metrics: ${metrics}`);
  console.log(`Report: ${reportPath}`);

  if (failures.length > 0) {
    throw new Error(
      `Strict Lighthouse categories below 100: ${failures.map(({ id, score }) => `${id}=${score}`).join(', ')}`,
    );
  }
} finally {
  await stopProcess(preview);
}

import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = 4173;
const server = spawn('npm', ['run', 'preview:dist', '--', '--host', '127.0.0.1', '--port', String(port)], {
  stdio: 'ignore',
});

try {
  let response;
  for (let attempt = 0; attempt < 30; attempt += 1) {
    try {
      response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) break;
      await delay(100);
    } catch {
      await delay(100);
    }
  }

  if (!response?.ok) throw new Error('Preview server did not become ready');

  const checks = [
    ['/', 'text/html'],
    ['/deep/link', 'text/html'],
    ['/manifest.webmanifest', 'application/manifest+json'],
    ['/sw.js', 'text/javascript'],
  ];

  for (const [path, contentType] of checks) {
    const result = await fetch(`http://127.0.0.1:${port}${path}`, { signal: AbortSignal.timeout(2_000) });
    if (!result.ok) throw new Error(`${path} returned ${result.status}`);
    if (!result.headers.get('content-type')?.includes(contentType)) {
      throw new Error(`${path} did not return ${contentType}`);
    }
  }

  console.log(`Smoke-tested ${checks.length} production routes.`);
} finally {
  server.kill('SIGTERM');
}

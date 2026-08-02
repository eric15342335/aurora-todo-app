import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';

const port = 4174;
const baseURL = `http://127.0.0.1:${port}`;
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  stdio: 'ignore',
  detached: true,
});

async function waitForServer() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(baseURL, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
    } catch {
      await delay(250);
    }
  }
  throw new Error('Production preview did not start');
}

let browser;
const cases = [
  { name: 'desktop', viewport: { width: 1440, height: 1000 } },
  { name: 'mobile', viewport: { width: 390, height: 844 } },
];

try {
  await waitForServer();
  browser = await chromium.launch({ headless: true });

  for (const item of cases) {
    const page = await browser.newPage({ viewport: item.viewport, deviceScaleFactor: 1 });
    await page.goto(baseURL, { waitUntil: 'networkidle' });
    await page.locator('h1', { hasText: 'Aurora' }).waitFor();

    const metrics = await page.evaluate(() => {
      const card = document.querySelector('.todo-card');
      const workspace = document.querySelector('.workspace');
      const cardStyle = card ? getComputedStyle(card) : null;
      const workspaceRect = workspace?.getBoundingClientRect();
      return {
        horizontalOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cardBorderWidth: cardStyle?.borderTopWidth ?? null,
        cardRadius: cardStyle?.borderRadius ?? null,
        workspaceLeft: workspaceRect?.left ?? null,
        workspaceRight: workspaceRect ? innerWidth - workspaceRect.right : null,
      };
    });

    if (metrics.horizontalOverflow > 0) throw new Error(`${item.name}: horizontal overflow`);
    if (metrics.cardBorderWidth !== '0px') throw new Error(`${item.name}: card border is ${metrics.cardBorderWidth}`);
    if (metrics.cardRadius !== '0px') throw new Error(`${item.name}: card radius is ${metrics.cardRadius}`);
    if (item.name === 'mobile' && (metrics.workspaceLeft !== 0 || metrics.workspaceRight !== 0)) {
      throw new Error(`${item.name}: workspace is not full bleed`);
    }

    await page.close();
  }
  console.log(`Verified ${cases.length} responsive production layouts.`);
} finally {
  if (browser) await browser.close();
  if (server.pid) {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {
      server.kill('SIGTERM');
    }
  }
}

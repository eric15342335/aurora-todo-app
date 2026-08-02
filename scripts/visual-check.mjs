import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';

const baseURL = 'http://127.0.0.1:4174';
const server = spawn('npm', ['run', 'preview', '--', '--host', '127.0.0.1', '--port', '4174'], {
  stdio: 'ignore',
  detached: true,
});

const waitForServer = async () => {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const response = await fetch(baseURL);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error('Production preview did not start');
};

await mkdir('artifacts/screenshots', { recursive: true });
await waitForServer();
const browser = await chromium.launch({ headless: true });

const cases = [
  { name: 'desktop', viewport: { width: 1440, height: 1000 } },
  { name: 'mobile', viewport: { width: 390, height: 844 } },
];

try {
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
        title: document.title,
        horizontalOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        cardBorderWidth: cardStyle?.borderTopWidth ?? null,
        cardRadius: cardStyle?.borderRadius ?? null,
        workspaceLeft: workspaceRect?.left ?? null,
        workspaceRight: workspaceRect ? innerWidth - workspaceRect.right : null,
      };
    });

    if (metrics.horizontalOverflow > 0)
      throw new Error(`${item.name}: horizontal overflow ${metrics.horizontalOverflow}px`);
    if (metrics.cardBorderWidth !== '0px') throw new Error(`${item.name}: card border is ${metrics.cardBorderWidth}`);
    if (metrics.cardRadius !== '0px') throw new Error(`${item.name}: card radius is ${metrics.cardRadius}`);
    if (item.name === 'mobile' && (metrics.workspaceLeft !== 0 || metrics.workspaceRight !== 0)) {
      throw new Error(`${item.name}: workspace is not full bleed: ${JSON.stringify(metrics)}`);
    }

    await page.screenshot({ path: `artifacts/screenshots/${item.name}.png`, fullPage: true });
    console.log(`${item.name}: ${JSON.stringify(metrics)}`);
    await page.close();
  }
} finally {
  await browser.close();
  process.kill(-server.pid, 'SIGTERM');
}

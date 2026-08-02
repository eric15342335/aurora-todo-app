import { expect, test } from '@playwright/test';

import { openApp } from './helpers.js';

test('has an installable manifest, an active service worker, and an offline launch', async ({ context, page }) => {
  await openApp(page);
  await page.waitForLoadState('load');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  if (!(await page.evaluate(() => Boolean(navigator.serviceWorker.controller)))) {
    await page.reload({ waitUntil: 'networkidle' });
  }

  const session = await context.newCDPSession(page);
  await session.send('Page.enable');
  const installability = await session.send('Page.getInstallabilityErrors');
  const appManifest = await session.send('Page.getAppManifest');

  expect(installability.installabilityErrors).toEqual([]);
  expect(appManifest.errors).toEqual([]);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest');

  const manifestResponse = await page.request.get('/manifest.webmanifest');
  expect(manifestResponse.ok()).toBe(true);
  const manifest = (await manifestResponse.json()) as {
    display: string;
    icons: { purpose?: string; sizes: string; src: string; type: string }[];
    id: string;
    scope: string;
    start_url: string;
  };
  expect(manifest).toMatchObject({ display: 'standalone', id: '/', scope: '/', start_url: '/' });
  expect(manifest.icons).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ sizes: '192x192', type: 'image/png' }),
      expect.objectContaining({ sizes: '512x512', type: 'image/png', purpose: 'any' }),
      expect.objectContaining({ sizes: '512x512', type: 'image/png', purpose: 'maskable' }),
    ]),
  );

  await context.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Aurora', exact: true })).toBeVisible();
  await context.setOffline(false);
});

test('uses the native install prompt when the browser exposes it', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    Object.defineProperties(event, {
      prompt: {
        value: () => {
          Reflect.set(globalThis, '__auroraInstallPromptCalled', true);
          return Promise.resolve();
        },
      },
      userChoice: {
        value: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
      },
    });
    globalThis.dispatchEvent(event);
  });

  const install = page.getByRole('button', { name: 'Install Aurora' });
  await expect(install).toHaveAttribute('data-install-ready', 'true');
  await install.click();
  await expect
    .poll(() => page.evaluate(() => Boolean(Reflect.get(globalThis, '__auroraInstallPromptCalled'))))
    .toBe(true);
  await expect(install).toHaveCount(0);
});

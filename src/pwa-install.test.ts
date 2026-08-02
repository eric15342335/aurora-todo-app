import { afterEach, describe, expect, it, vi } from 'vitest';

import { getInstallInstructions } from './pwa-install';

function setNavigator(userAgent: string, maxTouchPoints = 0): void {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent);
  Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: maxTouchPoints });
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'maxTouchPoints');
  vi.restoreAllMocks();
});

describe('PWA installation guidance', () => {
  it.each([
    {
      expected: 'firefox-desktop',
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:141.0) Gecko/20100101 Firefox/141.0',
    },
    {
      expected: 'firefox-android',
      userAgent: 'Mozilla/5.0 (Android 16; Mobile; rv:141.0) Gecko/141.0 Firefox/141.0',
    },
    {
      expected: 'ios-share',
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 Version/18.6 Mobile/15E148 Safari/604.1',
    },
    {
      expected: 'safari-dock',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_5) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15',
    },
    {
      expected: 'browser-menu',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/138.0.0.0 Safari/537.36',
    },
  ])('selects $expected instructions', ({ expected, userAgent }) => {
    setNavigator(userAgent);
    expect(getInstallInstructions().method).toBe(expected);
  });

  it('recognizes iPadOS desktop-style user agents', () => {
    setNavigator(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1',
      5,
    );
    expect(getInstallInstructions().method).toBe('ios-share');
  });
});

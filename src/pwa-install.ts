export interface BeforeInstallPromptEvent extends Event {
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

interface NavigatorWithStandalone extends Navigator {
  readonly standalone?: boolean;
}

export interface InstallInstructions {
  readonly description: string;
  readonly method: 'browser-menu' | 'firefox-android' | 'firefox-desktop' | 'ios-share' | 'safari-dock';
  readonly steps: readonly string[];
}

export function isStandaloneApp(): boolean {
  const standaloneNavigator = navigator as NavigatorWithStandalone;
  return globalThis.matchMedia('(display-mode: standalone)').matches || standaloneNavigator.standalone === true;
}

export function getInstallInstructions(): InstallInstructions {
  const userAgent = navigator.userAgent;
  const isAppleMobile =
    /iPad|iPhone|iPod/.test(userAgent) || (userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
  const isAndroid = userAgent.includes('Android');
  const isFirefox = /Firefox|FxiOS/.test(userAgent);
  const isSafari = userAgent.includes('Safari') && !/Chrome|Chromium|CriOS|Edg|FxiOS|OPR/.test(userAgent);

  if (isAppleMobile) {
    return {
      method: 'ios-share',
      description: 'Apple platforms install web apps from the browser Share menu.',
      steps: ['Open the Share menu.', 'Choose Add to Home Screen.', 'Confirm by choosing Add.'],
    };
  }

  if (isFirefox && isAndroid) {
    return {
      method: 'firefox-android',
      description: 'Firefox for Android can install Aurora from its browser menu.',
      steps: ['Open the Firefox menu.', 'Choose Install or Add to Home screen.', 'Confirm the installation.'],
    };
  }

  if (isFirefox) {
    return {
      method: 'firefox-desktop',
      description: 'Firefox for desktop does not currently provide native manifest-based PWA installation.',
      steps: [
        'Use Firefox for Android to install Aurora from its menu.',
        'On desktop, install Aurora with Chrome, Edge, or Safari, or use a trusted Firefox PWA extension.',
      ],
    };
  }

  if (isSafari && userAgent.includes('Macintosh')) {
    return {
      method: 'safari-dock',
      description: 'Safari on macOS installs web apps through Add to Dock.',
      steps: ['Open Safari’s File menu.', 'Choose Add to Dock.', 'Confirm the app name and choose Add.'],
    };
  }

  return {
    method: 'browser-menu',
    description: 'Your browser can install Aurora from its app or page menu.',
    steps: ['Open the browser menu.', 'Choose Install app or Add to Home screen.', 'Confirm the installation.'],
  };
}

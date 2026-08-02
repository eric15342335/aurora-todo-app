import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import './fonts.css';
import './index.css';

import { createTheme, MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';

import { App } from './app';

const theme = createTheme({
  primaryColor: 'orange',
  defaultRadius: 'md',
  fontFamily: '"Manrope Variable", sans-serif',
  headings: { fontFamily: '"Source Serif 4 Variable", serif' },
});
globalThis.addEventListener(
  'load',
  () => {
    globalThis.setTimeout(() => registerSW({ immediate: true }), 0);
  },
  { once: true },
);

const root = document.querySelector('#root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <MantineProvider theme={theme} defaultColorScheme="auto">
      <Notifications position="top-right" />
      <App />
    </MantineProvider>
  </StrictMode>,
);

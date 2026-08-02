import './index.css';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from './app';

if ('serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }));
    },
    { once: true },
  );
}

const root = document.querySelector('#root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

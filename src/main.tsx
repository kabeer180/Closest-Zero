import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app/App';
import './lib/install';
import './styles.css';

// The service worker caches the app shell, so the app opens offline (C4).
// autoUpdate: a new version installs in the background and applies on next open.
registerSW({ immediate: true });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

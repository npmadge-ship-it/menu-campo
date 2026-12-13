import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';
import App from './App';

declare global {
  interface Window {
    __menuCampoPendingUpdate?: () => void;
  }
}

function notifyUpdateAvailable(applyUpdate: () => void) {
  window.__menuCampoPendingUpdate = applyUpdate;
  window.dispatchEvent(
    new CustomEvent('pwa:need-refresh', {
      detail: { applyUpdate },
    })
  );
}

const hadController =
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  Boolean(navigator.serviceWorker.controller);

let swRegistration: ServiceWorkerRegistration | undefined;

const updateSW = registerSW({
  immediate: true,
  onRegisteredSW(_swUrl, registration) {
    swRegistration = registration;
  },
  onNeedRefresh() {
    notifyUpdateAvailable(() => {
      void updateSW(true);
    });
  },
});

if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  // With skipWaiting enabled, existing users on older SW versions upgrade immediately.
  // When a newer SW activates while V3.2+ is already open, surface a clean refresh prompt.
  let refreshPrompted = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || refreshPrompted) return;
    refreshPrompted = true;
    notifyUpdateAvailable(() => {
      window.location.reload();
    });
  });

  // Proactively check for SW updates whenever returning to the PWA (especially iOS Safari)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void swRegistration?.update().catch(() => {
        // Ignore offline update check failures
      });
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

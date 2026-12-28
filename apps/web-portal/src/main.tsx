import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/theme.css';
import { App } from './App';

if (
  import.meta.env.PROD &&
  typeof window !== 'undefined' &&
  window.isSecureContext &&
  !window.crossOriginIsolated &&
  'serviceWorker' in navigator
) {
  navigator.serviceWorker.addEventListener(
    'controllerchange',
    () => window.location.reload(),
    { once: true },
  );
  void navigator.serviceWorker.register('./coi-serviceworker.js').catch(() => {
    // Non-fatal fallback if SW registration is blocked
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

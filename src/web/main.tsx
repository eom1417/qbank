import './design-system/components/xr/styles.js';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './app/routes.js';
import { SessionProvider } from './capabilities/identity/session.js';
import { I18nProvider } from './platform/i18n/i18n.js';

const root = document.getElementById('root');
if (!root) throw new Error('missing #root');

createRoot(root).render(
  <StrictMode>
    <I18nProvider>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </I18nProvider>
  </StrictMode>,
);

// Installable on a phone (PWA). Only for the built app on a secure address: in development a
// worker would keep stale files, and browsers refuse workers on plain http (except localhost).
if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext)
  void navigator.serviceWorker.register('/sw.js');

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '../design-system/tokens/xr/assets.js';
import { App } from './App.js';
import { SettingsProvider } from './settings.js';
import './proto.css';
import './screens.css';

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <SettingsProvider>
        <App />
      </SettingsProvider>
    </StrictMode>,
  );
}

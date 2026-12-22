import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Private experience prototype (OD-9): a separate static bundle from src/web/prototype with
 * synthetic data only. It has no API proxy and never talks to the QBank server.
 * Figures come from scripts/prototype/make_media.py (git-ignored output).
 */
export default defineConfig({
  root: 'src/web/prototype',
  base: './',
  publicDir: '../../../.data/xr-prototype-media',
  plugins: [react()],
  build: { outDir: '../../../.data/xr-prototype', emptyOutDir: true },
  preview: {
    host: '0.0.0.0',
    port: 5190,
    strictPort: true,
    allowedHosts: ['test--5190.dev.remote.e-m.sa'],
  },
});

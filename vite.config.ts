import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * The dashboard lives at /spotify_stats/app/. GitHub Pages has no rewrites, so the build also writes
 * app/index.html (a copy of index.html) to make that URL load directly and survive a refresh.
 */
function appPage(): Plugin {
  return {
    name: 'app-page',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const index = bundle['index.html'];
      if (index?.type !== 'asset') this.error('index.html missing from the build');
      this.emitFile({ type: 'asset', fileName: 'app/index.html', source: index.source });
    },
  };
}

// The site is served from https://<user>.github.io/spotify_stats/ on GitHub Pages.
export default defineConfig({
  base: '/spotify_stats/',
  plugins: [react(), appPage()],
  worker: { format: 'es' },
  build: { chunkSizeWarningLimit: 800 },
});

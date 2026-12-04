import { defineConfig } from 'vite';
import legacy from '@vitejs/plugin-legacy';

export default defineConfig({
  plugins: [
    legacy({
      targets: ['safari >= 11', 'chrome >= 60', 'es2015'],
      renderLegacyChunks: true,
      modernPolyfills: true
    })
  ]
});

import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // works from a domain root or any sub-folder
  build: {
    chunkSizeWarningLimit: 800, // three.js is most of the bundle
    rollupOptions: { input: ['index.html', 'privacy/index.html'] },
  },
});

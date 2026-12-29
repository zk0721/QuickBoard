import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

const root = __dirname;

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        board: resolve(root, 'board.html'),
        settings: resolve(root, 'settings.html'),
        library: resolve(root, 'library.html'),
        boards: resolve(root, 'boards.html'),
        toolbar: resolve(root, 'toolbar.html'),
        export: resolve(root, 'export.html'),
        tutorial: resolve(root, 'tutorial.html'),
      },
    },
  },
  css: {
    modules: {
      localsConvention: 'camelCase',
    },
  },
});

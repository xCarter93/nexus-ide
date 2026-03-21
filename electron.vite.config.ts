import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@nexus-ide/shared': resolve(__dirname, 'packages/shared/src'),
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    resolve: {
      alias: {
        '@nexus-ide/shared': resolve(__dirname, 'packages/shared/src'),
      },
    },
  },
  renderer: {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@nexus-ide/shared': resolve(__dirname, 'packages/shared/src'),
        '@renderer': resolve(__dirname, 'src/renderer/src'),
      },
    },
  },
});

import tailwindcss from '@tailwindcss/vite';
import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';
import legacyCss from './scripts/legacy-css';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      // JS chạy được trên trình duyệt TV đời cũ (Tizen, webOS, Android TV)
      legacy({
        targets: ['chrome >= 38'], // LG webOS 3 (2016-2017) = Chrome 38, Samsung 2017 = Chrome 47
        modernTargets: ['chrome >= 64', 'edge >= 79', 'firefox >= 67', 'safari >= 12'],
        modernPolyfills: [
          'es.global-this',
          'es.array.flat',
          'es.array.flat-map',
          'es.array.at',
          'es.object.from-entries',
          'es.object.has-own',
          'es.promise.all-settled',
          'es.promise.finally',
          'es.string.replace-all',
          'es.string.match-all',
          'web.queue-microtask',
        ],
      }),
      legacyCss(),
    ],
    build: {
      // Giữ nguyên CSS gốc cho trình duyệt hiện đại, CSS cho TV cũ do legacyCss() lo
      cssTarget: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
  };
});

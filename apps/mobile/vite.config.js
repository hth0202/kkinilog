import { createRequire } from 'node:module';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const require = createRequire(import.meta.url);
const reactDir = path.dirname(require.resolve('react/package.json'));
const reactDomDir = path.dirname(require.resolve('react-dom/package.json'));
const isNative = process.env.VITE_NATIVE === '1';

export default defineConfig({
  base: isNative ? './' : '/kkinilog/',
  resolve: {
    alias: {
      react: reactDir,
      'react-dom': reactDomDir,
    },
    dedupe: ['react', 'react-dom'],
  },
  plugins: [
    react(),
    ...(!isNative
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['assets/kkinilog-rabbit-icon-512.png', 'icon.svg'],
            manifest: {
              id: '/kkinilog/',
              name: '끼니록',
              short_name: '끼니록',
              description: '한 끼씩 남기고, 내 식습관 패턴을 살펴보는 기록 앱',
              lang: 'ko',
              start_url: '/kkinilog/',
              scope: '/kkinilog/',
              display: 'standalone',
              background_color: '#ffffff',
              theme_color: '#ffffff',
              icons: [
                {
                  src: 'assets/kkinilog-rabbit-icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'any',
                },
                {
                  src: 'assets/kkinilog-rabbit-icon-512.png',
                  sizes: '512x512',
                  type: 'image/png',
                  purpose: 'maskable',
                },
              ],
            },
            workbox: {
              globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
            },
          }),
        ]
      : []),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore', 'firebase/storage', 'firebase/app-check'],
        },
      },
    },
  },
});

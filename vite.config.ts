import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import path from 'path';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null, // registered in UpdateBanner via useRegisterSW
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Pulmonary Critical Master',
        short_name: 'PulmCritical',
        description: 'Respiratory failure, blood gases, ventilation, ARDS and ECMO, asthma and COPD attacks, pneumonia, TB, pulmonary embolism workup, pulmonary hypertension, pleural disease, sleep apnea, shock, sepsis and pediatric lung disease: interactive and checked against primary sources.',
        theme_color: '#075985',
        background_color: '#0b1220',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
});

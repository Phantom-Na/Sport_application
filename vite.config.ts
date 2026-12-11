import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

const BASE = '/Sport_application/'

export default defineConfig({
  base: BASE,
  // L'onglet Programme (708 exercices traduits + planche anatomique) pèse ~800 Ko, chargé à part et mis en cache hors ligne.
  build: { chunkSizeWarningLimit: 850 },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'icon.svg'],
      manifest: {
        name: 'Sport',
        short_name: 'Sport',
        description: 'Suivi des repas, des calories et du poids',
        lang: 'fr',
        display: 'standalone',
        start_url: BASE,
        scope: BASE,
        theme_color: '#0b0b0c',
        background_color: '#0b0b0c',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,json,webmanifest,woff2,wasm}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      },
    }),
  ],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    environment: 'jsdom',
    // Fuseau fixé (France) : sans cela, en UTC (CI), les tests de « jour local » ne peuvent pas échouer.
    env: { TZ: 'Europe/Paris' },
    globals: true,
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
  },
})

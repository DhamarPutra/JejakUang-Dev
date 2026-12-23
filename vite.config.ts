import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({ 
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icons/*.png'],
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,ico,webmanifest}'],
        navigateFallback: '/JejakUang/index.html',
        cleanupOutdatedCaches: true,
      },
      manifest: {
        name: 'JejakUang',
        short_name: 'JejakUang',
        description: 'Aplikasi pencatat keuangan pribadi offline-first',
        theme_color: '#ffffff',
        background_color: '#f2f6fc',
        icons: [
          {
            src: 'icons/icon192.png',
            sizes: '192x192',
            type: 'image/png'
          },
          {
            src: 'icons/icon512.png',
            sizes: '512x512',
            type: 'image/png'
          }
        ]
      }
    })
  ],
  base: "/JejakUang/",
});

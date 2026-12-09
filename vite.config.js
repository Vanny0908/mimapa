import { defineConfig, loadEnv } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
export default defineConfig(({ mode }) => {
const name = loadEnv(mode, process.cwd()).VITE_APP_NAME || 'MiMapa';
return {
  base: './',
  plugins: [VitePWA({
    registerType: 'prompt',
    includeAssets: ['icons/*.png','data/*.json'],
    manifest: { name, short_name: name, description: 'Tu mapa personal para repartir y registrar lugares.', lang: 'es', start_url: './', scope: './', display: 'standalone', background_color: '#f4f6f2', theme_color: '#11695e', icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
    ] },
    workbox: { globPatterns: ['**/*.{js,css,html,png,svg,woff2}'], maximumFileSizeToCacheInBytes: 4000000, cleanupOutdatedCaches: true, navigateFallback: 'index.html' }
  })],
  build: { target: 'es2022', rolldownOptions: { output: { manualChunks(id) {
    if (id.endsWith('/src/config.js') || id.endsWith('/src/utils.js') || id.endsWith('/src/hierarchy.js') || id.endsWith('/src/areas.js') || id.includes('/lucide/')) return 'comun';
    if (id.includes('@firebase') || id.includes('/firebase/')) return 'firebase';
    if (id.includes('/leaflet/')) return 'leaflet';
  } } } }
}; });

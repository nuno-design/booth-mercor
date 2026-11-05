import { defineConfig } from 'vite';
export default defineConfig({
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  preview: { host: '127.0.0.1', port: 5175, strictPort: true },
  optimizeDeps: { entries: ['index.html', 'artwork.html'] },
  build: { rollupOptions: { input: { main: 'index.html', artwork: 'artwork.html' }, output: { manualChunks: { three: ['three'], controls: ['three/addons/controls/OrbitControls.js'] } } } }
});

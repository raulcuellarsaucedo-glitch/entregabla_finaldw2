import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const proxyApi = {
  '/api': {
    target: 'http://127.0.0.1:3001',
    changeOrigin: false,
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    proxy: proxyApi,
  },
  // El modo compilado («vite preview») NO usa server.proxy por omisión
  // en todas las versiones: hay que declarar el proxy acá también,
  // o el fetch('/api/...') del Vue compilado nunca llega al backend.
  preview: {
    port: 4173,
    proxy: proxyApi,
  },
})

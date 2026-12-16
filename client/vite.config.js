import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath } from 'node:url'

const clientDirectory = fileURLToPath(new URL('.', import.meta.url))
const propertiesDirectory = fileURLToPath(
  new URL('../server/data/', import.meta.url)
)

export default defineConfig({
  devtools: {
    apply: 'serve',
  },

  plugins: [react()],

  server: {
    port: 5173,
    strictPort: true,
    fs: {
      allow: [clientDirectory, propertiesDirectory],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        changeOrigin: true,
      },
    },
  },
})
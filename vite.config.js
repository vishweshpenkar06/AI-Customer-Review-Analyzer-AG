import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { reticle } from '@reticlehq/vite-plugin'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), reticle()], // reticle() is dev-only, dropped from vite build
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: true,
    exclude: ['backend/**', 'node_modules/**', '.mimocode/**'],
  },
})

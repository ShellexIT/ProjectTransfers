import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 7000,
    cors: true,
    strictPort: true,
    hmr: {
      clientPort: 7000
    },
    allowedHosts: [
      'sda-front-end',
      'sda-testing',
      'localhost',
      '.localhost',
      'shellex.sda-cloud.tech'
    ],
    
    proxy: {
      '/api': {
        target: 'http://sda-back-end:3000',
        changeOrigin: true,
        secure: false,
        ws: true, // Enable websocket proxy if needed
      }
    }
  },
  preview: {
    port: 7000,
    host: '0.0.0.0'
  }
})
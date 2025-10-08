import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0', // Allow external connections
    port: 7000,
    cors: true, // Enable CORS
    strictPort: true, 
    hmr: {
      clientPort: 7000 
    },
  
    allowedHosts: [
      'sda-front-end',
      'sda-testing',
      'localhost',
      '.localhost'
    ]
    
  },
  preview: {
    port: 7000,
    host: '0.0.0.0'
  }
})

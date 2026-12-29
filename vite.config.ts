import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Proxy /api/* to the local backend so the browser never needs CORS and
    // never sees the Gemini key. Match the backend PORT (default 8787).
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
})

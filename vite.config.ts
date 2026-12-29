import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // Use the same-origin rewrite for this store's Vercel deployment.
  define: process.env.VERCEL === '1' && (!process.env.VITE_API_URL ||
    /^https:\/\/test-site-62tj\.onrender\.com(\/api)?\/?$/.test(process.env.VITE_API_URL.trim()))
    ? { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') } : {},
  plugins: [react()],
})

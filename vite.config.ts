import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import './scripts/engine-assets.mjs'
export default defineConfig({
  plugins: [react()],
  // Keep the offline cache and saved games on a stable, app-specific origin.
  preview: { host: '127.0.0.1', port: 42864, strictPort: true },
  server: { host: '127.0.0.1', port: 52864, strictPort: true },
})

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Use relative base path so GitHub Pages works under any repository subpath
export default defineConfig({
  base: './',
  plugins: [react()],
})

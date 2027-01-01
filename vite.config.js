import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react()],

  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase')) return 'vendor-firebase'
          if (id.includes('node_modules/lucide-react')) return 'vendor-lucide'
          if (id.includes('node_modules/i18next') || id.includes('react-i18next')) return 'vendor-i18n'
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('react-router')) return 'vendor-react'
        },
      },
    },
  },

  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        changeOrigin: true,
        secure: false,
        timeout: 360_000,
        proxyTimeout: 360_000,
        configure: (proxy) => {
          proxy.on('error', (err, req) => {
            console.error(`\n[Vite proxy] Could not reach API: ${err.message} for ${req.method} ${req.url}\n`)
          })
        },
      },
    },
  },
})

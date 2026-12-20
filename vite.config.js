import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  envDir: '.env',
  plugins: [react()],
  build: {
    // Conservative chunk size warning - actual chunks should be much smaller after splitting
    chunkSizeWarningLimit: 1000,
    // Optimize rollup output for better code splitting
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Core vendor split for better caching
          if (id.includes('node_modules')) {
            // Supabase is large, should be separate
            if (id.includes('@supabase')) {
              return 'supabase-vendor'
            }
            // React core is frequently cached
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) {
              return 'react-core'
            }
            // All other node_modules
            return 'vendors'
          }
        }
      }
    },
    // Enable minification for smaller bundles
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: false
      }
    },
    // Source maps in production for debugging on Vercel
    sourcemap: false,
    // Target modern browsers for smaller output
    target: 'esnext',
    // Split chunks at a reasonable threshold
    minRollupChunkSize: 20000
  },
  // Optimize dependencies - pre-bundle to avoid reimporting
  optimizeDeps: {
    include: ['react', 'react-dom', '@supabase/supabase-js'],
    exclude: []
  }
})

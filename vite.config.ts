import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on mode (development, production)
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), tailwindcss()],

    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@components': path.resolve(__dirname, './src/components'),
        '@api': path.resolve(__dirname, './src/api'),
        '@types': path.resolve(__dirname, './src/types'),
        '@hooks': path.resolve(__dirname, './src/hooks'),
        '@utils': path.resolve(__dirname, './src/utils'),
      },
    },

    // Development server configuration
    server: {
      port: 5173,
      // Proxy API requests to backend in development
      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },

    // Preview server configuration (for testing production builds)
    preview: {
      port: 4173,
      // Proxy API requests to backend in preview mode
      proxy: {
        '/api': {
          target: env.VITE_API_URL || 'http://localhost:3001',
          changeOrigin: true,
        },
      },
    },

    // Build optimization settings
    build: {
      // Generate sourcemaps for debugging production issues
      sourcemap: true,

      // Output directory
      outDir: 'dist',

      // Minification settings
      minify: 'esbuild',

      // Target modern browsers for better optimization
      target: 'es2022',

      // Rollup-specific options
      rollupOptions: {
        output: {
          // Manual chunk splitting for better caching
          manualChunks: {
            // Separate vendor chunk for React
            vendor: ['react', 'react-dom'],
          },
        },
      },

      // Asset size warning threshold (500kb)
      chunkSizeWarningLimit: 500,

      // Clear output directory before build
      emptyOutDir: true,
    },

    // Define environment variables to expose to client
    define: {
      __APP_VERSION__: JSON.stringify(process.env.npm_package_version || '0.0.0'),
    },
  }
})

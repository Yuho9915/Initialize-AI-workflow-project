import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: '/',
  plugins: [vue()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-core': ['vue', 'vue-router'],
          'element-plus': ['element-plus'],
          'element-icons': ['@element-plus/icons-vue'],
          'axios': ['axios']
        }
      }
    },
    chunkSizeWarningLimit: 600
  },
  server: {
    port: 5173,
    proxy: {
      '/api/files/upload': {
        target: 'http://localhost:3002',
        changeOrigin: true,
        timeout: 600000,
        proxyTimeout: 600000,
        followRedirects: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyReq) => {
            proxyReq.setHeader('connection', 'keep-alive');
          });
        }
      },
      '/api': {
        target: 'http://localhost:3002',
        changeOrigin: true,
        timeout: 600000,
        proxyTimeout: 600000,
        followRedirects: true,
        keepAliveTimeout: 600000
      },
      '/uploads': {
        target: 'http://localhost:3002',
        changeOrigin: true
      }
    }
  }
});

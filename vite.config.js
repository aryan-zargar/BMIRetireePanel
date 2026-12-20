import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from "@tailwindcss/vite"

// ✅ FIXED: Security configuration
export default defineConfig({
  plugins: [react(), tailwind()],
  
  server: {
    host: true,
    port: 5173,
    watch: { usePolling: true },
    
    // ✅ FIXED: Security Headers for development
    headers: {
      // Content Security Policy
      'Content-Security-Policy':
        "default-src 'self'; " +
        "script-src 'self' 'unsafe-inline' 'unsafe-eval'; " +
        "style-src 'self' 'unsafe-inline'; " +
        "img-src 'self' data: https:; " +
        "connect-src 'self' http://127.0.0.1:8080 http://localhost:8080;",
      
      // ✅ FIXED: Prevent MIME type sniffing
      'X-Content-Type-Options': 'nosniff',
      
      // ✅ FIXED: Prevent clickjacking
      'X-Frame-Options': 'DENY',
      
      // ✅ FIXED: Enable XSS protection
      'X-XSS-Protection': '1; mode=block',
      
      // ✅ FIXED: Referrer Policy
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      
      // ✅ FIXED: Permissions Policy
      'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    },
  },
  
  build: {
    // ✅ FIXED: Use Terser for minification
    minify: 'terser',
    
    // ✅ FIXED: Don't expose source maps in production
    sourcemap: false,
    
    // ✅ FIXED: Terser options to remove console in production
    terserOptions: {
      compress: {
        drop_console: true, // ✅ Remove console logs in production
        drop_debugger: true,
      },
      format: {
        comments: false,
      },
    },
  },
})

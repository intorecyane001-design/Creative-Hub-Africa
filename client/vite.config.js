import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Vite config for the CreativeHub Africa buyer frontend.
//
// API connectivity: the Express backend already enables CORS
// (app.use(cors()) in src/app.js), so the client calls it directly using
// VITE_API_URL (default http://localhost:4000/api). No dev proxy required.
// If you ever disable CORS on the backend, uncomment the proxy block below
// and switch the client to same-origin "/api".
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // proxy: {
    //   '/api': { target: 'http://localhost:4000', changeOrigin: true },
    // },
  },
});

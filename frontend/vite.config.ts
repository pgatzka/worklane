import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// The backend learns the address of this server from the forwarded
// headers, so Keycloak sends the browser back here after the sign-in.
const backend = { target: 'http://127.0.0.1:8080', xfwd: true }

export default defineConfig({
  plugins: [react()],
  server: {
    // The realm of Keycloak allows this port only.
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': backend,
      '/login': backend,
      '/oauth2': backend,
      '/sign-in': backend,
      '/sign-out': backend,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/testSetup.ts',
  },
})

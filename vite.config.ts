import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  // Allowlist, not 'VITE_': Clerk reads env vars by dynamic key, so Vite inlines the
  // whole import.meta.env object. Anything else VITE_-prefixed (Vercel's
  // VITE_VERCEL_GIT_COMMIT_MESSAGE, a stray VITE_ADMIN_EMAIL) would ship publicly.
  envPrefix: ['VITE_API_URL', 'VITE_CLERK_PUBLISHABLE_KEY', 'VITE_POSTHOG_', 'VITE_STRIPE_PUBLISHABLE_KEY'],
  server: {
    port: 5175,
    open: '/app.html',
  },
  build: {
    rollupOptions: {
      input: {
        app: resolve(__dirname, 'app.html'),
      }
    }
  }
})

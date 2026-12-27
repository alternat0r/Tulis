import { defineConfig } from 'vite'
import serviceWorker from './build/service-worker.js'

export default defineConfig({
  // Relative URLs work under https://<user>.github.io/<repo>/ and any other path.
  base: './',
  plugins: [serviceWorker()],
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/*.test.js'] },
})

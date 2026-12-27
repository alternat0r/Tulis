import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import serviceWorker from './build/service-worker.js'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'))

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  // Relative URLs work under https://<user>.github.io/<repo>/ and any other path.
  base: './',
  plugins: [serviceWorker()],
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/*.test.js'] },
})

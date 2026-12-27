import { defineConfig } from 'vite'

export default defineConfig({
  // Relative URLs work under https://<user>.github.io/<repo>/ and any other path.
  base: './',
  build: { chunkSizeWarningLimit: 900 },
  test: { include: ['tests/*.test.js'] },
})

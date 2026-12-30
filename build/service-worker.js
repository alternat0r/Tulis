import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'

const template = (version, files) => `const CACHE = 'tulis-${version}'
const FILES = ${JSON.stringify(files)}

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))))
})
// Sent when the user chooses to refresh, so the new version need not wait for every tab to close.
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting()
})
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tulis-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()))
})
self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  event.respondWith(caches.open(CACHE).then(async (cache) =>
    (await cache.match(request.mode === 'navigate' ? './index.html' : request, { ignoreVary: true })) ?? fetch(request)))
})
`

/** Emits sw.js listing every built file, so the whole app works without a network. */
export default function serviceWorker() {
  let outDir
  return {
    name: 'tulis-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
    },
    async closeBundle() {
      const entries = await readdir(outDir, { recursive: true, withFileTypes: true })
      const files = entries.filter((e) => e.isFile() && e.name !== 'sw.js')
        .map((e) => join(e.parentPath, e.name)).sort()
      const hash = createHash('sha256')
      for (const file of files) hash.update(file).update(await readFile(file))
      const urls = files.map((f) => `./${relative(outDir, f).replaceAll('\\', '/')}`)
      await writeFile(join(outDir, 'sw.js'), template(hash.digest('hex').slice(0, 12), urls))
    },
  }
}

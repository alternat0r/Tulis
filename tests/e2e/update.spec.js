import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { expect, test } from '@playwright/test'
import { start } from './helpers.js'

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json' }

// The built app from a server of our own, so that a "new version" can be published mid-test.
let server
let url
let release = 1
test.beforeAll(async () => {
  server = createServer(async (request, response) => {
    const path = new URL(request.url, 'http://x').pathname
    const file = normalize(path === '/' ? '/index.html' : path)
    try {
      let body = await readFile(join('dist', file))
      if (file.endsWith('sw.js') && release > 1) body = body.toString().replace("'tulis-", `'tulis-${release}-`)
      response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' })
      response.end(body)
    } catch {
      response.writeHead(404).end()
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  url = `http://127.0.0.1:${server.address().port}/`
})
test.afterAll(() => server.close())
test.use({ baseURL: async ({}, use) => use(url) })

test('a new version is offered, and refreshing keeps the work', async ({ page, context }) => {
  const errors = await start(page)
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  const banner = page.getByRole('status').filter({ hasText: 'new version' })
  await expect(page.locator('.ProseMirror')).toBeVisible()
  await expect(banner).toBeHidden()
  const other = await context.newPage()
  await other.goto(url)
  await expect(other.locator('.ProseMirror')).toBeVisible()

  release = 2
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update())
  await expect(banner).toBeVisible()
  await page.locator('.ProseMirror').click()
  await page.keyboard.type('typed just before refreshing')
  const reloaded = page.waitForEvent('load')
  await banner.getByRole('button', { name: 'Refresh' }).click()
  await reloaded
  await expect(page.locator('.ProseMirror')).toHaveText('typed just before refreshing')
  await expect(banner).toBeHidden()
  // The other window is told rather than reloaded under the user.
  await expect(other.getByText('Tulis was updated in another window.')).toBeVisible()
  expect(errors).toEqual([])
})

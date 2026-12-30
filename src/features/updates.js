import { el } from '../core/ui.js'

const CHECK_EVERY = 60 * 60 * 1000

/**
 * Registers the service worker and says when a newer version of the app is
 * waiting. Nothing changes under the user until they choose to refresh.
 */
export async function registerUpdates(app) {
  const workers = navigator.serviceWorker
  // Without a controller this is the first visit, and there is nothing to update from.
  const controlled = !!workers.controller
  let banner = null
  let asked = false

  const refresh = async (worker) => {
    await app.flush()
    // Reloading now would lose whatever could not be written.
    if (app.dirty) return
    asked = true
    if (worker?.state === 'installed') worker.postMessage('skip-waiting')
    else location.reload()
  }

  function offer(message, worker) {
    banner?.remove()
    banner = el('div.update-banner', { role: 'status' },
      el('span', {}, message),
      el('button.primary', { type: 'button', onclick: () => refresh(worker) }, 'Refresh'),
      el('button', { type: 'button', onclick: () => banner.remove() }, 'Later'))
    document.body.append(banner)
  }

  workers.addEventListener('controllerchange', () => {
    if (!controlled) return
    if (asked) location.reload()
    // Refreshed from another window: this one is still running the old files.
    else offer('Tulis was updated in another window.')
  })

  const registration = await workers.register('./sw.js')
  const ready = (worker) => offer('A new version of Tulis is ready.', worker)
  const watch = (worker) => worker?.addEventListener('statechange', () => {
    if (worker.state === 'installed' && workers.controller) ready(worker)
  })
  if (registration.waiting && controlled) ready(registration.waiting)
  watch(registration.installing)
  registration.addEventListener('updatefound', () => watch(registration.installing))

  // A page left open for days should still hear about new versions.
  const check = () => document.visibilityState === 'visible' && registration.update().catch(() => {})
  setInterval(check, CHECK_EVERY)
  document.addEventListener('visibilitychange', check)
}

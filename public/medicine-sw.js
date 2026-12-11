// BiLuna offline helper for the Medicine page only.
// It keeps the last copy of /patient/medicine and the site's own script and style files, so the page opens
// without internet. A visit that is sent to sign-in (signed out) deletes the saved copy.
const CACHE = 'biluna-medicine-v1'
const PAGE = '/patient/medicine'

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return

  // Script and style files: from the saved copy when there is one (their names change whenever they change).
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req)
        if (hit) return hit
        const res = await fetch(req)
        if (res.ok) cache.put(req, res.clone())
        return res
      }),
    )
    return
  }

  // The Medicine page itself: always the live page when online; the saved copy only when offline.
  if (req.mode === 'navigate' && url.pathname === PAGE) {
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          const cache = await caches.open(CACHE)
          if (res.ok && !res.redirected && new URL(res.url).pathname === PAGE) await cache.put(PAGE, res.clone())
          else await cache.delete(PAGE)
          return res
        })
        .catch(async () => (await caches.match(PAGE)) || Response.error()),
    )
  }
})

// Sign-out asks the helper to forget everything it kept.
self.addEventListener('message', (event) => {
  if (event.data === 'biluna-clear') event.waitUntil(caches.delete(CACHE))
})

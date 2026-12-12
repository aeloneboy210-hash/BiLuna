// BiLuna offline helper for the Medicine and Navigator pages only.
// It keeps the last copy of /patient/medicine and /patient/navigator and the site's own script and style files, so
// those pages open without internet. A visit that is sent to sign-in (signed out) deletes the saved copy.
const CACHE = 'biluna-medicine-v1'
const PAGES = ['/patient/medicine', '/patient/navigator']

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

  // The pages themselves: always the live page when online; the saved copy only when offline.
  if (req.mode === 'navigate' && PAGES.includes(url.pathname)) {
    const page = url.pathname
    event.respondWith(
      fetch(req)
        .then(async (res) => {
          const cache = await caches.open(CACHE)
          if (res.ok && !res.redirected && new URL(res.url).pathname === page) await cache.put(page, res.clone())
          else await Promise.all(PAGES.map((p) => cache.delete(p)))
          return res
        })
        .catch(async () => (await caches.match(page)) || Response.error()),
    )
  }
})

// Sign-out asks the helper to forget everything it kept.
self.addEventListener('message', (event) => {
  if (event.data === 'biluna-clear') event.waitUntil(caches.delete(CACHE))
})

// Офлайн-кэш.
// • Страница (index.html) — всегда свежая из сети, мимо кэша браузера; без сети — последняя сохранённая.
// • Файлы сборки (assets/*) — в общем кэше, который НЕ чистится при обновлении: их имена уникальны,
//   поэтому старая страница всегда найдёт свои стили и скрипты. Храним последние ~80 файлов.
const SHELL = 'oliva-shell-__BUILD__'
const ASSETS = 'oliva-assets'
const fresh = (url) => fetch(url, { cache: 'no-store', credentials: 'same-origin' })

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(SHELL).then((c) =>
      Promise.all(['./', './index.html'].map((u) => fresh(u).then((r) => r.ok && c.put(u, r)))).catch(() => {}),
    ),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== SHELL && k !== ASSETS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function trim() {
  const c = await caches.open(ASSETS)
  const keys = await c.keys()
  for (const k of keys.slice(0, Math.max(0, keys.length - 80))) await c.delete(k)
}

self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  // файл версии — всегда из сети, иначе обновление не заметить
  if (u.pathname.endsWith('/version.json')) return

  if (e.request.mode === 'navigate') {
    e.respondWith(
      fresh(e.request.url)
        .then((r) => {
          if (r.ok) {
            const c = r.clone()
            caches.open(SHELL).then((x) => x.put('./index.html', c))
          }
          return r
        })
        .catch(() => caches.match('./index.html')),
    )
    return
  }

  const hashed = u.pathname.includes('/assets/')
  e.respondWith(
    caches.match(e.request).then(
      (hit) =>
        hit ||
        fetch(e.request).then((r) => {
          // кладём в кэш только настоящий файл (не страницу ошибки)
          const type = r.headers.get('content-type') || ''
          if (r.ok && !type.includes('text/html')) {
            const c = r.clone()
            caches.open(hashed ? ASSETS : SHELL).then((x) => x.put(e.request, c)).then(() => hashed && trim())
          }
          return r
        }),
    ),
  )
})

// Push-уведомления
self.addEventListener('push', (e) => {
  let d = {}
  try {
    d = e.data ? e.data.json() : {}
  } catch {
    d = { title: 'Олива', body: e.data ? e.data.text() : '' }
  }
  e.waitUntil(
    self.registration.showNotification(d.title || 'Олива', {
      body: d.body || '',
      tag: d.tag || undefined,
      icon: './icon-192.png',
      badge: './icon-192.png',
      data: { url: d.url || './' },
    }),
  )
})
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const url = new URL(e.notification.data?.url || './', self.registration.scope).href
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope)) {
          c.postMessage({ type: 'open', url })
          return c.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})

// приложение просит включить новую версию сразу
self.addEventListener('message', (e) => {
  if (e.data?.type === 'skip-waiting') self.skipWaiting()
})

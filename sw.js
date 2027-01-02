/* ARUNIKA DIRI — service worker v2.48-instrumen-peluk-diri: offline sungguhan + notifikasi dorong */
const CACHE_NAME = 'arunika-diri-v54';
const APP_SHELL = ['./', './index.html', './manifest.json', './favicon.png', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png', './vendor/tailwind.js', './vendor/chart.umd.min.js', './vendor/lucide.min.js', './vendor/confetti.browser.min.js', './vendor/supabase.js', './vendor/fonts.css', './vendor/fonts/0QI8MX1D_JOuMw_hLdO6T2wV9KnW-MoFoq92nA.woff2', './vendor/fonts/0QI8MX1D_JOuMw_hLdO6T2wV9KnW-MoFoqF2nOeZ.woff2', './vendor/fonts/0QIvMX1D_JOuMwT7I-NP.woff2', './vendor/fonts/0QIvMX1D_JOuMwr7Iw.woff2', './vendor/fonts/J7aRnpd8CGxBHpUgtLMA7w.woff2', './vendor/fonts/J7aRnpd8CGxBHpUrtLMA7w.woff2', './vendor/fonts/J7aRnpd8CGxBHpUutLM.woff2', './vendor/fonts/J7acnpd8CGxBHp2VkaY6zp5yGw.woff2', './vendor/fonts/J7acnpd8CGxBHp2VkaY_zp4.woff2', './vendor/fonts/J7acnpd8CGxBHp2VkaYxzp5yGw.woff2', './vendor/fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko20yw.woff2', './vendor/fonts/LDIoaomQNQcsA88c7O9yZ4KMCoOg4Ko40yyygA.woff2', './assets/img-0da7d92875fd.webp', './assets/img-2b1f216a0f2b.webp', './assets/img-37e32ed3aa18.jpg', './assets/img-3ae38fa177f4.webp', './assets/img-60a2b35192b8.webp', './assets/img-7da9cb938bce.webp', './assets/img-82aaa1b49e00.webp', './assets/img-93bf24bfb2c4.webp', './assets/img-f83ffb416cd9.jpg', './sounds/checkin-mood.mp3', './sounds/pomodoro-selesai.mp3', './sounds/pengingat-tugas.mp3', './sounds/tugas-selesai.mp3'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(APP_SHELL.map((url) => cache.add(url))).then((r) => { const gagal = r.filter(x => x.status === 'rejected').length; if (gagal) console.warn('[Arunika] ' + gagal + ' aset gagal di-precache, akan dimuat saat online.'); }))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME && k !== 'arunika-lang-v1').map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase/Worker selalu ke jaringan

  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Aset lokal: cache-first, isi cache bila belum ada (vendor, font, gambar, suara, ikon)
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      });
    })
  );
});

/* Notifikasi dorong dari server (Web Push) */
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = { body: event.data ? event.data.text() : '' }; }
  event.waitUntil((async () => {
    let lang = 'id';
    try {
      const c = await caches.open('arunika-lang-v1');
      const r = await c.match('/__arunika_lang');
      if (r) lang = (await r.text()).trim() === 'en' ? 'en' : 'id';
    } catch (e) {}
    let title = data.title || data.judul || 'ARUNIKA DIRI';
    let body = data.body || data.isi || (lang === 'en' ? 'A gentle reminder for you.' : 'Ada pengingat lembut untukmu.');
    if (lang === 'en') {
      title = title.replace(/^Sebentar lagi: /, 'Coming up: ').replace(/^Tugas hari ini: /, "Today's task: ");
      body = body.replace(/^Mulai (\S+) • pengingat (\d+) menit sebelumnya$/, 'Starts $1 • reminder $2 minutes before')
                 .replace(/^Satu langkah kecil saja dulu, kamu bisa\.$/, 'Just one small step first — you can do this.');
    }
    const options = {
    body,
    icon: './icon-192.png',
    badge: './icon-192.png',
    tag: data.tag || data.sumber || 'arunika-pengingat',
    renotify: false,
    data: { url: data.url || './' }
  };
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || './';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) { client.navigate(target).catch(() => {}); return client.focus(); }
      }
      return self.clients.openWindow(target);
    })
  );
});

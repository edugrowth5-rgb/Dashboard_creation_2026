// कैश का नाम (जब भी कोई बड़ा अपडेट करें, तो v1 को v2 कर दें)
const CACHE_NAME = 'edu-hub-cache-v1';

// वे फाइलें जिन्हें इंस्टॉल होते ही ऑफ़लाइन के लिए सेव करना है
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

// 1. Install Event: ज़रूरी फाइलों को कैश में सेव करना
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(ASSETS_TO_CACHE);
      })
      .then(() => self.skipWaiting()) // नया Service Worker तुरंत एक्टिव करने के लिए
  );
});

// 2. Activate Event: पुराने और बेकार कैश को साफ करना
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. Fetch Event: ऑनलाइन और ऑफ़लाइन रिक्वेस्ट को हैंडल करना
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // केवल GET और उसी वेबसाइट की फाइलों को कैश करें (AdSense/बाहरी लिंक्स को छोड़ दें)
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) {
    return;
  }

  // HTML पेज के लिए: पहले इंटरनेट से ताज़ा पेज लाएं, फेल होने पर कैश दिखाएं
  if (req.headers.get('accept') && req.headers.get('accept').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((networkResponse) => {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, responseClone));
          return networkResponse;
        })
        .catch(() => caches.match(req).then((cachedResponse) => cachedResponse || caches.match('./index.html')))
    );
    return;
  }

  // बाकी फाइलों (इमेज, आइकन, manifest) के लिए: पहले कैश से दिखाएं, न मिलने पर इंटरनेट से लाएं
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(req).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, responseClone));
        return networkResponse;
      });
    })
  );
});

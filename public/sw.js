const CACHE = "seiko-uniforms-shell-v2";
const SHELL = ["/","/manifest.webmanifest?v=7","/brands/seiko-uniforms-v1/icons-v2/icon.svg","/brands/seiko-uniforms-v1/icons-v2/icon-32.png","/brands/seiko-uniforms-v1/icons-v2/icon-180.png","/brands/seiko-uniforms-v1/icons-v2/icon-192.png","/brands/seiko-uniforms-v1/icons-v2/icon-512.png","/brands/seiko-uniforms-v1/icons-v2/icon-maskable-1024.png","/brands/seiko-uniforms-v1/logo-black.svg","/fonts/seiko-uniforms/DM-Sans.ttf"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).pathname.startsWith("/api/")) return;
  event.respondWith(fetch(request).then(response => {
    if (response.ok && new URL(request.url).origin === self.location.origin) {
      const copy = response.clone();
      caches.open(CACHE).then(cache => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match(request).then(hit => hit || caches.match("/"))));
});

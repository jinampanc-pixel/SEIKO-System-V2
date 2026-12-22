const CACHE = "seiko-uniforms-shell-v2.1";
const SHELL = ["/","/manifest.webmanifest?v=7","/brands/seiko-uniforms-v1/icons-v2/icon.svg","/brands/seiko-uniforms-v1/icons-v2/icon-32.png","/brands/seiko-uniforms-v1/icons-v2/icon-180.png","/brands/seiko-uniforms-v1/icons-v2/icon-192.png","/brands/seiko-uniforms-v1/icons-v2/icon-512.png","/brands/seiko-uniforms-v1/icons-v2/icon-maskable-1024.png","/brands/seiko-uniforms-v1/logo-black.svg","/fonts/seiko-uniforms/DM-Sans.ttf"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith("seiko-uniforms-shell-") && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  const navigation = request.mode === "navigate";
  const asset = ["script","style","font","image"].includes(request.destination);
  if (!navigation && !asset) return;
  const response = fetch(request, navigation ? {cache:"no-store"} : {});
  event.waitUntil(response.then(async result => {
    if (!result.ok || result.redirected || (navigation && (url.pathname !== "/" || url.search))) return;
    if (/no-store|private/i.test(result.headers.get("cache-control") || "")) return;
    const copy = result.clone();
    const cache = await caches.open(CACHE);
    await cache.put(request, copy);
  }).catch(() => undefined));
  event.respondWith(response.catch(async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(request)) || (navigation && await cache.match("/")) || Response.error();
  }));
});

const CACHE_PREFIX = "mainstream-manager-offline-";
// Increment the version when changing the offline page.
const CACHE_NAME = `${CACHE_PREFIX}v1`;
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.add(new Request(OFFLINE_PAGE, {
      cache: "reload",
      credentials: "omit",
      redirect: "error",
    }));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || request.mode !== "navigate") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname === "/api" || url.pathname.startsWith("/api/")) return;

  // The public offline page is the only cached response.
  event.respondWith(fetch(request).catch(async () => {
    const offline = await caches.match(OFFLINE_PAGE, { cacheName: CACHE_NAME });
    return offline ?? Response.error();
  }));
});

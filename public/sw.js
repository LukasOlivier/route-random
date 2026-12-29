const CACHE_NAME = "route-random-shell-v2";
const STATIC_ASSETS = ["/manifest.json", "/icon.png"];
// The home page in every language. Keep in sync with i18n/locales.ts.
const HOME_PATHS = ["/", "/nl", "/fr", "/de", "/es", "/pl"];

// "/" can redirect to a localized URL. Browsers refuse to use a redirected
// response for a navigation, so store a copy without the redirect flag.
async function cacheHomePage(cache, response) {
  if (!response.ok) return;
  await cache.put(
    "/",
    new Response(await response.blob(), {
      status: response.status,
      headers: response.headers,
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then(async (cache) =>
        Promise.all([
          cache.addAll(STATIC_ASSETS),
          cacheHomePage(cache, await fetch("/")),
        ]),
      ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => caches.delete(cacheName)),
        ),
      ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;

  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const networkResponse = await fetch(request);
          if (HOME_PATHS.includes(url.pathname)) {
            const homeResponse = networkResponse.clone();
            event.waitUntil(
              caches
                .open(CACHE_NAME)
                .then((cache) => cacheHomePage(cache, homeResponse)),
            );
          }
          return networkResponse;
        } catch {
          const cachedResponse = await caches.match("/");
          return cachedResponse || Response.error();
        }
      })(),
    );
    return;
  }

  if (
    request.destination === "script" ||
    request.destination === "style" ||
    request.destination === "image" ||
    request.destination === "font"
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;

        return fetch(request)
          .then((networkResponse) => {
            if (networkResponse.ok) {
              const responseClone = networkResponse.clone();
              caches
                .open(CACHE_NAME)
                .then((cache) => cache.put(request, responseClone));
            }

            return networkResponse;
          })
          .catch(() => caches.match("/"));
      }),
    );
  }
});

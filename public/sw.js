/*
 * Keeps ChessTopia working underground.
 * - Pages: network first, falling back to the saved copy when it's gone or too slow.
 * - Built files (their names change with their content) and the engine: saved copy first.
 * - Puzzles: saved copy straight away, refreshed in the background.
 */
const CACHE = "chesstopia-4";
const CORE = ["/", "/manifest.webmanifest", "/icon.svg", "/puzzles/index.json", "/openings.json"];
const ENGINE = ["/engine/stockfish-19-lite-single.js", "/engine/stockfish-19-lite-single.wasm"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll([...CORE, ...ENGINE]);
      // The page names its own scripts and styles, so save whatever it asks for.
      const html = await (await cache.match("/")).text();
      const built = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await cache.addAll(built);
      for (const css of built.filter((f) => f.endsWith(".css"))) {
        const text = await (await cache.match(css)).text();
        const fonts = [...text.matchAll(/url\((\/assets\/[^)]*latin-wght[^)]*)\)/g)].map(
          (m) => m[1],
        );
        await Promise.allSettled(fonts.map((f) => cache.add(f)));
      }
      const { bands } = await (await cache.match("/puzzles/index.json")).json();
      await Promise.allSettled(bands.map((b) => cache.add(`/puzzles/${b.from}.json`)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("chesstopia-") && key !== CACHE) await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

// Vary only matters for servers that send different bytes per visitor. Ours doesn't.
const saved = (request) => caches.match(request, { ignoreVary: true });

async function openPage() {
  const page = await saved("/");
  const fresh = fetchAndSave("/");
  if (!page) return fresh;
  // One bar of signal in a tunnel shouldn't mean staring at a blank screen.
  const patience = new Promise((resolve) => setTimeout(() => resolve(page), 2500));
  return Promise.race([fresh.catch(() => page), patience]);
}

async function fetchAndSave(request) {
  const res = await fetch(request);
  if (res.ok) await (await caches.open(CACHE)).put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Syncing always asks the server itself. An old answer would be worse than none.
  if (url.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    e.respondWith(openPage());
  } else if (url.pathname.startsWith("/puzzles/")) {
    e.respondWith(
      saved(e.request).then((hit) => {
        const fresh = fetchAndSave(e.request);
        if (!hit) return fresh;
        e.waitUntil(fresh.catch(() => {}));
        return hit;
      }),
    );
  } else {
    e.respondWith(saved(e.request).then((hit) => hit ?? fetchAndSave(e.request)));
  }
});

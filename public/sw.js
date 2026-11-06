/*
 * BB Sports app worker.
 *
 * 1. Keeps the app's own code (hashed /assets files), fonts and brand art on the
 *    phone, so opening the app doesn't re-download them. Those files never change
 *    once published (a new Publish gets new file names), so serving them from the
 *    phone can never show an old version of a file.
 * 2. Pages (HTML) always come from the network first. Only if the network is slow
 *    (over NAV_TIMEOUT_MS) or down does it fall back to the last copy of that page,
 *    then to /offline.html.
 * 3. Never touches data: server functions, /api, Supabase, ESPN feeds all pass
 *    straight through.
 * 4. Web push (Firebase) when the page registered us with its Firebase config in
 *    the query string — same handlers the old firebase-messaging-sw.js had.
 *
 * Kill switch: the page can send { type: "off" } (see src/components/app-worker.tsx);
 * the worker then clears its caches and passes everything through.
 *
 * PASS-THROUGH MODE (2026-11-05): the app stopped loading for users after this
 * worker shipped. A phone on a slow connection got the page saved from the
 * previous Publish, whose code no longer matches the live server, and the
 * stale-app reload could land on the same saved copy again. Until that is
 * reworked, the worker caches nothing: every request goes to the network
 * exactly as if there were no worker, old caches are deleted on activate, and
 * web push keeps working. This file is re-checked on every launch
 * (Cache-Control: no-cache), so stuck phones pick this up on their own.
 */
const PASS_THROUGH = true;
const ASSETS = "bb-assets-v1";
const PAGES = "bb-pages-v1";
const STATIC = "bb-static-v1";
const FLAGS = "bb-flags-v1";
const KEEP = [ASSETS, PAGES, STATIC, FLAGS];
const LIMITS = { [ASSETS]: 450, [PAGES]: 30, [STATIC]: 200 };
const NAV_TIMEOUT_MS = 2500;
const OFF_KEY = "/__bb-sw-off";
const PRECACHE = ["/offline.html", "/brand/logo-mark-512.png", "/favicon.png"];

/* ---------- Web push (only when configured) ---------- */
const params = new URL(self.location).searchParams;
if (params.get("apiKey") && params.get("projectId")) {
  try {
    importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-app-compat.js");
    importScripts("https://www.gstatic.com/firebasejs/10.12.0/firebase-messaging-compat.js");
    firebase.initializeApp(Object.fromEntries(params));
    firebase.messaging().onBackgroundMessage((payload) => {
      const title = payload.notification?.title || payload.data?.title || "BB Sports";
      const body = payload.notification?.body || payload.data?.body || "";
      self.registration.showNotification(title, { body, icon: "/brand/logo-mark-512.png", data: payload.data || {} });
    });
  } catch (e) {
    // Offline at start-up or Firebase unreachable: caching still works.
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          client.navigate(path);
          return client.focus();
        }
      }
      return self.clients.openWindow(path);
    }),
  );
});

/* ---------- Lifecycle ---------- */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC)
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith("bb-") && (PASS_THROUGH || !KEEP.includes(n))).map((n) => caches.delete(n)));
    if (self.registration.navigationPreload) {
      try {
        if (PASS_THROUGH) await self.registration.navigationPreload.disable();
        else await self.registration.navigationPreload.enable();
      } catch (e) { /* unsupported */ }
    }
    await self.clients.claim();
  })());
});

/* ---------- Kill switch ---------- */
let offPromise = null;
function isOff() {
  if (!offPromise) offPromise = caches.open(FLAGS).then((c) => c.match(OFF_KEY)).then((r) => Boolean(r)).catch(() => false);
  return offPromise;
}

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "off") {
    offPromise = Promise.resolve(true);
    event.waitUntil((async () => {
      await Promise.all([ASSETS, PAGES, STATIC].map((n) => caches.delete(n)));
      const flags = await caches.open(FLAGS);
      await flags.put(OFF_KEY, new Response("1"));
    })());
  } else if (msg.type === "on") {
    offPromise = Promise.resolve(false);
    event.waitUntil(caches.open(FLAGS).then((c) => c.delete(OFF_KEY)));
  } else if (msg.type === "warm" && Array.isArray(msg.urls) && !PASS_THROUGH) {
    // The page lists the code files it already loaded; keep them for next launch.
    event.waitUntil((async () => {
      if (await isOff()) return;
      const cache = await caches.open(ASSETS);
      for (const raw of msg.urls.slice(0, 200)) {
        let url;
        try { url = new URL(raw, self.location.origin); } catch (e) { continue; }
        if (url.origin !== self.location.origin || !url.pathname.startsWith("/assets/")) continue;
        if (await cache.match(url.href)) continue;
        try {
          const res = await fetch(url.href, { credentials: "same-origin" });
          if (res.ok && res.type === "basic") await cache.put(url.href, res);
        } catch (e) { /* offline */ }
      }
      await trim(ASSETS);
    })());
  }
});

/* ---------- Fetch ---------- */
self.addEventListener("fetch", (event) => {
  // Pass-through: never answer a request; the browser fetches it normally.
  if (PASS_THROUGH) return;
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/assets/")) return event.respondWith(guard(req, () => cacheFirst(req, ASSETS)));
    if (req.mode === "navigate") {
      // Keep the worker alive until the fresh page is saved, even after a saved copy was shown.
      let release = () => {};
      event.waitUntil(new Promise((resolve) => { release = resolve; setTimeout(resolve, 30_000); }));
      return event.respondWith(guard(req, () => networkFirstPage(event, release), event).finally(() => setTimeout(release, 10_000)));
    }
    if (/^\/(brand|media)\//.test(url.pathname) || url.pathname === "/favicon.png" || url.pathname === "/offline.html") {
      return event.respondWith(guard(req, () => staleWhileRevalidate(req, STATIC)));
    }
    return; // server functions, /api, manifest, sw.js: straight to the network
  }
  if (url.hostname === "fonts.gstatic.com") return event.respondWith(guard(req, () => cacheFirst(req, STATIC)));
  if (url.hostname === "fonts.googleapis.com") return event.respondWith(guard(req, () => staleWhileRevalidate(req, STATIC)));
});

/** With the kill switch on (or on any worker error) behave exactly like no worker. */
async function guard(req, run, navEvent) {
  const plain = async () => {
    // Navigations already started via navigation preload: use that instead of asking twice.
    const pre = navEvent && navEvent.preloadResponse ? await navEvent.preloadResponse.catch(() => null) : null;
    return pre || fetch(req);
  };
  try {
    if (await isOff()) return plain();
    return await run();
  } catch (e) {
    return plain();
  }
}

function storable(res) {
  return res && res.ok && (res.type === "basic" || res.type === "cors");
}

async function cacheFirst(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (storable(res)) {
    await cache.put(req, res.clone());
    void trim(name);
  }
  return res;
}

async function staleWhileRevalidate(req, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(async (res) => {
    if (storable(res)) {
      await cache.put(req, res.clone());
      void trim(name);
    }
    return res;
  }).catch(() => null);
  if (hit) return hit;
  return (await fresh) || fetch(req);
}

async function networkFirstPage(event, release) {
  const req = event.request;
  const cache = await caches.open(PAGES);
  const key = pageKey(req.url);
  const network = (async () => {
    const preloaded = event.preloadResponse ? await event.preloadResponse.catch(() => null) : null;
    const res = preloaded || await fetch(req);
    const type = res.headers.get("content-type") || "";
    if (res.ok && res.type === "basic" && type.includes("text/html")) {
      cache.put(key, res.clone()).then(() => trim(PAGES)).catch(() => null).finally(release);
    } else {
      release();
    }
    return res;
  })();
  network.catch(() => release());

  const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NAV_TIMEOUT_MS));
  const first = await Promise.race([network.catch(() => null), timeout]);
  if (first) return first;

  // Slow or failed network: last copy of this page, if we have one.
  const saved = await cache.match(key);
  if (saved) return saved;
  try {
    return await network; // nothing saved: keep waiting for the network
  } catch (e) {
    const offline = await caches.match("/offline.html");
    return offline || new Response("Offline", { status: 503, headers: { "content-type": "text/plain" } });
  }
}

/** One saved copy per path; query strings (tracking, tabs) don't multiply copies. */
function pageKey(href) {
  const url = new URL(href);
  return url.origin + url.pathname;
}

async function trim(name) {
  const limit = LIMITS[name];
  if (!limit) return;
  const cache = await caches.open(name);
  const keys = await cache.keys();
  if (keys.length <= limit) return;
  // Oldest first (insertion order); drop a batch so this doesn't run every request.
  const drop = keys.slice(0, keys.length - Math.floor(limit * 0.8));
  await Promise.all(drop.map((k) => cache.delete(k)));
}

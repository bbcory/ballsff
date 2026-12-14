/*
 * BB Sports app worker.
 *
 * What it may do (and only when the "Speed: keep app code on the phone" switch is on for this
 * person; the page tells it with { type: "on" }):
 * 1. Keep the app's own code (hashed /assets files), font files and brand art on the phone, so
 *    opening the app doesn't download them again. A file under /assets never changes once
 *    published (a new Publish gets new file names), so a kept copy can never be an old version.
 * 2. Show /offline.html when a page can't be reached at all.
 *
 * What it must never do (rules from the 2026-11-05 outage; tests/app-worker-sw.test.ts checks them):
 * - NEVER save a page (HTML) and NEVER answer a page request from a saved copy. On Nov 5 a phone
 *   on a slow connection was handed the page from the previous Publish; that page asked for code
 *   that no longer matched the server, and the automatic reload landed on the same saved page.
 *   Pages now always come straight from the network. There is no pages cache at all.
 * - NEVER keep a reply for a code file unless it really is one: status 200, same site, and not an
 *   HTML page (a missing file can come back as the app's HTML page with status 200).
 * - NEVER touch data: server functions, /api, Supabase and the score feeds pass straight through.
 * - Do nothing at all until the page says "on". A phone that never hears "on" (switch off, or an
 *   older page) gets a worker that behaves exactly as if there were none.
 *
 * Ways to turn it off:
 * - The admin switch (Site Admin, search "speed"): the page sends { type: "off" }, the worker
 *   deletes what it kept and passes everything through.
 * - KILL below: set it to true and Publish, and every phone goes back to pass-through on its next
 *   launch (this file is re-checked every launch: Cache-Control: no-cache). Push keeps working.
 * - { type: "purge" }: the page sends this when a screen fails to load its code; the kept code is
 *   dropped so the reload fetches everything fresh.
 *
 * Web push (Firebase) rides on this same worker when the page registered it with its Firebase
 * config in the query string; that part is unchanged and works with caching on or off.
 */
const KILL = false;
const ASSETS = "bb-assets-v2";
const STATIC = "bb-static-v2";
const FLAGS = "bb-flags-v2";
const KEEP = [ASSETS, STATIC, FLAGS];
/* Enough room for the current build plus the one or two before it, so an app that was left open
   across a Publish can still find the files its old page asks for. */
const LIMITS = { [ASSETS]: 1400, [STATIC]: 200 };
const ON_KEY = "/__bb-sw-on";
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
  // Nothing is fetched or kept at install: a worker that was never told "on" holds nothing.
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    // Drops every older cache, including the saved pages from before Nov 5.
    await Promise.all(names.filter((n) => n.startsWith("bb-") && (KILL || !KEEP.includes(n))).map((n) => caches.delete(n)));
    if (self.registration.navigationPreload) {
      try { await self.registration.navigationPreload.disable(); } catch (e) { /* unsupported */ }
    }
    await self.clients.claim();
  })());
});

/* ---------- On / off ---------- */
let onPromise = null;
/** True only once we KNOW the switch is on. Until then every request is left completely alone. */
let onNow = false;
/** Off unless the page said "on" (remembered across worker restarts in the flags cache). */
function isOn() {
  if (KILL) return Promise.resolve(false);
  if (!onPromise) {
    const mine = caches.open(FLAGS).then((c) => c.match(ON_KEY)).then((r) => Boolean(r)).catch(() => false);
    onPromise = mine;
    // Only this read may set the answer; an "on"/"off" message that arrives meanwhile wins.
    mine.then((v) => { if (onPromise === mine) onNow = v; });
  }
  return onPromise;
}
// Read the remembered setting as soon as the worker wakes up.
isOn().catch(() => null);

self.addEventListener("message", (event) => {
  const msg = event.data || {};
  if (msg.type === "off") {
    onPromise = Promise.resolve(false);
    onNow = false;
    event.waitUntil(Promise.all([ASSETS, STATIC, FLAGS].map((n) => caches.delete(n))));
  } else if (msg.type === "purge") {
    event.waitUntil(caches.delete(ASSETS));
  } else if (msg.type === "on" && !KILL) {
    onPromise = Promise.resolve(true);
    onNow = true;
    event.waitUntil((async () => {
      const flags = await caches.open(FLAGS);
      await flags.put(ON_KEY, new Response("1"));
      const cache = await caches.open(STATIC);
      await Promise.all(PRECACHE.map(async (url) => {
        if (await cache.match(url)) return;
        // offline.html is the one HTML file kept on purpose: a fixed "you're offline" page, not an app page.
        try { const res = await fetch(url); if (url === "/offline.html" ? res.status === 200 && res.type === "basic" : keepable(res, url)) await cache.put(url, res); } catch (e) { /* offline */ }
      }));
    })());
  } else if (msg.type === "warm" && Array.isArray(msg.urls)) {
    // The page lists the code files it already loaded; keep them for next launch.
    event.waitUntil((async () => {
      if (!(await isOn())) return;
      const cache = await caches.open(ASSETS);
      for (const raw of msg.urls.slice(0, 300)) {
        let url;
        try { url = new URL(raw, self.location.origin); } catch (e) { continue; }
        if (url.origin !== self.location.origin || !url.pathname.startsWith("/assets/")) continue;
        if (await cache.match(url.href)) continue;
        try {
          const res = await fetch(url.href, { credentials: "same-origin" });
          if (keepable(res, url.pathname)) await cache.put(url.href, res);
        } catch (e) { /* offline */ }
      }
      await trim(ASSETS);
    })());
  }
});

/* ---------- Fetch ---------- */
self.addEventListener("fetch", (event) => {
  // Not switched on (or not known yet): don't answer anything. The browser does what it always did.
  if (KILL || !onNow) return;
  const req = event.request;
  if (req.method !== "GET") return;
  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; // other sites: never ours to answer

  if (req.mode === "navigate") {
    // A page. Always the network, never a saved copy. The only thing added is the offline page
    // when the network can't be reached at all.
    return event.respondWith((async () => {
      try {
        return await fetch(req);
      } catch (e) {
        if (await isOn().catch(() => false)) {
          const offline = await caches.match("/offline.html").catch(() => null);
          if (offline) return offline;
        }
        throw e;
      }
    })());
  }
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/fonts/")) {
    return event.respondWith(guard(req, () => cacheFirst(req, ASSETS, url.pathname)));
  }
  if (/^\/(brand|media)\//.test(url.pathname) || url.pathname === "/favicon.png") {
    return event.respondWith(guard(req, () => staleWhileRevalidate(req, STATIC, url.pathname)));
  }
  // Everything else (server functions, /api, manifest, sw.js, offline.html): straight to the network.
});

/** Switched off, or any worker error: behave exactly like no worker. */
async function guard(req, run) {
  try {
    if (!(await isOn())) return fetch(req);
    return await run();
  } catch (e) {
    return fetch(req);
  }
}

/**
 * Only a real file may be kept: status 200 from our own site, and never an HTML page under a
 * code-file address (a missing file can come back as the app's HTML with status 200; keeping that
 * would break the screen for good).
 */
function keepable(res, pathname) {
  if (!res || res.status !== 200 || res.type !== "basic") return false;
  const type = (res.headers.get("content-type") || "").toLowerCase();
  if (type.includes("text/html")) return false;
  if (/\.(js|mjs)$/.test(pathname)) return type.includes("javascript");
  if (/\.css$/.test(pathname)) return type.includes("css");
  return true;
}

async function cacheFirst(req, name, pathname) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  // Not kept (new file, or it was trimmed): the network answers, whatever it says. A 404 here
  // means the page is from an older Publish; the page sees the failed load and reloads itself.
  const res = await fetch(req);
  if (keepable(res, pathname)) {
    const copy = res.clone();
    cache.put(req, copy).then(() => trim(name)).catch(() => null);
  }
  return res;
}

async function staleWhileRevalidate(req, name, pathname) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const fresh = fetch(req).then((res) => {
    if (keepable(res, pathname)) {
      const copy = res.clone();
      cache.put(req, copy).then(() => trim(name)).catch(() => null);
    }
    return res;
  });
  if (hit) { fresh.catch(() => null); return hit; }
  return fresh;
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

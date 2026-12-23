/* ==========================================================================
 * RDS Library — Service Worker (sw.js)
 * Strategy:
 *   - HTML Navigation, App Shell, and JS/CSS bundles: Network-First with cache fallback
 *   - CDN fonts & PDF.js: Cache-First
 *   - Apps Script GET metadata calls (folders, items, notices, settings): Network-First with cache fallback
 *   - Apps Script POST mutations & getFile binary payloads: Network-Only (offline files live in IndexedDB)
 * ========================================================================== */

const SHELL_CACHE = 'my-library-shell-v23';
const API_CACHE = 'my-library-api-v1';

// Core lightweight application shell files cached during installation
const SHELL_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './apple-touch-icon.png',
  './assets/aistudio/icon_072b3472.jpg'
];

function isValidShellResponse(urlStr, response) {
  if (!response) return false;
  if (response.type === 'opaque') return true;
  if (response.redirected || response.type === 'opaqueredirect') return false;
  if (!response.ok) return false;
  const cleanUrl = urlStr.split('?')[0].toLowerCase();
  const ct = (response.headers.get('content-type') || '').toLowerCase();
  if (cleanUrl.endsWith('.css')) {
    return ct.includes('text/css');
  }
  if (cleanUrl.endsWith('.js') || cleanUrl.endsWith('.mjs')) {
    return ct.includes('javascript') || ct.includes('ecmascript');
  }
  if (cleanUrl.endsWith('.json')) {
    return ct.includes('json');
  }
  return true;
}

// Install: pre-cache app shell assets without failing the whole install if an external CDN is temporarily unreachable
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      for (const asset of SHELL_ASSETS) {
        try {
          const response = await fetch(asset, { cache: 'reload' });
          if (isValidShellResponse(asset, response)) {
            await cache.put(asset, response);
          }
        } catch (err) {
          // Skip external assets if offline during initial install
        }
      }
    }).then(() => self.skipWaiting())
  );
});

// Activate: remove old cache versions and take control immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== API_CACHE)
          .map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Helper: identify Google Apps Script API endpoints
function isApiRequest(url) {
  return (
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('script.googleusercontent.com')
  );
}

// Helper: identify font & CDN resources that benefit from cache-first
function isStaticCdn(url) {
  return (
    url.hostname.includes('fonts.googleapis.com') ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('cdnjs.cloudflare.com')
  );
}

// Fetch handler
self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Never intercept non-GET requests (e.g., admin POST mutations)
  if (request.method !== 'GET') {
    return;
  }

  const url = new URL(request.url);

  // Skip chrome-extension or non-http(s) protocols
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return;
  }

  // Never intercept Vite internal dev endpoints, source modules, Express /api routes, or APK downloads
  if (
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/node_modules') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.endsWith('.apk') ||
    url.searchParams.has('t') ||
    url.searchParams.has('v')
  ) {
    return;
  }

  // 1. API GET calls -> Network-First with API cache fallback
  if (isApiRequest(url)) {
    const action = url.searchParams.get('action') || '';

    // Do not duplicate large base64 file payloads or private/dynamic exam endpoints in Cache Storage
    if (
      action === 'ping' ||
      action === 'getFile' ||
      action === 'me' ||
      action === 'listUsers' ||
      action === 'getExamAnswerKey' ||
      action === 'listExamSubmissions' ||
      action === 'getExamSubmission'
    ) {
      event.respondWith(
        fetch(request).catch(() => {
          return new Response(
            JSON.stringify({ ok: false, error: 'Offline: data not available from network' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        })
      );
      return;
    }

    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const clone = networkRes.clone();
            caches.open(API_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) {
            return cached;
          }
          return new Response(
            JSON.stringify({ ok: false, error: 'Offline: no cached data available' }),
            { status: 503, headers: { 'Content-Type': 'application/json' } }
          );
        })
    );
    return;
  }

  // 2. Same-origin App Shell -> Network-First with cache fallback so updates arrive immediately
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(request)
        .then((networkRes) => {
          if (isValidShellResponse(request.url, networkRes)) {
            const clone = networkRes.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put(request, clone));
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(request, { ignoreSearch: true });
          if (cached && isValidShellResponse(request.url, cached)) {
            return cached;
          }
          if (request.mode === 'navigate') {
            const fallback = await caches.match('./index.html');
            if (fallback) return fallback;
          }
          return new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
        })
    );
    return;
  }

  // 3. External CDNs (PDF.js / Google Fonts) -> Cache-First
  if (isStaticCdn(url)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached && isValidShellResponse(request.url, cached)) {
          return cached;
        }
        return fetch(request)
          .then((networkRes) => {
            if (isValidShellResponse(request.url, networkRes)) {
              const clone = networkRes.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(request, clone));
            }
            return networkRes;
          })
          .catch(() => new Response('Offline', { status: 503, statusText: 'Service Unavailable' }));
      })
    );
  }
});

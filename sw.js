/* Haris / Mon_77 Guard offline application shell. */
'use strict';

const CACHE_PREFIX = 'mon-77-guard-';
const CACHE_NAME = `${CACHE_PREFIX}pwa-v3`;
const SHELL_FILES = [
  'index.html',
  'manifest.json',
  'icon-192.png',
  'icon-512.png'
];

const appUrl = (path) => new URL(path, self.registration.scope).href;
const shellUrls = SHELL_FILES.map(appUrl);
const offlineResponse = () => new Response(
  '<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>حارس غير متصل</title><body style="font-family:system-ui;background:#101719;color:#edf4ef;padding:2rem"><h1>حارس</h1><p>تعذر العثور على نسخة التطبيق المخزنة. اتصل بالإنترنت وافتح التطبيق مرة لإعداد الاستخدام دون اتصال.</p></body></html>',
  { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
);

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // addAll is atomic: activation happens only after the complete local app shell is cached.
    await cache.addAll(shellUrls);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const response = await fetch(request);
        if (response && response.ok) {
          await cache.put(appUrl('index.html'), response.clone());
        }
        return response;
      } catch (_) {
        return (await cache.match(appUrl('index.html'))) || offlineResponse();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response && response.ok && response.type === 'basic') {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (_) {
      return offlineResponse();
    }
  })());
});

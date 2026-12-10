/* VFL iCARE Estados Unidos: guarda la página y la herramienta de PDF para que abra sin señal.
   La página se pide primero a internet (para recibir cambios) y si no hay señal
   o tarda más de 1.2 s, se usa la copia guardada; la descarga sigue y la versión
   nueva se ve la siguiente vez. Cambia V solo si hay que tirar lo guardado
   (cambiarla hace que todos vuelvan a bajar todo). */
const V = 'vflus-v1';
const HOME = new URL('./', self.location).href;
const PDFLIB = 'https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js';
const CDN = /(^|\.)(cdnjs\.cloudflare\.com|cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => Promise.all([
    c.add(HOME).catch(() => {}),
    c.add(new Request(PDFLIB, {mode: 'cors'})).catch(() => {})
  ])));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    /* solo borra las copias viejas de Estados Unidos: México y Brasil viven en el mismo dominio (alexiscisnerc.github.io) */
    .then(ks => Promise.all(ks.filter(k => k.startsWith('vflus-') && k !== V).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  /* version.txt siempre de internet: con él la página sabe si hay versión nueva */
  if (u.pathname.endsWith('/version.txt')) return;
  if (r.mode === 'navigate' && u.origin === location.origin) {
    e.respondWith(new Promise(resolve => {
      let done = false;
      const fromCache = async () => (await caches.match(HOME)) || (await caches.match(r, {ignoreSearch: true}));
      const t = setTimeout(async () => { const c = await fromCache(); if (c && !done) { done = true; resolve(c); } }, 1200);
      fetch(r).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(V).then(c => c.put(HOME, copy)); }
        if (!done) { done = true; clearTimeout(t); resolve(res); }
      }).catch(async () => {
        if (!done) { done = true; clearTimeout(t); resolve((await fromCache()) || Response.error()); }
      });
    }));
    return;
  }
  if (u.origin === location.origin || CDN.test(u.hostname)) {
    e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(V).then(c => c.put(r, copy)); }
      return res;
    })));
  }
});

// Older Inventrix workers used this cache for authenticated GETs.
// Do not touch precached assets, IndexedDB or unsynced movements.
self.addEventListener('activate', event => {
  event.waitUntil(caches.delete('apis'));
});

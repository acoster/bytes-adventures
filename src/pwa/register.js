/**
 * Registers the offline service worker (src/pwa/sw.js, written to docs/sw.js at build time).
 *
 * Paths are relative to the page, so the same build works under /bytes-adventures/ and
 * under each PR preview folder; each gets its own worker and its own caches.
 * Skipped in the dev server, where a worker would cache files that change on every save.
 */
export function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  if (!window.isSecureContext) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch((err) => {
      console.warn('[pwa] service worker registration failed:', err);
    });
  });
}

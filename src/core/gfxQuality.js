/**
 * Graphics quality tier.
 *
 * `low` turns off shadows, MSAA and anisotropic filtering and caps the render scale at 1.
 * It is picked automatically on Xbox (Edge on Xbox has a tight GPU memory budget and
 * renders WebGL through D3D on modest hardware), and can be forced either way with
 * `?gfx=low` or `?gfx=high`.
 */
function detectQuality() {
  if (typeof window === 'undefined') return 'high';
  const param = new URLSearchParams(window.location.search).get('gfx');
  if (param === 'low' || param === 'high') return param;
  const ua = window.navigator?.userAgent || '';
  return /Xbox/i.test(ua) ? 'low' : 'high';
}

export const GFX_QUALITY = detectQuality();
export const LOW_GFX = GFX_QUALITY === 'low';

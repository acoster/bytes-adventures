/**
 * Graphics quality tier & GPU driver workarounds.
 *
 * `low` turns off shadows, MSAA and anisotropic filtering and caps the render scale at 1.
 * It is picked automatically on Xbox (Edge on Xbox has a tight GPU memory budget and
 * renders WebGL through D3D on modest hardware), and can be forced either way with
 * `?gfx=low` or `?gfx=high`.
 *
 * Separately, Imagination PowerVR D-Series GPUs (Pixel 10 / Tensor G5) hit a known
 * Android/Chrome driver hang & crash when WebGL shadow maps are enabled (Chromium/Google
 * issue 541322087). `shouldDisableShadows(gl)` turns off shadow maps on those GPUs while
 * keeping full resolution, MSAA, and textures intact (unless forced via `?gfx=high`).
 */
const POWERVR_D_SERIES_RE = /PowerVR[\s_-]*(D-Series|DXT)|DXT-48-1536/i;

function getExplicitQualityParam() {
  if (typeof window === 'undefined' || !window.location) return null;
  const param = new URLSearchParams(window.location.search).get('gfx');
  return param === 'low' || param === 'high' ? param : null;
}

function detectQuality() {
  if (typeof window === 'undefined') return 'high';
  const param = getExplicitQualityParam();
  if (param) return param;
  const ua = window.navigator?.userAgent || '';
  return /Xbox/i.test(ua) ? 'low' : 'high';
}

export const GFX_QUALITY = detectQuality();
export const LOW_GFX = GFX_QUALITY === 'low';

export function getWebGLRendererName(gl) {
  if (!gl || typeof gl.getParameter !== 'function') return '';
  try {
    const ext = gl.getExtension?.('WEBGL_debug_renderer_info');
    if (ext && ext.UNMASKED_RENDERER_WEBGL !== undefined) {
      const unmasked = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof unmasked === 'string' && unmasked) return unmasked;
    }
    const renderer = gl.getParameter(gl.RENDERER);
    return typeof renderer === 'string' ? renderer : '';
  } catch {
    return '';
  }
}

export function isPowerVrDSeriesRenderer(rendererName, userAgent = '') {
  return POWERVR_D_SERIES_RE.test(String(rendererName || '')) || /\bPixel 10\b/i.test(String(userAgent || ''));
}

export function shouldDisableShadows(gl) {
  const explicit = getExplicitQualityParam();
  if (explicit === 'low') return true;
  if (explicit === 'high') return false;
  if (LOW_GFX) return true;
  const ua = typeof window !== 'undefined' ? window.navigator?.userAgent || '' : '';
  return isPowerVrDSeriesRenderer(getWebGLRendererName(gl), ua);
}

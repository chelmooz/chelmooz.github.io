/**
 * js/core/device.js — Détection de device pure (import-safe).
 * Retourne "desktop" | "tablet" | "mobile".
 */
export function detectDevice({ ua = "", width = 0, touchPoints = 0, coarse = false } = {}) {
  const u = String(ua).toLowerCase();
  const w = Number(width);
  const tp = Number(touchPoints);
  const c = Boolean(coarse);

  // iPadOS 13+ se déclare comme Mac — détecter via touchPoints + coarse
  const isIPad = /ipad/.test(u) || (navigator?.platform === "MacIntel" && tp > 1);
  const isIPhone = /iphone/.test(u);
  const isAndroidMobile = /android/.test(u) && /mobile/.test(u);
  const isAndroidTablet = /android/.test(u) && !/mobile/.test(u);

  // Mobile : téléphone (iPhone, Android mobile) ou largeur <= 720
  if (isIPhone || isAndroidMobile || w <= 720) return "mobile";

  // Tablette : iPad, Android tablette, ou largeur 721-1080 avec touch
  if (isIPad || isAndroidTablet || (w > 720 && w <= 1080 && (tp > 0 || c))) return "tablet";

  // Desktop : tout le reste (>1080 ou pas de touch)
  return "desktop";
}
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(/\/+$/, '');

export const FALLBACK_GAME_COVER =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 480" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="360" y2="480" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#171c2e"/>
          <stop offset="100%" stop-color="#090b12"/>
        </linearGradient>
        <radialGradient id="glow" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stop-color="#f43f5e" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="360" height="480" fill="url(#bg)"/>
      <rect width="360" height="480" fill="url(#glow)"/>
      <rect x="136" y="192" width="88" height="88" rx="22" fill="#ffffff" fill-opacity="0.04" stroke="#ffffff" stroke-opacity="0.1"/>
      <path d="M164 236h32m-16-16v32" stroke="#f43f5e" stroke-width="4" stroke-linecap="round"/>
      <text x="180" y="314" text-anchor="middle" fill="#64748b" font-family="sans-serif" font-size="13" font-weight="700" letter-spacing="2">DGKEYS COVER</text>
    </svg>`
  );

export function resolveImageUrl(url) {
  if (!url) return FALLBACK_GAME_COVER;
  if (url.startsWith('/')) return `${API_URL}${url}`;
  return url;
}

export function handleImageError(e) {
  if (e.currentTarget.dataset.fallbackApplied) return;
  e.currentTarget.dataset.fallbackApplied = 'true';
  e.currentTarget.src = FALLBACK_GAME_COVER;
}

export function formatCurrency(amount, fractionDigits = 2) {
  const num = Number(amount) || 0;
  return `฿${num.toLocaleString('en-US', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;
}

export function getNetPrice(price, discountPercent = 0) {
  const p = Number(price) || 0;
  const d = Number(discountPercent) || 0;
  return p - (p * d) / 100;
}

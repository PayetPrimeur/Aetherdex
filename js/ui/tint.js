// Couleurs calculées, partagées par les dessins.
export function hsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (!d) return [0, 0, l * 100];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
export const col = ([h, s, l], dl = 0, dh = 0, ds = 0) =>
  `hsl(${Math.round((h + dh + 360) % 360)} ${Math.round(Math.min(95, Math.max(0, s + ds)))}% ${Math.round(Math.min(96, Math.max(8, l + dl)))}%)`;

// Caméra du monde : relevée, derrière le héros, en vraie perspective. Aucune image ici, seulement des calculs.
// Le sol est un plan ; tout ce qui a une hauteur se dresse dessus, face à la caméra, et grandit en approchant.
export const PITCH = 0.62;                      // inclinaison vers le sol, en radians (environ 35°)
export const FAR = 2100;                        // au-delà, tout s'est fondu dans la brume
const SIN = Math.sin(PITCH), COS = Math.cos(PITCH), TAN = Math.tan(PITCH), NEAR = 0.26;

/** x, y : point du sol visé. yaw : cap de la caméra. horizon : hauteur du ciel à l'écran. F : focale. D : recul. */
export const cam = { x: 0, y: 0, yaw: 0, cos: 1, sin: 0, w: 0, h: 0, cy: 0, horizon: 0, F: 1, D: 1, zoom: 1 };

export function lens(w, h) {
  const tall = h > w;
  cam.w = w; cam.h = h; cam.cy = h * (tall ? 0.66 : 0.72); cam.horizon = h * (tall ? 0.19 : 0.13);
  cam.zoom = Math.min(1.45, Math.max(0.8, Math.min(w, h) / (tall ? 372 : 500)));
  cam.F = (cam.cy - cam.horizon) / TAN; cam.D = Math.max(330, cam.F / cam.zoom); cam.F = cam.D * cam.zoom;
  cam.horizon = cam.cy - cam.F * TAN;           // sort de l'écran sur un téléphone couché : la vue plonge davantage
}
export const turn = (yaw) => { cam.yaw = yaw; cam.cos = Math.cos(yaw); cam.sin = Math.sin(yaw); };

/** Point du monde → repère de la caméra : u vers la droite, v vers le fond. */
export const local = (x, y) => { const dx = x - cam.x, dy = y - cam.y; return [dx * cam.cos + dy * cam.sin, dx * cam.sin - dy * cam.cos]; };
export const depth = (x, y) => (x - cam.x) * cam.sin - (y - cam.y) * cam.cos;
/** Point du monde à la hauteur h → écran : { x, y, s, v }, ou null s'il est derrière la caméra. */
export function project(x, y, h = 0) {
  const [u, v] = local(x, y), z = cam.D + v * COS;
  if (z < cam.D * NEAR) return null;
  const s = cam.F / z;
  return { x: cam.w / 2 + u * s, y: cam.cy - v * SIN * s - h * s, s, v };
}
/** Hauteur à l'écran d'une ligne du sol située à v devant le héros. */
export const rowY = (v) => cam.cy - v * SIN * cam.F / (cam.D + v * COS);
/** Écran → point du sol. Le ciel renvoie un point lointain. */
export function ground(px, py) {
  const k = cam.cy - py, d = SIN * cam.F - k * COS, v = d < 1 ? FAR : Math.min(FAR, k * cam.D / d), s = cam.F / (cam.D + v * COS), u = (px - cam.w / 2) / s;
  return { x: cam.x + u * cam.cos + v * cam.sin, y: cam.y + u * cam.sin - v * cam.cos, v };
}
/** Direction demandée au rond ou au clavier → direction dans le monde. */
export const heading = (dx, dy) => [dx * cam.cos - dy * cam.sin, dx * cam.sin + dy * cam.cos];

/** Prépare g pour dessiner un objet debout posé en (x, y), avec ses coordonnées habituelles. */
export function stand(g, dpr, x, y, p) { const s = p.s * dpr; g.setTransform(s, 0, 0, s, p.x * dpr - x * s, p.y * dpr - y * s); }
/** Prépare g pour dessiner à plat sur le sol autour de (x, y), en coordonnées du monde. */
export function lay(g, dpr, x, y, p) {
  const z = cam.F / p.s, u = (p.x - cam.w / 2) / p.s, xv = -u * p.s * COS / z, yv = -SIN * p.s * cam.D / z;
  const a = (p.s * cam.cos + xv * cam.sin) * dpr, c = (p.s * cam.sin - xv * cam.cos) * dpr, b = yv * cam.sin * dpr, d = -yv * cam.cos * dpr;
  g.setTransform(a, b, c, d, p.x * dpr - a * x - c * y, p.y * dpr - b * x - d * y);
}
/** Une bande horizontale du sol, pour étaler un motif : exact sur la ligne v. */
export function band(g, dpr, v) {
  const z = cam.D + v * COS, s = cam.F / z, yv = -SIN * s * cam.D / z, y0 = cam.cy - v * SIN * s;
  const a = s * cam.cos, c = s * cam.sin, b = yv * cam.sin, d = -yv * cam.cos, X = cam.x + v * cam.sin, Y = cam.y - v * cam.cos;
  g.setTransform(a * dpr, b * dpr, c * dpr, d * dpr, (cam.w / 2 - a * X - c * Y) * dpr, (y0 - b * X - d * Y) * dpr);
}
export const rowV = (py) => { const k = cam.cy - py; return k * cam.D / (SIN * cam.F - k * COS); };

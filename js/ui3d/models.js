// Modèles d'artiste (Quaternius et KayKit, CC0) et matières peintes du décor.
import * as T from '../vendor/three.module.min.js';
import { clamp, lerp, rnd } from './light.js';
import { box } from './load.js';
import { TONS } from './painter.js';

export const uTime = { value: 0 }, uHero = { value: new T.Vector3(0, -99, 0) }, uPace = { value: 0 };
/** Les plantes basses s'écartent devant le héros et frémissent tant qu'il bouge. */
const PUSH = 'uniform vec3 hero; uniform float pace; vec3 pushed(vec3 w) { vec2 a = w.xz - hero.xz; float d = length(a), h = smoothstep(2.4, .9, w.y - hero.y)*smoothstep(-.05, .3, w.y - hero.y), k = smoothstep(1.25, .15, d)*h; w.xz += normalize(a + .001)*k*.42; w.y -= k*.2; w.xz += vec2(sin(t*19. + w.y*7.), cos(t*17. + w.x*6.))*k*.045*pace; return w; }\n';
/* Ce qui passe devant le héros s'efface */
export const uView = { value: new T.Vector3(0, 0, 15) };
/** L'effacement passe par les quatre échantillons de chaque point (alphaToCoverage) : un fondu lisse, sans pointillés ni tri. */
const SEE = `
  { vec3 q = -vViewPosition; float dep = vViewPosition.z, front = smoothstep(uView.z - 0.6, uView.z - 2.2, dep);
    vec2 a = vViewPosition.xy / dep + uView.xy / uView.z; a.y = -a.y; a.x = -a.x; float ring = smoothstep(uOpen * 0.62, uOpen, length(a * vec2(1., .8)));
    float keep = min(mix(1., ring, front), smoothstep(uView.z * 0.16, uView.z * 0.28, dep));
    seeA = keep > .995 ? 1. : keep; if (seeA < .02) discard; }`;
/** Lumière reçue par tous les feuillages : ils regardent le ciel, elle est donc la même partout. Calculée une fois par image au lieu d'une fois par point et par lampe. */
export const uDay = { value: 1 };
export const uLeaf = { value: new T.Vector3(1.15, 1.09, 0.94) };
export const uOpen = { value: 0.3 };
/** Lieu du combat (x, z, rayon) : les plantes qui s'y trouvent ne sont pas dessinées. */
export const uArena = { value: new T.Vector3(0, 0, 0) };
/** À poser à la fin d'un nuanceur de sommets : fait disparaître une plante entière plantée dans l'arène. */
export const PLOW = `
  #ifdef USE_INSTANCING
    { vec2 o = (modelMatrix*instanceMatrix*vec4(0., 0., 0., 1.)).xz - uArena.xy; o.y *= o.y > 0. ? .42 : 1.15; if (uArena.z > 0. && length(o) < uArena.z) gl_Position = vec4(2., 2., 2., 0.); }
  #endif
}`;
const plow = (s) => { s.uniforms.uArena = uArena; s.vertexShader = 'uniform vec3 uArena;\n' + s.vertexShader.replace(/}\s*$/, PLOW); };
export function clearable(m) { const old = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { old?.call(m, s, r); plow(s); s.uniforms.uView = uView; s.uniforms.uOpen = uOpen; s.fragmentShader = 'uniform vec3 uView; uniform float uOpen; float seeA = 1.;\n' + s.fragmentShader.replace('void main() {', 'void main() {' + SEE).replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a *= seeA;'); }; m.alphaToCoverage = true; return m; }


const { nature, gens, village } = box;
export const tex = { ...box.tex };
tex.blanc = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); tex.blanc.needsUpdate = true;
export { gens };
export function shapeOf({ buf, at }, p) { const g = new T.BufferGeometry(), q = new Uint16Array(buf, at + p.p, p.v * 3), pos = new Float32Array(p.v * 3); for (let i = 0; i < pos.length; i++) pos[i] = q[i] / 65535 * p.s + p.lo[i % 3]; g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(buf, at + p.o, p.v * 3), 3, true)); g.setIndex(new T.BufferAttribute(new Uint16Array(buf, at + p.x, p.c), 1)); return g; }
export const FLORA = {}; for (const pack of [nature, village]) for (const p of pack.head) { const g = shapeOf(pack, p); g.setAttribute('uv', new T.BufferAttribute(Float32Array.from(new Uint16Array(pack.buf, pack.at + p.u, p.v * 2), (h) => T.DataUtils.fromHalfFloat(h)), 2)); const c = new Uint8Array(p.v * 4).fill(255); if (p.k !== undefined) { const k = new Uint8Array(nature.buf, nature.at + p.k, p.v); for (let i = 0; i < p.v; i++) c.fill(k[i], i * 4, i * 4 + 3); } g.setAttribute('color', new T.BufferAttribute(c, 4, true)); g.computeBoundingSphere(); (FLORA[p.n] ||= []).push({ g, m: p.m }); }
/** Bruit lu dans une petite image au lieu d'être calculé : la même douceur, quatre fois moins de travail par point. */
export const uNz = { value: (() => { const N = 256, a = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const v = Math.sin(i * 127.1 + (i >> 8) * 311.7) * 43758.5453; a.fill((v - Math.floor(v)) * 255, i * 4, i * 4 + 4); } const t = new T.DataTexture(a, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; })() };
/** Ombres du monde vu du ciel, peintes à l'avance par tools/carte.py (art3d/ombres.webp) : rien à calculer pendant le jeu. */
export const uShade = { value: tex.ombres }, uWorld = { value: new T.Vector2(1, 1) };
export const SHADE = 'uniform sampler2D uShade; uniform vec2 uWorld; uniform vec3 uClear; float ombre(vec3 p) { float o = mix(1., texture2D(uShade, p.xz/uWorld).r, smoothstep(2., .5, p.y)); return uClear.z > 0. ? mix(1., o, smoothstep(uClear.z*1.2, uClear.z*2.1, length(p.xz - uClear.xy))) : o; }\n';
export const NOISE = 'uniform sampler2D uNz; float gh(vec2 p){return texture2D(uNz, (floor(p) + .5)/256.).r;} float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return texture2D(uNz, (i + f + .5)/256.).r;}\n';
/** Matière des arbres dessinés (bois.js) : neuf couleurs, trois tons par sorte (feuille, bois, fleur). Les couleurs se calculent aux sommets ; par point, une lecture d'image et deux bords de ton. */
export function inked(map, pal) {
  const m = new T.MeshBasicMaterial({ map: tex[map], alphaTest: 0.3, side: T.DoubleSide, toneMapped: false }), u = { value: pal.map((c) => new T.Color(c)) };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { t: uTime, hero: uHero, pace: uPace, uNz, uLeaf, uDay, pal: u });
    s.vertexShader = `uniform float t, uDay; uniform vec3 pal[9], uLeaf; attribute float li, so, sw; varying vec3 c0, c1, c2, vViewPosition; varying float vL;\n${NOISE}${TONS}${PUSH} vec3 ton(vec3 c, vec3 k) { c *= uLeaf*k; return nuit(tons(c), c, uDay); }\n` + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; mat4 q0 = modelMatrix;
      #ifdef USE_INSTANCING
        q0 = modelMatrix*instanceMatrix;
      #endif
      vec4 w0 = q0*vec4(position, 1.), o0 = q0*vec4(0., 0., 0., 1.); float hh = smoothstep(.2, 5., position.y)*sw; transformed.x += (sin(t*1.3 + o0.x*.6 + o0.z*.4)*.07 + sin(t*2.7 + w0.y*1.6 + w0.x*1.3)*.02)*hh; transformed.z += sin(t*1.7 + o0.z*.7)*.04*hh;
      int k = int(so + .5)*3; float v = 1. + (gn(o0.xz*.37) - .5)*.22; vec3 g = vec3(v, v, 1.); c0 = ton(mix(pal[k], pal[k + 1], .16), g); c1 = ton(pal[k + 1], g); c2 = ton(pal[k + 2], g*.76); vL = li + (gn(w0.xz*.5 + 3.) - .5)*.1;`).replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(pushed((q0*vec4(transformed, 1.)).xyz), 1.); gl_Position = projectionMatrix*mvPosition; vViewPosition = -mvPosition.xyz;');
    s.fragmentShader = 'varying vec3 c0, c1, c2, vViewPosition; varying float vL;\n' + s.fragmentShader.replace('#include <map_fragment>', `vec4 lu = texture2D(map, vMapUv); float al = clamp((lu.a - .5)/max(fwidth(lu.a), .02) + .5, 0., 1.); if (al < .3) discard;
      float l = vL + (sqrt(lu.r) - .47)*.82; vec3 c = mix(c0, c1, smoothstep(.16, .34, l)); c = mix(c, c2, smoothstep(.56, .78, l)); c *= .9 + .2*smoothstep(0., .9, l); diffuseColor = vec4(c, al);`);
  };
  clearable(m); m.customProgramCacheKey = () => 'dessin'; m.userData.depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex[map], alphaTest: 0.35, side: T.DoubleSide }); m.userData.depth.onBeforeCompile = (s) => plow(s); m.userData.depth.customProgramCacheKey = () => 'ombre-touches'; return m;
}
/** Écorce, pierre et plantes peintes : la mousse gagne tout ce qui regarde le ciel. */
/** bark : écorce creusée de sillons ; brush : grandes touches de peinture et teintes adoucies, pour ce qui est construit. */
export function painted(map, { moss = 0, alpha = 0, sol = false, see = false, tint = '#ffffff', bark = 0, brush = 0 } = {}) { const m = new T.MeshLambertMaterial({ map: tex[map], color: tint, vertexColors: true, side: alpha ? T.DoubleSide : T.FrontSide, alphaTest: alpha, alphaToCoverage: !!alpha }); const rock = /^Rock/.test(map); m.onBeforeCompile = (s) => { s.uniforms.uNz = uNz; if (sol) Object.assign(s.uniforms, { uShade, uWorld, uClear: uArena }); if (bark || rock) s.uniforms.uPic = { value: tex[bark ? 'ecorce_peinte' : 'roche_peinte'] }; s.vertexShader = 'varying vec3 vP; varying vec3 vN;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position; { mat4 q = modelMatrix;
      #ifdef USE_INSTANCING
        q = modelMatrix*instanceMatrix;
      #endif
      vP = (q*vec4(position,1.)).xyz; vN = normalize(mat3(q)*normal); }`); s.fragmentShader = 'varying vec3 vP; varying vec3 vN;\n' + (bark || rock ? 'uniform sampler2D uPic;\n' : '') + (sol ? SHADE : '') + NOISE + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      ${bark ? `{ vec2 u = vMapUv*vec2(1.6, .8); u.x += (gn(vP.xz*1.3 + vP.y) - .5)*.35; vec3 pic = texture2D(uPic, u).rgb; pic = mix(vec3(dot(pic, vec3(.3,.59,.11))), pic, .5); diffuseColor.rgb = pic*vec3(.74,.64,.62)*(.72 + diffuseColor.r); }` : rock ? `{ vec3 w = abs(vN); vec2 q = w.y > .6 ? vP.xz : (w.x > w.z ? vP.zy : vP.xy); vec3 pic = texture2D(uPic, q*.55 + gn(q*1.4)*.12).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, pic*(.7 + dot(diffuseColor.rgb, vec3(1.))*.75)*1.25, .42) * 1.15; }` : ''}
      { float n = gn(vP.xz*2.1+vP.y*1.3)*.6+gn(vP.xz*6.+vP.y*4.)*.4; diffuseColor.rgb *= .82+.36*n;
        ${bark ? `{ vec2 u = vMapUv*vec2(${(9 * bark).toFixed(1)}, ${(1.6 * bark).toFixed(1)}); u.x += (gn(u*vec2(.5,1.6)) - .5)*2.2; float a = gn(u), b = gn(u*vec2(2.6,1.7) + 7.), g = 1. - smoothstep(.0,.2,abs(a - .5)), h = 1. - smoothstep(.0,.14,abs(b - .5)); float cr = max(g, h*.55); float hi = smoothstep(.55,.85,a)*(1. - cr); vec2 kn = fract(vMapUv*vec2(2.,.9)) - .5; float r = length(kn*vec2(1.,1.9) + (gn(u)-.5)*.09), knot = smoothstep(.17,.15,r)*step(.62, gh(floor(vMapUv*vec2(2.,.9)))); diffuseColor.rgb *= mix(1., .7, cr); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*1.55 + vec3(.035,.03,.02), hi*.3); diffuseColor.rgb *= mix(1., .55 + .45*step(.5, fract(r*26.)), knot); float li = smoothstep(.66,.8,gn(vP.xz*1.7 + vP.y*2.3))*smoothstep(-.2,.5,vN.x*-.6 + vN.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33,.4,.27), li*.42); }` : ''}
        ${brush ? `{ vec3 w = abs(vN); vec2 q = w.y > .6 ? vP.xz : (w.x > w.z ? vP.zy : vP.xy); vec2 st = mat2(.86,.5,-.5,.86)*q; float s1 = gn(st*vec2(1.3,4.6)), s2 = gn(st*vec2(3.4,11.) + 4.), s3 = gn(q*.8 + 9.); float l0 = dot(diffuseColor.rgb, vec3(.3,.59,.11)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l0), .24); float t = floor((s1*.6 + s2*.4)*5.)/4.; diffuseColor.rgb *= .76 + t*.46; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(.8,.98,1.16), smoothstep(.45,.75,s3)*.55); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb*vec3(1.2,1.06,.84) + vec3(.02,.014,0.), smoothstep(.6,.3,s3)*.4); diffuseColor.rgb *= mix(.62, 1., smoothstep(-.1, .9, vP.y)); }` : ''}
        float k = smoothstep(${(0.62 - moss * 0.6).toFixed(2)}, ${(1.0 - moss * 0.45).toFixed(2)}, vN.y + (n-.5)*.9)*${moss ? '1.' : '0.'}; diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.06,.15,.09), vec3(.2,.31,.17), n), k*.85); }`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n ${sol ? 'diffuseColor.rgb *= mix(vec3(.4,.5,.6), vec3(1.), ombre(vP));' : ''} totalEmissiveRadiance += diffuseColor.rgb*vec3(.3,.27,.33);`); }; { const old = m.onBeforeCompile; m.onBeforeCompile = (q, r) => { old(q, r); if (!see) plow(q); }; } if (see) { m.customProgramCacheKey = () => ''; clearable(m); } m.customProgramCacheKey = () => ['peint', sol, rock, moss, alpha, see, bark, brush].join(); return m; }
/** Une touffe : de vrais brins courbés qui s'ouvrent en couronne, beaux aussi vus d'en haut. */
export function sprig(n, spread) { const v = [], u = [], cl = [], ix = []; for (let b = 0; b < n; b++) { const a = b * 2.39996 + rnd(-0.3, 0.3), h = rnd(0.62, 1), out = spread * rnd(0.55, 1.15), w = rnd(0.045, 0.07), dx = Math.cos(a), dz = Math.sin(a), ox = dx * 0.1, oz = dz * 0.1, at = v.length / 3; for (let s = 0; s <= 3; s++) { const q = s / 3, l = q * q * out + q * 0.12, y = h * q * (1 - 0.22 * q), ww = w * (1 - q * q) ; for (const e of s === 3 ? [0] : [-1, 1]) { v.push(ox + dx * l - dz * ww * e, y, oz + dz * l + dx * ww * e); u.push(0.5, q * q); const k = lerp(0.96, 1.16, q); cl.push(k, k, k * lerp(1, 0.86, q)); } } ix.push(at, at + 1, at + 2, at + 1, at + 3, at + 2, at + 2, at + 3, at + 4, at + 3, at + 5, at + 4, at + 4, at + 5, at + 6); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setAttribute('color', new T.Float32BufferAttribute(cl, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix); return g; }

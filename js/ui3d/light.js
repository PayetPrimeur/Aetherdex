// Outils de calcul et lumière de peintre, partagés par tout le rendu 3D. À importer avant de créer une matière.
import * as T from '../vendor/three.module.min.js';

export const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; };
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;

let seed = 7;
/** Hasard fixe : le monde est le même pour tout le monde. */
export const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

/* ---------- Lumière de peintre : trois tons posés au pinceau, bords irréguliers, aucun reflet ---------- */
{ const k = 'lights_physical_pars_fragment', src = T.ShaderChunk[k], a = 'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );'; if (!src.includes(a)) throw new Error('lumière'); T.ShaderChunk[k] = `
  float ph(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
  float pn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mix(ph(i),ph(i+vec3(1.,0.,0.)),f.x),mix(ph(i+vec3(0.,1.,0.)),ph(i+vec3(1.,1.,0.)),f.x),f.y),mix(mix(ph(i+vec3(0.,0.,1.)),ph(i+vec3(1.,0.,1.)),f.x),mix(ph(i+vec3(0.,1.,1.)),ph(i+vec3(1.,1.,1.)),f.x),f.y),f.z); }
` + src.replace(a, `float raw = dot( geometryNormal, directLight.direction ); vec3 pw = (geometryPosition - viewMatrix[3].xyz) * mat3(viewMatrix); float br = pn(pw*vec3(7.,3.,7.))*.6 + pn(pw*vec3(23.,9.,23.))*.4 - .5; 
#ifdef NET
	float dotNL = .6*smoothstep(-.02,.2,raw + br*.1) + .3*smoothstep(.45,.75,raw + br*.16);
#else
	raw += br*.12;
	float dotNL = .12*smoothstep(-.5,-.05,raw) + .42*smoothstep(-.08,.34,raw) + .24*smoothstep(.35,.85,raw);\n#endif`).replace(/reflectedLight\.directSpecular \+=[^;]+;/, ''); }

T.ShaderChunk.opaque_fragment = `{ float som = dot( outgoingLight, vec3( 1. ) ); if ( !( som < 7. ) || !( som >= 0. ) ) outgoingLight = diffuseColor.rgb*.45; }\n` + T.ShaderChunk.opaque_fragment;


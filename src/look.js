// look.js: THE place to make the campus yours.
//
// Everything visual comes from the one `palette` object below and the two shader chunks after it (two-tone light,
// fog). The defaults are a deliberately neutral "clay model": warm white walls, pale grey roofs, soft green ground,
// light blue sky. They exist so the starter renders; they are not a style. Before you ship, replace them with the
// look your campus's own people describe (see README "Make it yours"): wall and roof colours researched from photos,
// a sky and light that match the mood, maybe a different shade model entirely.
//
// Colours are sRGB hex here; THREE.Color converts them to linear for the shaders, and every material ends with the
// same fog() call so nothing pops out at distance.
import * as THREE from 'three';

export const palette = {
  // buildings (extruded OSM footprints) — UNCW warm coastal Carolina brick & limestone
  wall: '#9e4b3a',        // warm coastal brick; each building jitters its value a little around this
  wallJitter: 0.05,
  wallBrickLight: '#b35c47',
  wallAlt: '#dfd5c6',     // warm limestone / stucco accent
  roof: '#4d5962',        // flat roofs (slate)
  roofPitched: '#5d6870', // hipped and gabled roofs
  trim: '#f3ece1',        // parapet / cornice band
  base: '#7d5347',        // base course along the ground
  glass: '#3c4e59',       // window glass
  // ground paint
  ground: '#7f9e59', grass: '#6f994e', park: '#679148', wood: '#4f6f46', pitch: '#5f8f46',
  water: '#4f8791', path: '#dfd7c8', road: '#6e7275', steps: '#cfc7b8', paving: '#dcd4c5',
  // trees: crowns pick one of these, then jitter hue and value per tree
  crowns: ['#4f7344', '#5d824b', '#43653d'], conifer: '#3b5c3e', trunk: '#6d5a4b',
  // the player (UNCW teal & gold)
  body: '#006666', accent: '#d4a22a',
  // sky and light (defaulted to 16.75h golden hour; updated by setTimeOfDay)
  skyTop: '#3e6fa8', skyMid: '#7da8d4', horizon: '#e6caa8', horizonSun: '#ffd99c', sun: '#ffe8b8',
  sunElevation: 22.1, sunAzimuth: 256.8,
  sunTint: [1.05, 0.91, 0.76],
  shadeMul: [0.52, 0.58, 0.74],
  bounce: [0.10, 0.07, 0.04],
  fog: [0.00024, 0.00009, 1 / 35, 0.9],
  fogDesat: 0.14,
};

const v3 = a => new THREE.Vector3(...a);
const lin = hex => new THREE.Color(hex);

// Wilmington, NC solar geometry (34.23°N, late-spring declination ~12°)
const LAT_RAD = THREE.MathUtils.degToRad(34.23);
const DECL_RAD = THREE.MathUtils.degToRad(12.0);
const SIN_LAT = Math.sin(LAT_RAD), COS_LAT = Math.cos(LAT_RAD);
const SIN_DECL = Math.sin(DECL_RAD), COS_DECL = Math.cos(DECL_RAD);

function solarDirection(hour, out = new THREE.Vector3()) {
  const h = THREE.MathUtils.degToRad((hour - 12) * 15);
  const cosH = Math.cos(h), sinH = Math.sin(h);
  const x = -COS_DECL * sinH;                                    // +X east, -X west
  const y = SIN_LAT * SIN_DECL + COS_LAT * COS_DECL * cosH;      // +Y up
  const z = SIN_LAT * COS_DECL * cosH - COS_LAT * SIN_DECL;      // -Z north, +Z south
  return out.set(x, y, z).normalize();
}

export const TIME_PRESETS = {
  dawn: 6.5,
  morning: 9.5,
  midday: 12.5,
  golden: 16.75,
  dusk: 19.5,
  night: 22.5,
};

// Keyframed Time-of-Day table across 0..24h (shade stays hue-preserving; night is deep coastal blue)
const TIME_KEYS = [
  {
    hour: 0,
    skyTop: '#0b182e', skyMid: '#13284a', horizon: '#1b355c', horizonSun: '#24426e', sun: '#7fa4d4',
    sunTint: [0.34, 0.44, 0.66], shadeMul: [0.22, 0.30, 0.48], bounce: [0.02, 0.03, 0.05],
    fog: [0.00026, 0.00010, 1 / 35, 0.92], fogDesat: 0.22, night: 1.0,
  },
  {
    hour: 6.5,
    skyTop: '#4c73a8', skyMid: '#94acc9', horizon: '#e8c4a6', horizonSun: '#ffd2a1', sun: '#ffe0b2',
    sunTint: [1.02, 0.88, 0.74], shadeMul: [0.54, 0.60, 0.76], bounce: [0.09, 0.07, 0.05],
    fog: [0.00028, 0.00011, 1 / 32, 0.90], fogDesat: 0.16, night: 0.18,
  },
  {
    hour: 9.5,
    skyTop: '#4f8fd4', skyMid: '#8ec0eb', horizon: '#dbe9f2', horizonSun: '#f5efe0', sun: '#fff6de',
    sunTint: [1.00, 0.97, 0.92], shadeMul: [0.58, 0.66, 0.80], bounce: [0.08, 0.07, 0.05],
    fog: [0.00020, 0.00007, 1 / 38, 0.88], fogDesat: 0.12, night: 0.0,
  },
  {
    hour: 12.5,
    skyTop: '#3e84d1', skyMid: '#85bae8', horizon: '#ddeaf2', horizonSun: '#f7f3e8', sun: '#fffaf0',
    sunTint: [1.01, 0.99, 0.95], shadeMul: [0.56, 0.65, 0.79], bounce: [0.09, 0.07, 0.05],
    fog: [0.00018, 0.00006, 1 / 40, 0.86], fogDesat: 0.10, night: 0.0,
  },
  {
    hour: 16.75,
    skyTop: '#3e6fa8', skyMid: '#7da8d4', horizon: '#e6caa8', horizonSun: '#ffd99c', sun: '#ffe8b8',
    sunTint: [1.05, 0.91, 0.76], shadeMul: [0.52, 0.58, 0.74], bounce: [0.10, 0.07, 0.04],
    fog: [0.00024, 0.00009, 1 / 35, 0.90], fogDesat: 0.14, night: 0.0,
  },
  {
    hour: 19.5,
    skyTop: '#1d3259', skyMid: '#4c577d', horizon: '#b87668', horizonSun: '#e8966b', sun: '#ffb884',
    sunTint: [0.88, 0.68, 0.62], shadeMul: [0.36, 0.42, 0.62], bounce: [0.06, 0.04, 0.04],
    fog: [0.00028, 0.00010, 1 / 34, 0.92], fogDesat: 0.18, night: 0.55,
  },
  {
    hour: 22.5,
    skyTop: '#0b182e', skyMid: '#13284a', horizon: '#1b355c', horizonSun: '#24426e', sun: '#7fa4d4',
    sunTint: [0.34, 0.44, 0.66], shadeMul: [0.22, 0.30, 0.48], bounce: [0.02, 0.03, 0.05],
    fog: [0.00026, 0.00010, 1 / 35, 0.92], fogDesat: 0.22, night: 1.0,
  },
  {
    hour: 24,
    skyTop: '#0b182e', skyMid: '#13284a', horizon: '#1b355c', horizonSun: '#24426e', sun: '#7fa4d4',
    sunTint: [0.34, 0.44, 0.66], shadeMul: [0.22, 0.30, 0.48], bounce: [0.02, 0.03, 0.05],
    fog: [0.00026, 0.00010, 1 / 35, 0.92], fogDesat: 0.22, night: 1.0,
  },
];

const _fallbackShadow = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
_fallbackShadow.minFilter = THREE.NearestFilter;
_fallbackShadow.magFilter = THREE.NearestFilter;
_fallbackShadow.generateMipmaps = false;
_fallbackShadow.needsUpdate = true;

// Shared uniforms: every material spreads these in, so changing one value here changes the whole world.
export const U = {
  uSunDir: { value: solarDirection(16.75) }, uSunTint: { value: v3(palette.sunTint) }, uShadeMul: { value: v3(palette.shadeMul) },
  uBounce: { value: v3(palette.bounce) }, uHorizon: { value: lin(palette.horizon) }, uHorizonSun: { value: lin(palette.horizonSun) },
  uFog: { value: new THREE.Vector4(...palette.fog) }, uFogDesat: { value: palette.fogDesat },
  uSkyTop: { value: lin(palette.skyTop) }, uSkyMid: { value: lin(palette.skyMid) }, uSunColor: { value: lin(palette.sun) },
  uNight: { value: 0 },
  uTime: { value: 0 },
  uShadowMap: { value: _fallbackShadow },
  uShadowMat: { value: new THREE.Matrix4() },
  uShadowCenter: { value: new THREE.Vector3() },
  uShadowParams: { value: new THREE.Vector4(0, 95, 1 / 2048, 0.0012) },
};

const _cA = new THREE.Color(), _cB = new THREE.Color();
const lerp = (a, b, t) => a + (b - a) * t;
const lerpVec3 = (out, a, b, t) => out.set(lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t));
const lerpColor = (out, hexA, hexB, t) => out.copy(_cA.set(hexA)).lerp(_cB.set(hexB), t);

let currentHour = 16.75;

export function setTimeOfDay(hour) {
  const h = Number.isFinite(Number(hour)) ? ((Number(hour) % 24) + 24) % 24 : 16.75;
  currentHour = h;

  let k0 = TIME_KEYS[0], k1 = TIME_KEYS[TIME_KEYS.length - 1];
  for (let i = 0; i < TIME_KEYS.length - 1; i++) {
    if (h >= TIME_KEYS[i].hour && h <= TIME_KEYS[i + 1].hour) {
      k0 = TIME_KEYS[i];
      k1 = TIME_KEYS[i + 1];
      break;
    }
  }
  const span = k1.hour - k0.hour;
  const t = span > 0 ? THREE.MathUtils.smoothstep((h - k0.hour) / span, 0, 1) : 0;

  solarDirection(h, U.uSunDir.value);
  lerpVec3(U.uSunTint.value, k0.sunTint, k1.sunTint, t);
  lerpVec3(U.uShadeMul.value, k0.shadeMul, k1.shadeMul, t);
  lerpVec3(U.uBounce.value, k0.bounce, k1.bounce, t);
  lerpColor(U.uHorizon.value, k0.horizon, k1.horizon, t);
  lerpColor(U.uHorizonSun.value, k0.horizonSun, k1.horizonSun, t);
  lerpColor(U.uSkyTop.value, k0.skyTop, k1.skyTop, t);
  lerpColor(U.uSkyMid.value, k0.skyMid, k1.skyMid, t);
  lerpColor(U.uSunColor.value, k0.sun, k1.sun, t);
  U.uFog.value.set(
    lerp(k0.fog[0], k1.fog[0], t),
    lerp(k0.fog[1], k1.fog[1], t),
    lerp(k0.fog[2], k1.fog[2], t),
    lerp(k0.fog[3], k1.fog[3], t),
  );
  U.uFogDesat.value = lerp(k0.fogDesat, k1.fogDesat, t);
  U.uNight.value = lerp(k0.night, k1.night, t);
  return currentHour;
}

export function getTimeOfDay() {
  return currentHour;
}

setTimeOfDay(16.75);

// Two-tone lighting. One sun; each fragment is lit or in shade with a tight terminator. Shade multiplies the
// surface's own colour (it keeps its hue: red stays red, grass stays green) and never gets brighter than ~60% of lit.
// There are no shadow maps in the starter; `shadow` is there so you can plug one in (0 = in cast shadow, 1 = lit).
export const LIGHT = /* glsl */`
uniform vec3 uSunDir, uSunTint, uShadeMul, uBounce;
uniform sampler2D uShadowMap;
uniform mat4 uShadowMat;
uniform vec3 uShadowCenter;
uniform vec4 uShadowParams;
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float sampleShadow(vec3 wp, vec3 n) {
  if (uShadowParams.x < 0.01 || uSunDir.y < 0.04) return 1.0;
  float dist = length(wp.xz - uShadowCenter.xz);
  float fade = 1.0 - smoothstep(uShadowParams.y * 0.72, uShadowParams.y * 0.96, dist);
  if (fade <= 0.001) return 1.0;
  vec4 sc = uShadowMat * vec4(wp + n * 0.14, 1.0);
  vec3 ndc = sc.xyz / max(sc.w, 1e-5);
  vec3 uvz = ndc * 0.5 + 0.5;
  if (uvz.x < 0.005 || uvz.x > 0.995 || uvz.y < 0.005 || uvz.y > 0.995 || uvz.z > 1.0) return 1.0;
  float bias = uShadowParams.w + 0.0014 * (1.0 - clamp(dot(n, uSunDir), 0.0, 1.0));
  float t = uShadowParams.z;
  float s = 0.0;
  const vec4 bitShift = vec4(1.0, 1.0 / 255.0, 1.0 / 65025.0, 1.0 / 16581375.0);
  s += step(uvz.z - bias, dot(texture2D(uShadowMap, uvz.xy + vec2(-t, -t)), bitShift));
  s += step(uvz.z - bias, dot(texture2D(uShadowMap, uvz.xy + vec2( t, -t)), bitShift));
  s += step(uvz.z - bias, dot(texture2D(uShadowMap, uvz.xy + vec2(-t,  t)), bitShift));
  s += step(uvz.z - bias, dot(texture2D(uShadowMap, uvz.xy + vec2( t,  t)), bitShift));
  return mix(1.0, s * 0.25, fade * uShadowParams.x);
}
vec3 twoTone(vec3 albedo, vec3 n, float shadow) {
  float ndl = dot(n, uSunDir);
  float lit = smoothstep(-0.05, 0.12, ndl) * shadow;
  float wall = 1.0 - abs(n.y);
  vec3 sun = albedo * uSunTint;
  vec3 form = albedo * mix(uShadeMul, vec3(0.80, 0.80, 0.86), 0.6) + albedo * uBounce * wall; // turned away: sees sky
  vec3 castShade = albedo * uShadeMul + albedo * uBounce * wall * 0.5;                            // in a cast shadow
  vec3 shade = ndl < 0.0 ? form : castShade;
  shade *= min(1.0, 0.6 * luma(sun) / max(luma(shade), 1e-4));
  sun *= mix(1.0, mix(0.82, 1.0, clamp(ndl, 0.0, 1.0)), wall); // two sunlit faces of a box still differ
  return mix(shade, sun, lit);
}`;

// Fog to the horizon colour: exponential distance fog plus analytic height fog, capped so far silhouettes survive.
// The fog colour is the sky's horizon colour in the view direction, so terrain melts into the sky dome (sky.js).
export const FOG = /* glsl */`
uniform vec3 uHorizon, uHorizonSun; uniform vec4 uFog; uniform float uFogDesat;
vec3 horizonColor(vec3 dir) {
  vec2 d = normalize(dir.xz + 1e-5), s = normalize(uSunDir.xz + 1e-5);
  return mix(uHorizon, uHorizonSun, pow(max(dot(d, s), 0.0), 4.0));
}
vec3 fog(vec3 col, vec3 wp) {
  vec3 v = wp - cameraPosition; float d = length(v), k = uFog.z;
  float fd = 1.0 - exp(-uFog.x * d);
  float hi = abs(v.y) > 0.01 ? (exp(-k * cameraPosition.y) - exp(-k * wp.y)) / (k * v.y) * d : exp(-k * cameraPosition.y) * d;
  float f = min(1.0 - (1.0 - fd) * exp(-uFog.y * max(hi, 0.0)), uFog.w);
  col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), uFogDesat * f);
  return mix(col, horizonColor(v / max(d, 1e-3)), f);
}`;

// One shared material for anything coloured per vertex (trees, the player, hand-built landmarks). Instanced meshes
// with instance colours multiply them in where the vertex attribute aTint says so. Share it: a new ShaderMaterial
// per object costs a program switch.
export function solidMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexColors: true,
    vertexShader: /* glsl */`
      varying vec3 vCol, vN, vWorld;
      #ifdef USE_INSTANCING_COLOR
      attribute float aTint; // how much the per-instance colour applies (trees: crown 1, trunk 0)
      #endif
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vCol = color;
        #ifdef USE_INSTANCING_COLOR
        vCol *= mix(vec3(1.0), instanceColor, aTint);
        #endif
        vec4 wp = m * vec4(position, 1.0); vWorld = wp.xyz;
        vN = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      varying vec3 vCol, vN, vWorld;
      void main() {
        vec3 n = normalize(vN);
        gl_FragColor = vec4(fog(twoTone(vCol, n, sampleShadow(vWorld, n)), vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Paint a geometry with one colour as a vertex attribute (so differently coloured parts can be merged into one mesh).
export function paint(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

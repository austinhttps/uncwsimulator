// water.js: stylized coastal water for Leutze Lake and campus retention ponds.
// One merged mesh for all water polygons, shaded with shared U uniforms (ripple shimmer, sky reflection, fog).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, FOG, palette } from './look.js';
import { toPts } from './geom.js';

export function buildWater(data, heightAt) {
  const parts = [];
  for (const a of data.areas) {
    if (a.k !== 'water' || !a.rings?.length) continue;
    const rings = a.rings.map(toPts);
    const outer = rings[0];
    if (outer.length < 3) continue;

    // Sample shoreline median height so water sits cleanly in its basin
    const heights = outer.map(([x, z]) => heightAt(x, z)).sort((u, v) => u - v);
    const waterY = heights[heights.length >> 1] + 0.08;

    const V = THREE.Vector2;
    const contour = outer.map(p => new V(p[0], p[1]));
    const holes = rings.slice(1).map(r => r.map(p => new V(p[0], p[1])));
    const all = [contour, ...holes].flat();
    const tris = THREE.ShapeUtils.triangulateShape(contour, holes);
    if (!tris.length) continue;

    const pos = [];
    for (const f of tris) {
      for (const idx of f) {
        pos.push(all[idx].x, waterY, all[idx].y);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    // Ensure upward normal (0, 1, 0) regardless of winding
    const nrm = geo.attributes.normal;
    for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
    parts.push(geo);
  }

  if (!parts.length) {
    return { mesh: new THREE.Group(), stats: { ponds: 0, triangles: 0 } };
  }

  const merged = mergeGeometries(parts);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uWaterCol: { value: new THREE.Color(palette.water) },
      uWaterDeep: { value: new THREE.Color('#285561') },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir;
      ${FOG}
      uniform float uTime, uNight;
      uniform vec3 uSunTint, uSkyMid, uSunColor, uWaterCol, uWaterDeep;
      varying vec3 vWorld;

      // Fast non-sin() 2D value noise for subtle coastal ripples
      float h21(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = h21(i), b = h21(i + vec2(1.0, 0.0));
        float c = h21(i + vec2(0.0, 1.0)), d = h21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 p = vWorld.xz * 0.45;
        float r1 = vnoise(p + vec2(uTime * 0.35, uTime * 0.22));
        float r2 = vnoise(p * 1.9 - vec2(uTime * 0.28, -uTime * 0.31));
        float rip = (r1 + r2) * 0.5;

        vec3 viewDir = normalize(cameraPosition - vWorld);
        vec3 n = normalize(vec3((r1 - 0.5) * 0.14, 1.0, (r2 - 0.5) * 0.14));
        float fresnel = pow(1.0 - max(dot(viewDir, n), 0.0), 3.0);

        vec3 base = mix(uWaterDeep, uWaterCol, 0.55 + 0.35 * rip) * mix(vec3(0.45, 0.55, 0.70), uSunTint, 0.7);
        vec3 skyRefl = mix(uSkyMid, uHorizon, 0.55);
        vec3 col = mix(base, skyRefl, clamp(fresnel * 0.68, 0.0, 0.72));

        // Subtle sun glint on ripples
        vec3 halfVec = normalize(uSunDir + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 72.0) * smoothstep(0.05, 0.25, uSunDir.y) * (1.0 - uNight * 0.7);
        col += uSunColor * spec * 0.55;

        gl_FragColor = vec4(fog(col, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });

  const mesh = new THREE.Mesh(merged, material);
  mesh.name = 'water';
  const triangles = merged.attributes.position.count / 3;
  return { mesh, stats: { ponds: parts.length, triangles } };
}

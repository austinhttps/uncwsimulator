// sky.js: a painted gradient sky dome. Horizon -> mid -> zenith, a little deeper on the side away from the sun, a
// soft halo and a sun disc. The horizon uses the same horizonColor() as the fog (look.js), so terrain and buildings
// melt into the sky with no seam. It follows the camera, so it never gets closer.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';

export function buildSky() {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(7000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uSkyTop, uSkyMid, uSunColor;
      uniform float uNight;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0), sd = max(dot(d, uSunDir), 0.0);
        vec3 hor = horizonColor(d);
        vec3 sky = h < 0.18 ? mix(hor, uSkyMid, smoothstep(0.0, 0.18, h)) : mix(uSkyMid, uSkyTop, smoothstep(0.18, 0.85, h));
        float sunAz = max(dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5)), 0.0);
        sky *= mix(0.92, 1.0, 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSunDir.xz + 1e-5))); // deeper away from the sun
        float band = exp(-max(h, 0.0) * 14.0) * smoothstep(-0.12, 0.06, h);
        sky += uHorizonSun * pow(sunAz, 3.0) * band * 0.35 * (1.0 - uNight);                         // soft warm golden/dusk horizon band
        float dayFade = 1.0 - smoothstep(0.2, 0.7, uNight);
        sky += uSunColor * (0.25 * pow(sd, 16.0) + smoothstep(0.9993, 0.9996, sd)) * dayFade;         // halo and disc
        if (uNight > 0.35 && h > 0.04) {
          vec3 grid = d * 240.0;
          vec3 cell = floor(grid);
          vec3 f = fract(grid) - 0.5;
          vec3 p3 = fract(cell * vec3(0.1031, 0.1030, 0.0973));
          p3 += dot(p3, p3.yxz + 33.33);
          float rnd = fract((p3.x + p3.y) * p3.z);
          if (rnd > 0.991) {
            vec3 jitter = (p3 - 0.5) * 0.45;
            float star = smoothstep(0.16, 0.02, length(f - jitter));
            float tw = 0.65 + 0.35 * fract(rnd * 91.7);
            sky += vec3(0.88, 0.93, 1.0) * star * tw * smoothstep(0.35, 0.85, uNight) * smoothstep(0.04, 0.32, h);
          }
        }
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;
  return { mesh, update: cam => mesh.position.copy(cam) };
}

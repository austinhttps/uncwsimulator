// weather.js: Coastal Weather presets (Clear, Coastal Fog, Summer Squall) with instanced rain streaks.
import * as THREE from 'three';
import { U, setTimeOfDay, getTimeOfDay, paint, FOG } from './look.js';

const STORAGE_KEY = 'cw_weather_v1';
export const WEATHER_PRESETS = ['Clear', 'Coastal Fog', 'Summer Squall'];

function loadWeather() {
  try {
    const w = localStorage.getItem(STORAGE_KEY);
    return WEATHER_PRESETS.includes(w) ? w : 'Clear';
  } catch {
    return 'Clear';
  }
}

export function createWeather({ scene, audio }) {
  let current = loadWeather();

  // 550 instanced rain streaks in one draw call, visible only during Summer Squall
  const COUNT = 550;
  const streakGeo = paint(new THREE.BoxGeometry(0.025, 0.75, 0.025), '#c9dde6');
  const rainMat = new THREE.ShaderMaterial({
    uniforms: { ...U },
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uSunDir;
      ${FOG}
      varying vec3 vWorld;
      void main() {
        vec3 col = fog(vec3(0.75, 0.86, 0.92), vWorld);
        gl_FragColor = vec4(col, 0.42);
        #include <colorspace_fragment>
      }`,
  });

  const rainMesh = new THREE.InstancedMesh(streakGeo, rainMat, COUNT);
  rainMesh.name = 'weather-rain';
  rainMesh.frustumCulled = false;
  rainMesh.visible = current === 'Summer Squall';
  scene.add(rainMesh);

  const drops = [];
  for (let i = 0; i < COUNT; i++) {
    drops.push({
      ox: (Math.random() - 0.5) * 44,
      oy: Math.random() * 24,
      oz: (Math.random() - 0.5) * 44,
      sp: 18 + Math.random() * 6,
    });
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.08, 0, 0.05));
  const sc = new THREE.Vector3(1, 1, 1);
  const pos = new THREE.Vector3();

  function applyLookModifiers() {
    // Re-apply base time-of-day first, then layer weather adjustments
    setTimeOfDay(getTimeOfDay());
    if (current === 'Coastal Fog') {
      U.uFog.value.x *= 3.8;
      U.uFog.value.y *= 2.4;
      U.uFogDesat.value = Math.min(0.42, U.uFogDesat.value + 0.14);
      U.uSunTint.value.multiplyScalar(0.88);
    } else if (current === 'Summer Squall') {
      U.uFog.value.x *= 2.6;
      U.uFog.value.y *= 1.8;
      U.uFogDesat.value = Math.min(0.45, U.uFogDesat.value + 0.18);
      U.uSunTint.value.multiplyScalar(0.68);
      U.uShadeMul.value.multiplyScalar(0.85);
      U.uHorizon.value.multiplyScalar(0.78);
      U.uHorizonSun.value.multiplyScalar(0.76);
    }
    rainMesh.visible = current === 'Summer Squall';
    audio?.setRain?.(current === 'Summer Squall' ? 1 : 0);
  }

  function setWeather(name) {
    if (!WEATHER_PRESETS.includes(name)) return current;
    current = name;
    try { localStorage.setItem(STORAGE_KEY, current); } catch {}
    applyLookModifiers();
    return current;
  }

  function update(dt, camPos) {
    if (current !== 'Summer Squall') return;
    for (let i = 0; i < COUNT; i++) {
      const d = drops[i];
      d.oy -= d.sp * dt;
      if (d.oy < -2) d.oy += 26;
      pos.set(camPos.x + d.ox, camPos.y - 4 + d.oy, camPos.z + d.oz);
      m4.compose(pos, q, sc);
      rainMesh.setMatrixAt(i, m4);
    }
    rainMesh.instanceMatrix.needsUpdate = true;
  }

  applyLookModifiers();

  return {
    getWeather: () => current,
    setWeather,
    applyLookModifiers,
    update,
  };
}

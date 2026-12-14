// main.js: load one baked campus (data/<name>.json, pick it with ?data=<name>; default: the offline sample),
// build the world in stages while the HTML loading bar moves, then run the loop.
//
// The world, in drawing terms: sky dome, terrain (one mesh + far plane), building chunks (one draw call per 250 m),
// landmarks, tree cells (one InstancedMesh per prototype per cell), the player. Everything shares the uniforms and
// shader chunks in look.js.
import * as THREE from 'three';
import { makeHeightField, buildTerrain } from './terrain.js';
import { paintGround } from './ground.js';
import { buildBuildings } from './buildings.js';
import { buildTrees } from './trees.js';
import { buildSky } from './sky.js';
import { createPlayer } from './player.js';
import { installDebug } from './debug.js';
import { LANDMARKS, LANDMARK_PINS, buildLandmarks } from './landmarks/index.js';
import { toPts, inside, area } from './geom.js';
import { createTouchControls } from './touch.js';
import { createSpiritRock, SPIRIT_ROCK_POS } from './spirit-rock.js';
import { createAudio } from './audio.js';
import { createMinimap } from './minimap.js';
import { createUI } from './ui.js';
import { setTimeOfDay, getTimeOfDay, U } from './look.js';
import { buildWater } from './water.js';
import { buildProps } from './props.js';
import { createStampBook } from './stampbook.js';
import { buildWildlife } from './wildlife.js';
import { API_BASE } from './config.js';
import { createMultiplayer } from './multiplayer.js';
import { createWeather } from './weather.js';
import { createTimeTrial } from './timetrial.js';
import { createPhotoMode } from './photomode.js';

const $ = id => document.getElementById(id);
const bar = (p, text) => { $('bar').style.transform = `scaleX(${p})`; if (text) $('status').textContent = text; };
const tick = () => new Promise(r => setTimeout(r, 0)); // let the bar paint between build stages
const fail = msg => { $('status').textContent = msg; $('loading').classList.add('error'); throw new Error(msg); };

async function streamParts(res) {
  const total = +res.headers.get('Content-Length') || 0, reader = res.body.getReader(), parts = [];
  for (let got = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    if (total) bar(0.4 * got / total);
  }
  return new Blob(parts);
}

async function load(name) { // streamed, so the bar moves while the file downloads
  const base = `data/${encodeURIComponent(name)}`;
  if (typeof DecompressionStream === 'function') {
    const gz = await fetch(`${base}.json.gz`).catch(() => null);
    if (gz && gz.ok) {
      const blob = await streamParts(gz);
      return new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).json();
    }
  }
  const res = await fetch(`${base}.json`).catch(() => null);
  if (!res || !res.ok) fail(`Could not load ${base}.json. Run tools/fetch_campus.py first (see README).`);
  return JSON.parse(await (await streamParts(res)).text());
}

async function main() {
  const canvas = $('view');
  if (!canvas.getContext('webgl2')) fail('This needs WebGL 2. Try a recent Chrome, Firefox or Safari.');
  const name = new URLSearchParams(location.search).get('data') || 'uncw';
  bar(0.02, `Loading ${name}`);
  const data = await load(name);
  const slow = setTimeout(() => bar(0.6, 'Still building: big campuses take a while'), 12000);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.3, 9000);

  bar(0.45, 'Terrain and ground'); await tick();
  const field = makeHeightField(data.terrain), { heightAt } = field;
  const ground = paintGround(data, field, renderer);
  scene.add(buildTerrain(field, ground.texture));

  bar(0.6, 'Buildings'); await tick();
  const buildings = buildBuildings(data, heightAt, new Set(Object.keys(LANDMARKS)));
  const landmarks = buildLandmarks(buildings.records, heightAt);
  scene.add(buildings.group, landmarks.group);

  bar(0.8, 'Trees, water, props and sky'); await tick();
  const trees = buildTrees(data, heightAt, buildings, ground);
  const water = buildWater(data, heightAt);
  const props = buildProps(data, heightAt, buildings, ground);
  const wildlife = buildWildlife(heightAt);
  const sky = buildSky();
  scene.add(trees.group, water.mesh, props.group, wildlife.group, sky.mesh);

  const audio = createAudio();
  const unlockAudio = () => audio.unlock();
  addEventListener('pointerdown', unlockAudio, { once: true });
  addEventListener('keydown', unlockAudio, { once: true });

  let player, spiritRock, minimap, ui, stampBook, multiplayer, weather, timeTrial, photoMode;
  let liveCycle = false;
  let qualityMode = (() => { try { return localStorage.getItem('cw_quality_v1') || 'Auto'; } catch { return 'Auto'; } })();
  let autoScale = 1;

  const touch = createTouchControls({
    onJump: () => player?.jump(),
    onToggleBoard: () => player?.toggleBoard(),
    onInteract: () => spiritRock?.interact(),
    onToggleMap: () => minimap?.toggleMap(),
  });
  player = createPlayer({
    camera, dom: canvas, heightAt, buildings, touch,
    onBoardChange: riding => {
      ui?.updateBoardState(riding);
      touch.setBoarding(riding);
    },
  });
  scene.add(player.rig);
  spiritRock = createSpiritRock({
    heightAt,
    apiBase: API_BASE,
    onProximityChange: near => touch.setInteractVisible(near),
    onModalToggle: open => { if (ui?.getMode() === 'play') player.setInputEnabled(!open && !minimap?.isOpen() && !timeTrial?.isOpen() && !photoMode?.isActive()); },
  });
  scene.add(spiritRock.group);

  // spawn on Chancellor's Walk near (-152.9, -38.9), facing northeast toward Campus Commons (-122.6, -62.9)
  const spawnX = -152.9, spawnZ = -38.9, spawnYaw = Math.atan2(-(-122.6 - spawnX), -(-62.9 - spawnZ));
  for (let k = 0, a = 0; k < 400; k++, a += 0.7) {
    const r = k * 0.8, x = spawnX + Math.cos(a) * r, z = spawnZ + Math.sin(a) * r;
    if (!buildings.grid.at(x, z).some(b => inside(b.rings, x, z))) { player.go(x, z, spawnYaw); break; }
  }
  let prevX = player.pos.x, prevZ = player.pos.z;

  const fastTravel = pinOrId => {
    const pin = typeof pinOrId === 'string' ? LANDMARK_PINS.find(p => p.id === pinOrId) : pinOrId;
    if (!pin) return null;
    for (let k = 0, a = 0; k < 200; k++, a += 0.7) {
      const r = k * 0.6, x = pin.spawnX + Math.cos(a) * r, z = pin.spawnZ + Math.sin(a) * r;
      if (!buildings.grid.at(x, z).some(b => inside(b.rings, x, z))) {
        player.go(x, z, pin.yaw);
        prevX = player.pos.x; prevZ = player.pos.z;
        ui?.showPlace(pin.name);
        ui?.setMode('play');
        return pin;
      }
    }
    return null;
  };

  minimap = createMinimap({
    data, field, pins: LANDMARK_PINS,
    onFastTravel: fastTravel,
    onModalToggle: open => { if (ui?.getMode() === 'play') player.setInputEnabled(!open && !spiritRock.isOpen()); },
  });
  stampBook = createStampBook({ pins: LANDMARK_PINS, onFastTravel: fastTravel });
  weather = createWeather({ scene, audio });
  multiplayer = createMultiplayer({
    scene,
    player,
    apiBase: API_BASE,
    onRockUpdate: rock => spiritRock.applyRemoteState(rock),
  });
  timeTrial = createTimeTrial({
    scene,
    heightAt,
    player,
    apiBase: API_BASE,
    onModalToggle: open => { if (ui?.getMode() === 'play') player.setInputEnabled(!open && !minimap.isOpen() && !spiritRock.isOpen()); },
  });
  photoMode = createPhotoMode({
    camera,
    renderer,
    player,
    onToggle: active => {
      const playing = ui?.getMode() === 'play';
      player.setInputEnabled(playing && !active && !minimap.isOpen() && !spiritRock.isOpen());
      ui.setHudVisible(!active);
      minimap.setHudVisible(playing && !active);
      stampBook.setHudVisible(playing && !active);
      multiplayer.setHudVisible(playing && !active);
      touch.setVisible(playing && !active);
    },
    onTimeChange: h => { setTimeOfDay(h); weather.applyLookModifiers(); ui.syncTimeSlider?.(h); },
    onWeatherChange: w => { weather.setWeather(w); ui.syncWeather?.(w); },
  });

  let lastW = 0, lastH = 0, lastDpr = 0;
  const applyQuality = (force = false) => {
    const w = innerWidth || 1280, h = innerHeight || 800;
    const base = qualityMode === 'Auto' ? (touch.isTouch ? 'Medium' : 'High') : qualityMode;
    const maxDpr = base === 'Low' ? 1 : base === 'Medium' ? 1.5 : 2;
    const maxPx = base === 'Low' ? 1_000_000 : base === 'Medium' ? 2_300_000 : 3_700_000;
    const scale = qualityMode === 'Auto' ? autoScale : 1;
    let dpr = Math.min(devicePixelRatio || 1, maxDpr) * scale;
    const px = w * h * dpr * dpr;
    if (px > maxPx) dpr *= Math.sqrt(maxPx / px);
    dpr = Math.max(0.5, dpr);
    if (!force && w === lastW && h === lastH && Math.abs(dpr - lastDpr) <= 0.02) return;
    lastW = w; lastH = h; lastDpr = dpr;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  ui = createUI({
    player, audio, pins: LANDMARK_PINS,
    initialWeather: weather.getWeather(),
    onModeChange: mode => {
      const playing = mode === 'play';
      if (!playing && photoMode.isActive()) photoMode.exit();
      if (!playing && minimap.isOpen()) minimap.closeMap();
      if (!playing && spiritRock.isOpen()) spiritRock.closePainter();
      if (!playing && timeTrial.isOpen()) timeTrial.closeModal();
      player.setInputEnabled(playing && !minimap.isOpen() && !spiritRock.isOpen() && !photoMode.isActive() && !timeTrial.isOpen());
      touch.setVisible(playing);
      minimap.setHudVisible(playing);
      stampBook.setHudVisible(playing);
      multiplayer.setHudVisible(playing);
      if (playing) {
        prevX = player.pos.x; prevZ = player.pos.z;
        multiplayer.start();
      }
    },
    onTimeChange: h => { setTimeOfDay(h); weather.applyLookModifiers(); },
    onLiveCycleChange: v => { liveCycle = !!v; },
    onQualityChange: q => { qualityMode = q; autoScale = 1; applyQuality(true); },
    onWeatherChange: w => weather.setWeather(w),
    onRingChimes: () => audio.playChimes(Math.hypot(player.pos.x + 122.6, player.pos.z + 62.9)),
    onToggleMap: () => minimap.toggleMap(),
    onStartTimeTrial: () => timeTrial.start(),
    onTogglePhotoMode: () => photoMode.toggle(),
  });

  addEventListener('keydown', e => {
    if (e.repeat || e.defaultPrevented) return;
    const mode = ui.getMode();
    if (e.code === 'KeyP' && mode === 'play' && !spiritRock.isOpen() && !minimap.isOpen() && !timeTrial.isOpen()) {
      photoMode.toggle();
    } else if (e.code === 'KeyE' && mode === 'play' && !spiritRock.isOpen() && !minimap.isOpen() && !photoMode.isActive()) {
      spiritRock.interact();
    } else if (e.code === 'KeyM' && mode === 'play' && !spiritRock.isOpen() && !photoMode.isActive()) {
      minimap.toggleMap();
    } else if (e.code === 'Escape') {
      if (photoMode.isActive()) photoMode.exit();
      else if (timeTrial.isOpen()) timeTrial.closeModal();
      else if (minimap.isOpen()) minimap.closeMap();
      else if (mode === 'play' && !spiritRock.isOpen()) ui.setMode('settings');
      else if (mode === 'settings') ui.setMode('play');
    }
  });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ui.showContextLost(); });

  // place names: the smallest named area under the player, at most 4 times a second
  const named = data.areas.filter(a => a.name).map(a => ({ name: a.name, rings: a.rings.map(toPts) })).map(a => ({ ...a, size: Math.abs(area(a.rings[0])) })).sort((a, b) => a.size - b.size);
  let placeAt = 0, lastPlace = '';
  const place = t => {
    if (t - placeAt < 250) return; placeAt = t;
    const p = player.pos, b = buildings.grid.at(p.x, p.z).find(b => b.name && inside(b.rings, p.x, p.z));
    const nm = b?.name || named.find(a => inside(a.rings, p.x, p.z))?.name || '';
    if (nm !== lastPlace) { lastPlace = nm; ui.showPlace(nm); }
  };

  addEventListener('resize', applyQuality); applyQuality();

  // ---- orthographic sun shadow pass (texel-snapped around focus, throttled by quality)
  const shadowSize = touch.isTouch ? 1024 : 2048;
  const shadowTarget = new THREE.WebGLRenderTarget(shadowSize, shadowSize, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    type: THREE.UnsignedByteType,
  });
  const shadowRadius = 95;
  const shadowCam = new THREE.OrthographicCamera(-shadowRadius, shadowRadius, shadowRadius, -shadowRadius, 1, 320);
  const depthMat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const _shadowMat = new THREE.Matrix4();
  const _sunPos = new THREE.Vector3();
  let shadowFrame = 0;

  function renderShadows(focus) {
    const sunDir = U.uSunDir.value;
    if (sunDir.y < 0.04) { U.uShadowParams.value.x = 0; return; }
    const cadence = qualityMode === 'Low' ? 3 : qualityMode === 'Medium' ? 2 : 1;
    if (shadowFrame++ % cadence !== 0 && U.uShadowParams.value.x > 0) return;

    // Snap focus in light space to texel increments to prevent shadow shimmer
    _sunPos.copy(focus).addScaledVector(sunDir, 150);
    shadowCam.position.copy(_sunPos);
    shadowCam.lookAt(focus);
    shadowCam.updateMatrixWorld(true);
    const texelWorld = (shadowRadius * 2) / shadowSize;
    const ls = focus.clone().applyMatrix4(shadowCam.matrixWorldInverse);
    ls.x = Math.round(ls.x / texelWorld) * texelWorld;
    ls.y = Math.round(ls.y / texelWorld) * texelWorld;
    const snapped = ls.applyMatrix4(shadowCam.matrixWorld);
    shadowCam.position.copy(snapped).addScaledVector(sunDir, 150);
    shadowCam.lookAt(snapped);
    shadowCam.updateMatrixWorld(true);
    shadowCam.updateProjectionMatrix();

    _shadowMat.multiplyMatrices(shadowCam.projectionMatrix, shadowCam.matrixWorldInverse);
    U.uShadowMat.value.copy(_shadowMat);
    U.uShadowCenter.value.copy(snapped);
    U.uShadowMap.value = shadowTarget.texture;
    U.uShadowParams.value.set(1, shadowRadius, 1 / shadowSize, 0.0014);

    const prevSky = sky.mesh.visible;
    const prevWater = water.mesh.visible;
    const prevGrass = props.grassMesh ? props.grassMesh.visible : false;
    sky.mesh.visible = false;
    water.mesh.visible = false;
    if (props.grassMesh) props.grassMesh.visible = false;

    const prevOverride = scene.overrideMaterial;
    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    scene.overrideMaterial = depthMat;
    renderer.setRenderTarget(shadowTarget);
    renderer.setClearColor(0xffffff, 1);
    renderer.clear();
    renderer.render(scene, shadowCam);
    scene.overrideMaterial = prevOverride;
    renderer.setRenderTarget(prevTarget);
    renderer.setClearColor(prevClear, prevAlpha);

    sky.mesh.visible = prevSky;
    water.mesh.visible = prevWater;
    if (props.grassMesh) props.grassMesh.visible = prevGrass;
  }

  let flyoverTime = 0, flyoverIdx = -1, frameSum = 0, frameCount = 0, fastWindows = 0;
  let lastChimeHour = Math.floor(getTimeOfDay());
  const _flyTarget = new THREE.Vector3();
  const frame = dt => {
    U.uTime.value += dt;
    wildlife.update(dt);
    const mode = ui.getMode();
    if (liveCycle) {
      const hour = (getTimeOfDay() + dt * 0.15) % 24;
      setTimeOfDay(hour);
      weather.applyLookModifiers();
      ui.syncTimeSlider?.(hour);
      const curH = Math.floor(hour);
      if (curH !== lastChimeHour) {
        lastChimeHour = curH;
        audio.playChimes(Math.hypot(player.pos.x + 122.6, player.pos.z + 62.9));
      }
    }

    if (mode === 'play') {
      if (photoMode.isActive()) {
        photoMode.update(dt);
      } else {
        player.update(dt);
        const dx = player.pos.x - prevX, dz = player.pos.z - prevZ;
        prevX = player.pos.x; prevZ = player.pos.z;
        const speed = Math.hypot(dx, dz) / Math.max(dt, 1e-4);
        if (player.riding) ui.updateBoardState(true, speed);
        spiritRock.update(player.pos);
        stampBook.update(player.pos);
        timeTrial.update(dt);
        audio.update({ dt, speed, phase: player.state.phase, ground: player.state.ground, riding: player.riding });
        minimap.update(player.pos, player.state.camYaw);
        place(performance.now());
      }
      multiplayer.update(dt, performance.now(), !photoMode.isActive());
    } else if (mode === 'customize') {
      player.rig.visible = true;
      const p = player.pos, ry = player.rig.rotation.y;
      camera.position.set(p.x + Math.sin(ry) * 2.7, p.y + 1.35, p.z + Math.cos(ry) * 2.7);
      camera.lookAt(p.x, p.y + 1.1, p.z);
    } else if (mode === 'title') {
      flyoverTime = Math.max(0, flyoverTime + Math.max(0, dt));
      const idx = Math.max(0, Math.floor(flyoverTime / 9)) % LANDMARK_PINS.length;
      const pin = LANDMARK_PINS[idx];
      if (idx !== flyoverIdx) { flyoverIdx = idx; ui.setFlyoverLabel(pin.name); }
      const ang = flyoverTime * 0.22;
      const r = 52;
      camera.position.set(pin.x + Math.cos(ang) * r, heightAt(pin.x, pin.z) + 24, pin.z + Math.sin(ang) * r);
      camera.lookAt(pin.x, heightAt(pin.x, pin.z) + 5, pin.z);
    }

    // Adjust Auto resolution BEFORE rendering so a canvas resize never clears a just-drawn frame
    if (qualityMode === 'Auto' && dt > 0 && dt < 0.08) {
      frameSum += dt; frameCount++;
      if (frameSum >= 3.0) {
        const avgMs = (frameSum / frameCount) * 1000;
        if (avgMs > 26 && autoScale > 0.55) {
          fastWindows = 0;
          autoScale = Math.max(0.55, autoScale * 0.88);
          applyQuality();
        } else if (avgMs < 13 && autoScale < 1) {
          if (++fastWindows >= 2) {
            fastWindows = 0;
            autoScale = Math.min(1, autoScale * 1.08);
            applyQuality();
          }
        } else {
          fastWindows = 0;
        }
        frameSum = 0; frameCount = 0;
      }
    }

    const fc = globalThis.toolkit?.freeCam; // debug: a free camera { pos: [x, y, z], at: [x, y, z] }
    if (fc) { camera.position.set(...fc.pos); camera.lookAt(...fc.at); }
    const shadowFocus = mode === 'title'
      ? _flyTarget.set(LANDMARK_PINS[Math.max(0, flyoverIdx) % LANDMARK_PINS.length].x, heightAt(LANDMARK_PINS[Math.max(0, flyoverIdx) % LANDMARK_PINS.length].x, LANDMARK_PINS[Math.max(0, flyoverIdx) % LANDMARK_PINS.length].z), LANDMARK_PINS[Math.max(0, flyoverIdx) % LANDMARK_PINS.length].z)
      : player.pos;
    renderShadows(shadowFocus);
    weather.update(dt, camera.position);
    sky.update(camera.position); trees.update(camera.position);
    renderer.render(scene, camera);
  };
  const info = { name, buildings: buildings.stats, landmarks: landmarks.stats, trees: trees.stats, water: water.stats, props: props.stats, wildlife: wildlife.stats, spiritRock: SPIRIT_ROCK_POS, pins: LANDMARK_PINS };
  installDebug({ renderer, frame, player, heightAt, info, spiritRock, audio, ui, fastTravel });
  ui.setMode('title');
  console.info('toolkit: built', info);

  let last = performance.now();
  renderer.setAnimationLoop(t => { frame(Math.max(0, Math.min(0.1, (t - last) / 1000))); last = t; });
  clearTimeout(slow);
  bar(1, '');
  $('loading').classList.add('done');
}

main().catch(e => { console.error(e); if (!$('loading').classList.contains('error')) fail(`Something went wrong: ${e.message}`); });

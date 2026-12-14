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
import { LANDMARKS, buildLandmarks } from './landmarks/index.js';
import { toPts, inside, area } from './geom.js';
import { createTouchControls } from './touch.js';
import { createSpiritRock, SPIRIT_ROCK_POS } from './spirit-rock.js';
import { createAudio } from './audio.js';

const $ = id => document.getElementById(id);
const bar = (p, text) => { $('bar').style.transform = `scaleX(${p})`; if (text) $('status').textContent = text; };
const tick = () => new Promise(r => setTimeout(r, 0)); // let the bar paint between build stages
const fail = msg => { $('status').textContent = msg; $('loading').classList.add('error'); throw new Error(msg); };

async function load(name) { // streamed, so the bar moves while the file downloads
  const res = await fetch(`data/${encodeURIComponent(name)}.json`).catch(() => null);
  if (!res || !res.ok) fail(`Could not load data/${name}.json. Run tools/fetch_campus.py first (see README).`);
  const total = +res.headers.get('Content-Length') || 0, reader = res.body.getReader(), parts = [];
  for (let got = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    if (total) bar(0.4 * got / total);
  }
  return JSON.parse(await new Blob(parts).text());
}

async function main() {
  const canvas = $('view');
  if (!canvas.getContext('webgl2')) fail('This needs WebGL 2. Try a recent Chrome, Firefox or Safari.');
  const name = new URLSearchParams(location.search).get('data') || 'uncw';
  bar(0.02, `Loading ${name}`);
  const data = await load(name);
  const credits = data.credits || [];
  $('credit').textContent = [
    ...(credits.some(c => c.includes('OpenStreetMap')) ? [] : ['© OpenStreetMap contributors']),
    ...credits,
    ...(credits.some(c => c.includes('stanfordsimulator.com')) ? [] : ['Built with Campus Toolkit (stanfordsimulator.com)']),
  ].join(' · ');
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

  bar(0.8, 'Trees and sky'); await tick();
  const trees = buildTrees(data, heightAt, buildings, ground);
  const sky = buildSky();
  scene.add(trees.group, sky.mesh);

  const HINT_WALK = 'Click to look · WASD to walk · Shift to run · Space to jump · B to longboard';
  const HINT_BOARD = 'Longboarding · W/A/S/D carve · Shift kick-push · Space ollie · B dismount';
  const audio = createAudio();
  const unlockAudio = () => audio.unlock();
  addEventListener('pointerdown', unlockAudio, { once: true });
  addEventListener('keydown', unlockAudio, { once: true });

  let player, spiritRock;
  const touch = createTouchControls({
    onJump: () => player?.jump(),
    onToggleBoard: () => player?.toggleBoard(),
    onInteract: () => spiritRock?.interact(),
    onToggleMap: () => {},
  });
  player = createPlayer({
    camera, dom: canvas, heightAt, buildings, touch,
    onBoardChange: riding => {
      $('hint').textContent = riding ? HINT_BOARD : HINT_WALK;
      touch.setBoarding(riding);
    },
  });
  scene.add(player.rig);
  spiritRock = createSpiritRock({
    heightAt,
    onProximityChange: near => touch.setInteractVisible(near),
    onModalToggle: open => player.setInputEnabled(!open),
  });
  scene.add(spiritRock.group);
  addEventListener('keydown', e => {
    if (e.code === 'KeyE' && !e.repeat && !spiritRock.isOpen()) spiritRock.interact();
  });
  // spawn on Chancellor's Walk near (-152.9, -38.9), facing northeast toward Campus Commons (-122.6, -62.9)
  const spawnX = -152.9, spawnZ = -38.9, spawnYaw = Math.atan2(-(-122.6 - spawnX), -(-62.9 - spawnZ));
  for (let k = 0, a = 0; k < 400; k++, a += 0.7) {
    const r = k * 0.8, x = spawnX + Math.cos(a) * r, z = spawnZ + Math.sin(a) * r;
    if (!buildings.grid.at(x, z).some(b => inside(b.rings, x, z))) { player.go(x, z, spawnYaw); break; }
  }
  touch.setVisible(true);

  // place names: the smallest named area under the player, at most 4 times a second
  const named = data.areas.filter(a => a.name).map(a => ({ name: a.name, rings: a.rings.map(toPts) })).map(a => ({ ...a, size: Math.abs(area(a.rings[0])) })).sort((a, b) => a.size - b.size);
  let placeAt = 0;
  const place = t => {
    if (t - placeAt < 250) return; placeAt = t;
    const p = player.pos, b = buildings.grid.at(p.x, p.z).find(b => b.name && inside(b.rings, p.x, p.z));
    $('place').textContent = b?.name || named.find(a => inside(a.rings, p.x, p.z))?.name || '';
  };

  const resize = () => {
    const w = innerWidth || 1280, h = innerHeight || 800; // a hidden pane can report 0x0
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();

  let prevX = player.pos.x, prevZ = player.pos.z;
  const frame = dt => {
    player.update(dt);
    const dx = player.pos.x - prevX, dz = player.pos.z - prevZ;
    prevX = player.pos.x; prevZ = player.pos.z;
    const speed = Math.hypot(dx, dz) / Math.max(dt, 1e-4);
    spiritRock.update(player.pos);
    audio.update({ dt, speed, phase: player.state.phase, ground: player.state.ground, riding: player.riding });
    const fc = window.toolkit?.freeCam; // debug: a free camera { pos: [x, y, z], at: [x, y, z] }
    if (fc) { camera.position.set(...fc.pos); camera.lookAt(...fc.at); }
    sky.update(camera.position); trees.update(camera.position);
    place(performance.now());
    renderer.render(scene, camera);
  };
  const info = { name, buildings: buildings.stats, landmarks: landmarks.stats, trees: trees.stats, spiritRock: SPIRIT_ROCK_POS };
  installDebug({ renderer, frame, player, heightAt, info, spiritRock, audio });
  console.info('toolkit: built', info);

  let last = performance.now();
  renderer.setAnimationLoop(t => { frame(Math.min(0.1, (t - last) / 1000)); last = t; });
  clearTimeout(slow);
  bar(1, '');
  $('loading').classList.add('done');
}

main().catch(e => { console.error(e); if (!$('loading').classList.contains('error')) fail(`Something went wrong: ${e.message}`); });

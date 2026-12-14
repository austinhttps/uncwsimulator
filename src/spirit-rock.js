// spirit-rock.js: Interactive paintable Spirit Rock on Chancellor's Walk.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, LIGHT, FOG, solidMaterial, paint } from './look.js';

export const SPIRIT_ROCK_POS = { x: -148.5, z: -34.0 };

const PROXIMITY_THRESHOLD = 5.5;
const STORAGE_KEY = 'cw_spirit_rock_v1';
const DEFAULT_STATE = { color: '#006666', text: 'GO SEAHAWKS!' };
const STYLE_ID = 'uncw-spirit-rock-styles';

const PRESET_SWATCHES = [
  { name: 'UNCW Teal', hex: '#006666' },
  { name: 'Seahawk Gold', hex: '#d4a22a' },
  { name: 'Coastal Navy', hex: '#0f2e47' },
  { name: 'Chalk White', hex: '#f3efe6' },
];

function sanitizeColor(color, fallback = DEFAULT_STATE.color) {
  if (typeof color !== 'string') return fallback;
  const trimmed = color.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function sanitizeText(text, fallback = DEFAULT_STATE.text) {
  if (typeof text !== 'string') return fallback;
  return text.slice(0, 24);
}

function loadState() {
  try {
    if (typeof localStorage === 'undefined') return { ...DEFAULT_STATE };
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STATE };
    return {
      color: sanitizeColor(parsed.color),
      text: sanitizeText(parsed.text),
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function saveState(state) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
}

function hexLuminance(hex) {
  const clean = sanitizeColor(hex).slice(1);
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function shiftHex(hex, amount) {
  const clean = sanitizeColor(hex).slice(1);
  const clamp = v => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(parseInt(clean.slice(0, 2), 16) + amount);
  const g = clamp(parseInt(clean.slice(2, 4), 16) + amount);
  const b = clamp(parseInt(clean.slice(4, 6), 16) + amount);
  return `rgb(${r}, ${g}, ${b})`;
}

// Deterministic 0..1 hash for canvas paint variation.
function seededRand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawRockCanvas(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  const base = sanitizeColor(state.color);

  // Base coat
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Subtle sprayed / brushed paint variation (deterministic)
  const rand = seededRand(0x51a7c0de);
  const lighter = shiftHex(base, 18);
  const darker = shiftHex(base, -22);

  for (let i = 0; i < 65; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const rx = 14 + rand() * 44;
    const ry = 6 + rand() * 18;
    ctx.save();
    ctx.globalAlpha = 0.06 + rand() * 0.09;
    ctx.fillStyle = rand() > 0.45 ? lighter : darker;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Fine spray speckles
  for (let i = 0; i < 220; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = 0.6 + rand() * 1.8;
    ctx.save();
    ctx.globalAlpha = 0.08 + rand() * 0.12;
    ctx.fillStyle = rand() > 0.5 ? lighter : darker;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle base-of-rock darkening
  const grad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0.24)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  // Crisp centered stenciled message
  const msg = sanitizeText(state.text).trim();
  if (!msg) return;

  const isLightBg = hexLuminance(base) > 0.44;
  const ink = isLightBg ? '#132229' : '#f4efe6';
  const outline = isLightBg ? 'rgba(244, 239, 230, 0.45)' : 'rgba(8, 22, 26, 0.55)';

  // Split into two balanced lines if long and has a space, otherwise single line
  let lines = [msg];
  if (msg.length > 13 && msg.includes(' ')) {
    const mid = Math.floor(msg.length / 2);
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < msg.length; i++) {
      if (msg[i] === ' ' && Math.abs(i - mid) < bestDist) {
        bestDist = Math.abs(i - mid);
        bestIdx = i;
      }
    }
    if (bestIdx > 0 && bestIdx < msg.length - 1) {
      lines = [msg.slice(0, bestIdx), msg.slice(bestIdx + 1)];
    }
  }

  const maxLineWidth = 195;
  let fontSize = lines.length > 1 ? 26 : 30;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  while (fontSize > 13) {
    ctx.font = `900 ${fontSize}px "Arial Black", "Impact", system-ui, sans-serif`;
    const widest = Math.max(...lines.map(line => ctx.measureText(line).width));
    if (widest <= maxLineWidth) break;
    fontSize -= 1;
  }

  const lineHeight = fontSize * 1.15;
  const startY = h * 0.50 - ((lines.length - 1) * lineHeight) / 2;

  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(2, fontSize * 0.12);
  ctx.strokeStyle = outline;
  ctx.fillStyle = ink;

  lines.forEach((line, idx) => {
    const y = startY + idx * lineHeight;
    ctx.strokeText(line, w * 0.5, y);
    ctx.fillText(line, w * 0.5, y);
  });
}

function buildBoulderGeometry() {
  const baseGeo = new THREE.IcosahedronGeometry(0.95, 2);
  const geo = baseGeo.index ? baseGeo.toNonIndexed() : baseGeo;
  if (baseGeo.index) baseGeo.dispose();

  const pos = geo.attributes.position;
  const v = new THREE.Vector3();

  // First pass: deterministic position-based organic displacement + scale to ~1.7w x 1.35h x 1.3d
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const nx = v.x / 0.95;
    const ny = v.y / 0.95;
    const nz = v.z / 0.95;

    // Deterministic organic boulder lobes (purely a function of unit direction so shared vertices stay welded)
    const disp =
      1.0 +
      0.11 * Math.sin(nx * 3.1 + ny * 2.3) +
      0.08 * Math.cos(nz * 3.7 - nx * 1.9) +
      0.05 * Math.sin(ny * 5.2 + nz * 4.1);

    v.multiplyScalar(disp);

    // Proportions: ~1.7 m wide (X), ~1.35 m tall (Y), ~1.3 m deep (Z)
    v.x *= 0.90;
    v.y *= 0.78;
    v.z *= 0.69;

    // Flattish base
    if (v.y < -0.38) {
      v.y = -0.38 + (v.y + 0.38) * 0.25;
    }

    pos.setXYZ(i, v.x, v.y, v.z);
    if (v.y < minY) minY = v.y;
    if (v.y > maxY) maxY = v.y;
  }

  // Shift so the boulder rests cleanly at y = 0.02 (slightly seated into the apron)
  const liftY = -minY + 0.02;
  const spanY = Math.max(0.01, maxY - minY);
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, pos.getY(i) + liftY);
  }
  pos.needsUpdate = true;

  // Assign seam-free cylindrical UVs centered on +Z front face (u = 0.5)
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 3) {
    const triU = [0, 0, 0];
    const triV = [0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const x = pos.getX(i + k);
      const y = pos.getY(i + k);
      const z = pos.getZ(i + k);
      triU[k] = 0.5 + Math.atan2(x, z) / (2 * Math.PI);
      triV[k] = THREE.MathUtils.clamp((y - 0.02) / spanY, 0.04, 0.96);
    }
    // Fix triangles crossing the back u = 0 / 1 seam
    const minU = Math.min(triU[0], triU[1], triU[2]);
    const maxU = Math.max(triU[0], triU[1], triU[2]);
    if (maxU - minU > 0.5) {
      for (let k = 0; k < 3; k++) {
        if (triU[k] < 0.5) triU[k] += 1.0;
      }
    }
    for (let k = 0; k < 3; k++) {
      uvs[(i + k) * 2] = triU[k];
      uvs[(i + k) * 2 + 1] = triV[k];
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.computeVertexNormals();
  return geo;
}

function buildApronGeometry() {
  const parts = [];
  const prep = (raw, hex) => {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (raw.index) raw.dispose();
    g.deleteAttribute('uv');
    g.computeVertexNormals();
    paint(g, hex);
    parts.push(g);
  };

  // Low dark mulch bed
  const mulch = new THREE.CylinderGeometry(1.32, 1.46, 0.08, 16);
  mulch.translate(0, 0.04, 0);
  prep(mulch, '#3a2f28');

  // Faceted stone edging ring
  const stoneCount = 14;
  const rand = seededRand(0x414f52);
  for (let i = 0; i < stoneCount; i++) {
    const angle = (i / stoneCount) * Math.PI * 2;
    const radius = 1.38 + (rand() - 0.5) * 0.06;
    const stone = new THREE.DodecahedronGeometry(0.18 + rand() * 0.05, 0);
    stone.scale(1.15, 0.48, 0.9);
    stone.rotateY(angle + (rand() - 0.5) * 0.4);
    stone.translate(Math.cos(angle) * radius, 0.06, Math.sin(angle) * radius);
    prep(stone, i % 2 === 0 ? '#5b5a55' : '#4d4c48');
  }

  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .uncw-rock-prompt {
      position: fixed;
      left: 50%;
      bottom: 64px;
      transform: translateX(-50%) translateY(6px);
      z-index: 25;
      pointer-events: none;
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(10, 46, 52, 0.86);
      border: 1px solid rgba(212, 162, 42, 0.45);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      color: #f4efe6;
      font: 500 13px/1.3 'DM Sans', system-ui, -apple-system, sans-serif;
      letter-spacing: 0.02em;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
      opacity: 0;
      transition: opacity 0.16s ease, transform 0.16s ease;
      white-space: nowrap;
    }
    .uncw-rock-prompt.visible {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
    .uncw-rock-backdrop {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
      background: rgba(5, 22, 26, 0.45);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
    }
    .uncw-rock-backdrop.open {
      display: flex;
    }
    .uncw-rock-modal {
      width: 100%;
      max-width: 340px;
      padding: 18px 20px;
      border-radius: 14px;
      background: rgba(10, 46, 52, 0.90);
      border: 1.5px solid rgba(212, 162, 42, 0.55);
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      color: #f4efe6;
      box-sizing: border-box;
    }
    .uncw-rock-title {
      margin: 0 0 4px;
      font-size: 16px;
      font-weight: 700;
      color: #f4efe6;
      letter-spacing: 0.01em;
    }
    .uncw-rock-sub {
      margin: 0 0 14px;
      font-size: 12px;
      color: rgba(244, 239, 230, 0.72);
    }
    .uncw-rock-label {
      display: block;
      margin: 0 0 6px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #d4a22a;
    }
    .uncw-rock-swatches {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
    }
    .uncw-rock-swatch {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 2px solid rgba(244, 239, 230, 0.35);
      cursor: pointer;
      padding: 0;
      transition: transform 0.12s ease, border-color 0.12s ease;
    }
    .uncw-rock-swatch:hover {
      transform: scale(1.08);
    }
    .uncw-rock-swatch.active {
      border-color: #d4a22a;
      box-shadow: 0 0 0 2px rgba(212, 162, 42, 0.45);
      transform: scale(1.08);
    }
    .uncw-rock-color-input {
      width: 34px;
      height: 28px;
      padding: 0;
      border: 1.5px solid rgba(244, 239, 230, 0.35);
      border-radius: 6px;
      background: transparent;
      cursor: pointer;
    }
    .uncw-rock-text-input {
      width: 100%;
      box-sizing: border-box;
      padding: 9px 11px;
      margin-bottom: 16px;
      border-radius: 8px;
      border: 1.5px solid rgba(244, 239, 230, 0.28);
      background: rgba(5, 24, 28, 0.65);
      color: #f4efe6;
      font: 600 14px/1.3 'DM Sans', system-ui, sans-serif;
      outline: none;
    }
    .uncw-rock-text-input:focus {
      border-color: #d4a22a;
    }
    .uncw-rock-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .uncw-rock-btn {
      padding: 8px 15px;
      border-radius: 8px;
      font: 600 13px/1.2 'DM Sans', system-ui, sans-serif;
      cursor: pointer;
      border: 1px solid transparent;
      transition: background 0.12s ease, transform 0.1s ease;
    }
    .uncw-rock-btn:active {
      transform: scale(0.97);
    }
    .uncw-rock-btn-close {
      background: rgba(244, 239, 230, 0.10);
      border-color: rgba(244, 239, 230, 0.24);
      color: #f4efe6;
    }
    .uncw-rock-btn-close:hover {
      background: rgba(244, 239, 230, 0.18);
    }
    .uncw-rock-btn-paint {
      background: #d4a22a;
      color: #0a2e34;
    }
    .uncw-rock-btn-paint:hover {
      background: #e2b23b;
    }
  `;
  document.head.appendChild(style);
}

export function createSpiritRock({ heightAt, apiBase = '', onProximityChange, onModalToggle } = {}) {
  let state = loadState();
  let updatedAt = 0;
  let near = false;
  let open = false;

  // 3D Group
  const group = new THREE.Group();
  group.name = 'spirit-rock';
  const groundY = typeof heightAt === 'function' ? heightAt(SPIRIT_ROCK_POS.x, SPIRIT_ROCK_POS.z) : 0;
  group.position.set(SPIRIT_ROCK_POS.x, groundY, SPIRIT_ROCK_POS.z);

  // CanvasTexture (512x256)
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  drawRockCanvas(canvas, state);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;

  // Boulder mesh with twoTone + fog ShaderMaterial
  const rockGeo = buildBoulderGeometry();
  const rockMat = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uMap: { value: texture },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      varying vec3 vN, vWorld;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vN, vWorld;
      void main() {
        vec3 texColor = texture2D(uMap, vUv).rgb;
        vec3 n = normalize(vN);
        gl_FragColor = vec4(fog(twoTone(texColor, n, sampleShadow(vWorld, n)), vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const rockMesh = new THREE.Mesh(rockGeo, rockMat);
  rockMesh.name = 'spirit-rock-boulder';
  group.add(rockMesh);

  // Low dark mulch/stone apron ring
  const apronGeo = buildApronGeometry();
  const apronMesh = new THREE.Mesh(apronGeo, solidMaterial());
  apronMesh.name = 'spirit-rock-apron';
  group.add(apronMesh);

  // DOM UI
  let promptEl = null;
  let backdropEl = null;
  let subEl = null;
  let statusEl = null;
  let colorInputEl = null;
  let textInputEl = null;
  let swatchEls = [];
  let activeColor = state.color;

  function formatAgo(ts) {
    if (!ts) return "Chancellor's Walk · Live Shared Rock";
    const mins = Math.max(0, Math.floor((Date.now() - ts) / 60000));
    if (mins < 1) return "Chancellor's Walk · Painted just now";
    if (mins < 60) return `Chancellor's Walk · Painted ${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    return `Chancellor's Walk · Painted ${hrs}h ago`;
  }

  function applyRemoteState(remote) {
    if (!remote || !remote.color) return;
    updatedAt = Number(remote.updatedAt) || 0;
    paintRock(remote.color, remote.text ?? '');
    if (subEl) subEl.textContent = formatAgo(updatedAt);
  }

  if (apiBase && typeof fetch === 'function') {
    fetch(`${apiBase}/api/rock`)
      .then(r => (r.ok ? r.json() : null))
      .then(data => { if (data?.color) applyRemoteState(data); })
      .catch(() => {});
  }

  function syncPrompt() {
    if (!promptEl) return;
    promptEl.classList.toggle('visible', near && !open);
  }

  function syncSwatches(hex) {
    activeColor = sanitizeColor(hex, activeColor);
    if (colorInputEl) colorInputEl.value = activeColor;
    for (const el of swatchEls) {
      el.classList.toggle('active', el.dataset.color === activeColor);
    }
  }

  function paintRock(colorOrOpts, maybeText) {
    let nextColor = colorOrOpts;
    let nextText = maybeText;
    if (colorOrOpts && typeof colorOrOpts === 'object') {
      nextColor = colorOrOpts.color;
      nextText = colorOrOpts.text;
    }
    state = {
      color: sanitizeColor(nextColor, state.color),
      text: sanitizeText(nextText, state.text),
    };
    drawRockCanvas(canvas, state);
    texture.needsUpdate = true;
    saveState(state);
    if (open) syncSwatches(state.color);
    return { ...state };
  }

  function openPainter() {
    if (open) return;
    open = true;
    syncPrompt();
    if (backdropEl) {
      syncSwatches(state.color);
      if (textInputEl) textInputEl.value = state.text;
      if (subEl) subEl.textContent = apiBase ? formatAgo(updatedAt) : "Chancellor's Walk · Custom Coat & Stencil";
      if (statusEl) statusEl.textContent = '';
      backdropEl.classList.add('open');
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      requestAnimationFrame(() => textInputEl?.focus());
    }
    onModalToggle?.(true);
  }

  function closePainter() {
    if (!open) return;
    open = false;
    if (backdropEl) backdropEl.classList.remove('open');
    syncPrompt();
    onModalToggle?.(false);
  }

  function interact() {
    if (near && !open) {
      openPainter();
    }
  }

  function update(playerPos) {
    if (!playerPos) return near;
    const dist = Math.hypot(playerPos.x - SPIRIT_ROCK_POS.x, playerPos.z - SPIRIT_ROCK_POS.z);
    const nextNear = dist <= PROXIMITY_THRESHOLD;
    if (nextNear !== near) {
      near = nextNear;
      syncPrompt();
      onProximityChange?.(near);
    }
    return near;
  }

  if (typeof document !== 'undefined') {
    injectStyles();

    promptEl = document.createElement('div');
    promptEl.className = 'uncw-rock-prompt';
    promptEl.textContent = 'Press E to paint the Spirit Rock';
    document.body.appendChild(promptEl);

    backdropEl = document.createElement('div');
    backdropEl.className = 'uncw-rock-backdrop';
    backdropEl.innerHTML = `
      <div class="uncw-rock-modal" role="dialog" aria-modal="true" aria-label="Paint the Spirit Rock">
        <h2 class="uncw-rock-title">Paint the Spirit Rock</h2>
        <p class="uncw-rock-sub">Chancellor's Walk · Custom Coat &amp; Stencil</p>
        <span class="uncw-rock-label">Base Coat</span>
        <div class="uncw-rock-swatches"></div>
        <label class="uncw-rock-label" for="uncw-rock-message">Message (max 24 chars)</label>
        <input id="uncw-rock-message" class="uncw-rock-text-input" type="text" maxlength="24" placeholder="GO SEAHAWKS!" />
        <div class="uncw-rock-status" style="min-height:16px;font-size:12px;color:#f6b8a8;margin-top:6px;"></div>
        <div class="uncw-rock-actions">
          <button type="button" class="uncw-rock-btn uncw-rock-btn-close">Close (Esc)</button>
          <button type="button" class="uncw-rock-btn uncw-rock-btn-paint">Paint</button>
        </div>
      </div>
    `;
    document.body.appendChild(backdropEl);

    const swatchesWrap = backdropEl.querySelector('.uncw-rock-swatches');
    swatchEls = PRESET_SWATCHES.map(sw => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'uncw-rock-swatch';
      btn.dataset.color = sw.hex;
      btn.title = sw.name;
      btn.setAttribute('aria-label', sw.name);
      btn.style.background = sw.hex;
      btn.addEventListener('click', () => syncSwatches(sw.hex));
      swatchesWrap.appendChild(btn);
      return btn;
    });

    colorInputEl = document.createElement('input');
    colorInputEl.type = 'color';
    colorInputEl.className = 'uncw-rock-color-input';
    colorInputEl.title = 'Custom color';
    colorInputEl.setAttribute('aria-label', 'Custom color');
    colorInputEl.addEventListener('input', e => syncSwatches(e.target.value));
    swatchesWrap.appendChild(colorInputEl);

    subEl = backdropEl.querySelector('.uncw-rock-sub');
    statusEl = backdropEl.querySelector('.uncw-rock-status');
    textInputEl = backdropEl.querySelector('#uncw-rock-message');
    const closeBtn = backdropEl.querySelector('.uncw-rock-btn-close');
    const paintBtn = backdropEl.querySelector('.uncw-rock-btn-paint');

    const applyAndClose = async () => {
      const nextColor = activeColor;
      const nextText = textInputEl.value;
      if (apiBase && typeof fetch === 'function') {
        paintBtn.disabled = true;
        if (statusEl) statusEl.textContent = '';
        try {
          const res = await fetch(`${apiBase}/api/rock`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ color: nextColor, text: nextText }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            if (statusEl) statusEl.textContent = data.error || 'Could not save paint job.';
            paintBtn.disabled = false;
            return;
          }
          if (data.rock) applyRemoteState(data.rock);
          else paintRock(nextColor, nextText);
          paintBtn.disabled = false;
          closePainter();
          return;
        } catch {
          paintBtn.disabled = false;
        }
      }
      paintRock(nextColor, nextText);
      closePainter();
    };

    // Stop keyboard propagation while typing in the input
    for (const evt of ['keydown', 'keyup', 'keypress']) {
      textInputEl.addEventListener(evt, e => {
        if (evt === 'keydown' && e.key === 'Escape') {
          e.stopPropagation();
          e.preventDefault();
          closePainter();
          return;
        }
        if (evt === 'keydown' && e.key === 'Enter') {
          e.stopPropagation();
          e.preventDefault();
          applyAndClose();
          return;
        }
        e.stopPropagation();
      });
    }

    paintBtn.addEventListener('click', applyAndClose);
    closeBtn.addEventListener('click', closePainter);
    backdropEl.addEventListener('click', e => {
      if (e.target === backdropEl) closePainter();
    });

    window.addEventListener('keydown', e => {
      if (!open) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closePainter();
      }
    });
  }

  return {
    group,
    pos: SPIRIT_ROCK_POS,
    update,
    interact,
    openPainter,
    closePainter,
    isOpen: () => open,
    paintRock,
    applyRemoteState,
    getState: () => ({ ...state }),
  };
}

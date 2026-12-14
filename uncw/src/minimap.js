// minimap.js: Pre-painted corner minimap and M full-campus fast-travel map.
import { palette } from './look.js';
import { toPts } from './geom.js';

const MAP_SIZE = 1024;
const CORNER_SIZE = 150;
const CORNER_VIEW_METERS = 210;
const STYLE_ID = 'uncw-minimap-styles';
const AREA_ORDER = ['grass', 'park', 'wood', 'pitch', 'paving', 'water'];
const PATH_ORDER = ['road', 'path', 'steps'];

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .uncw-minimap-wrap {
      position: fixed;
      top: calc(14px + env(safe-area-inset-top, 0px));
      right: calc(14px + env(safe-area-inset-right, 0px));
      z-index: 25;
      width: ${CORNER_SIZE}px;
      height: ${CORNER_SIZE}px;
      padding: 0;
      border-radius: 18px;
      border: 1.5px solid rgba(212, 162, 42, 0.58);
      background: rgba(10, 46, 52, 0.84);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
      overflow: hidden;
      cursor: pointer;
      transition: transform 0.16s ease, border-color 0.16s ease, opacity 0.2s ease;
      font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
    }
    .uncw-minimap-wrap:hover {
      border-color: #d4a22a;
      transform: translateY(-1px);
    }
    .uncw-minimap-wrap.is-hidden {
      opacity: 0;
      pointer-events: none;
    }
    .uncw-minimap-canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
    .uncw-minimap-badge {
      position: absolute;
      right: 7px;
      bottom: 7px;
      padding: 2px 6px;
      border-radius: 999px;
      background: rgba(10, 46, 52, 0.86);
      border: 1px solid rgba(212, 162, 42, 0.5);
      color: #f4efe6;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.06em;
      pointer-events: none;
    }

    .uncw-map-modal {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: none;
      align-items: center;
      justify-content: center;
      padding: calc(16px + env(safe-area-inset-top, 0px)) calc(16px + env(safe-area-inset-right, 0px)) calc(16px + env(safe-area-inset-bottom, 0px)) calc(16px + env(safe-area-inset-left, 0px));
      background: rgba(5, 22, 26, 0.72);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
      color: #f4efe6;
    }
    .uncw-map-modal.is-open {
      display: flex;
    }
    .uncw-map-card {
      width: min(92vw, 720px);
      max-height: 92vh;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 16px;
      border-radius: 16px;
      background: rgba(10, 46, 52, 0.84);
      border: 1px solid rgba(212, 162, 42, 0.45);
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.55);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-sizing: border-box;
    }
    .uncw-map-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .uncw-map-title {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      letter-spacing: 0.04em;
      color: #f4efe6;
    }
    .uncw-map-sub {
      margin: 2px 0 0;
      font-size: 12px;
      color: rgba(244, 239, 230, 0.72);
    }
    .uncw-map-close {
      appearance: none;
      border: 1px solid rgba(244, 239, 230, 0.25);
      background: rgba(244, 239, 230, 0.08);
      color: #f4efe6;
      border-radius: 999px;
      padding: 6px 12px;
      font: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .uncw-map-close:hover {
      background: rgba(212, 162, 42, 0.22);
      border-color: #d4a22a;
    }
    .uncw-map-stage {
      position: relative;
      width: min(100%, 66vh, 660px);
      aspect-ratio: 1 / 1;
      margin: 0 auto;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid rgba(244, 239, 230, 0.18);
      background: rgba(6, 28, 32, 0.9);
    }
    .uncw-map-full-canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
    .uncw-map-north {
      position: absolute;
      top: 10px;
      right: 10px;
      width: 26px;
      height: 26px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      background: rgba(10, 46, 52, 0.86);
      border: 1px solid rgba(212, 162, 42, 0.55);
      color: #d4a22a;
      font-size: 11px;
      font-weight: 700;
      pointer-events: none;
    }
    .uncw-map-player {
      position: absolute;
      width: 12px;
      height: 12px;
      margin-left: -6px;
      margin-top: -6px;
      border-radius: 50%;
      background: #d4a22a;
      border: 2px solid #f4efe6;
      box-shadow: 0 0 0 4px rgba(212, 162, 42, 0.35), 0 2px 8px rgba(0, 0, 0, 0.5);
      pointer-events: none;
      z-index: 3;
    }
    .uncw-map-pin {
      position: absolute;
      transform: translate(-50%, -50%);
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 3px 8px 3px 6px;
      border-radius: 999px;
      border: 1px solid rgba(212, 162, 42, 0.72);
      background: rgba(10, 46, 52, 0.9);
      color: #f4efe6;
      font: inherit;
      font-size: 11px;
      font-weight: 600;
      line-height: 1.15;
      white-space: nowrap;
      cursor: pointer;
      box-shadow: 0 3px 10px rgba(0, 0, 0, 0.42);
      transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease;
      z-index: 2;
    }
    .uncw-map-pin:hover,
    .uncw-map-pin:focus-visible {
      transform: translate(-50%, -54%) scale(1.06);
      background: rgba(0, 102, 102, 0.96);
      border-color: #f4efe6;
      outline: none;
      z-index: 4;
    }
    .uncw-map-pin-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #d4a22a;
      flex-shrink: 0;
    }
  `;
  document.head.appendChild(style);
}

function renderCampusOffscreen(data, field) {
  const offscreen = document.createElement('canvas');
  offscreen.width = MAP_SIZE;
  offscreen.height = MAP_SIZE;
  const ctx = offscreen.getContext('2d');

  const W = field?.W || 1600;
  const D = field?.D || 1600;
  const x0 = field?.x0 ?? -W * 0.5;
  const z0 = field?.z0 ?? -D * 0.5;
  const scale = MAP_SIZE / Math.max(W, D);
  const offX = (MAP_SIZE - W * scale) * 0.5;
  const offZ = (MAP_SIZE - D * scale) * 0.5;

  const toX = x => offX + (x - x0) * scale;
  const toZ = z => offZ + (z - z0) * scale;

  ctx.fillStyle = palette.ground;
  ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

  const traceRings = rings => {
    for (const flat of rings) {
      const pts = toPts(flat);
      if (pts.length < 3) continue;
      ctx.moveTo(toX(pts[0][0]), toZ(pts[0][1]));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(toX(pts[i][0]), toZ(pts[i][1]));
      }
      ctx.closePath();
    }
  };

  const areas = data?.areas || [];
  for (const kind of AREA_ORDER) {
    ctx.fillStyle = palette[kind] || palette.ground;
    for (const area of areas) {
      if (area.k !== kind || !area.rings?.length) continue;
      ctx.beginPath();
      traceRings(area.rings);
      ctx.fill('evenodd');
    }
  }

  const paths = data?.paths || [];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const kind of PATH_ORDER) {
    ctx.strokeStyle = palette[kind] || palette.path;
    for (const path of paths) {
      if (path.k !== kind) continue;
      const pts = toPts(path.p || []);
      if (pts.length < 2) continue;
      ctx.lineWidth = Math.max(1.2, (path.w || 2.5) * scale);
      ctx.beginPath();
      ctx.moveTo(toX(pts[0][0]), toZ(pts[0][1]));
      for (let i = 1; i < pts.length; i++) {
        ctx.lineTo(toX(pts[i][0]), toZ(pts[i][1]));
      }
      ctx.stroke();
    }
  }

  const buildings = data?.buildings || [];
  ctx.fillStyle = palette.wall;
  ctx.strokeStyle = palette.base;
  ctx.lineWidth = 0.85;
  for (const b of buildings) {
    if (!b.rings?.length) continue;
    ctx.beginPath();
    traceRings(b.rings);
    ctx.fill('evenodd');
    ctx.stroke();
  }

  return { offscreen, scale, offX, offZ, x0, z0 };
}

export function createMinimap({ data, field, pins = [], onFastTravel = null, onModalToggle = null } = {}) {
  injectStyles();

  const { offscreen, scale, offX, offZ, x0, z0 } = renderCampusOffscreen(data, field);
  const pxPerMeter = CORNER_SIZE / CORNER_VIEW_METERS;
  const cornerDrawScale = pxPerMeter / scale;
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;

  // Corner minimap DOM
  const wrap = document.createElement('button');
  wrap.type = 'button';
  wrap.className = 'uncw-minimap-wrap';
  wrap.title = 'Open Campus Map (M)';
  wrap.setAttribute('aria-label', 'Open Campus Map');

  const cornerCanvas = document.createElement('canvas');
  cornerCanvas.className = 'uncw-minimap-canvas';
  cornerCanvas.width = Math.round(CORNER_SIZE * dpr);
  cornerCanvas.height = Math.round(CORNER_SIZE * dpr);
  const cornerCtx = cornerCanvas.getContext('2d');

  const badge = document.createElement('span');
  badge.className = 'uncw-minimap-badge';
  badge.textContent = 'M';

  wrap.append(cornerCanvas, badge);
  document.body.appendChild(wrap);

  // Full-campus map modal DOM
  const modal = document.createElement('div');
  modal.className = 'uncw-map-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'UNCW Campus Map');

  const card = document.createElement('div');
  card.className = 'uncw-map-card';

  const header = document.createElement('div');
  header.className = 'uncw-map-header';

  const titleWrap = document.createElement('div');
  const title = document.createElement('h2');
  title.className = 'uncw-map-title';
  title.textContent = 'UNCW Campus Map';
  const sub = document.createElement('p');
  sub.className = 'uncw-map-sub';
  sub.textContent = 'Click any landmark pin to fast-travel';
  titleWrap.append(title, sub);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'uncw-map-close';
  closeBtn.textContent = 'Close (M)';
  header.append(titleWrap, closeBtn);

  const stage = document.createElement('div');
  stage.className = 'uncw-map-stage';

  const fullCanvas = document.createElement('canvas');
  fullCanvas.className = 'uncw-map-full-canvas';
  fullCanvas.width = MAP_SIZE;
  fullCanvas.height = MAP_SIZE;
  fullCanvas.getContext('2d').drawImage(offscreen, 0, 0);

  const north = document.createElement('div');
  north.className = 'uncw-map-north';
  north.textContent = 'N';

  const playerDot = document.createElement('div');
  playerDot.className = 'uncw-map-player';
  playerDot.title = 'Your Position';

  stage.append(fullCanvas, north, playerDot);

  for (const pin of pins) {
    const px = ((offX + (pin.x - x0) * scale) / MAP_SIZE) * 100;
    const pz = ((offZ + (pin.z - z0) * scale) / MAP_SIZE) * 100;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'uncw-map-pin';
    btn.style.left = `${Math.max(6, Math.min(94, px)).toFixed(2)}%`;
    btn.style.top = `${Math.max(5, Math.min(95, pz)).toFixed(2)}%`;
    btn.title = `Fast-travel to ${pin.name}`;

    const dot = document.createElement('span');
    dot.className = 'uncw-map-pin-dot';
    const label = document.createElement('span');
    label.textContent = pin.name;

    btn.append(dot, label);
    btn.addEventListener('click', () => {
      onFastTravel?.(pin);
      closeMap();
    });
    stage.appendChild(btn);
  }

  card.append(header, stage);
  modal.appendChild(card);
  document.body.appendChild(modal);

  let open = false;
  let hudVisible = true;
  let lastX = 0;
  let lastZ = 0;

  function syncModalPlayer(x, z) {
    const px = ((offX + (x - x0) * scale) / MAP_SIZE) * 100;
    const pz = ((offZ + (z - z0) * scale) / MAP_SIZE) * 100;
    playerDot.style.left = `${Math.max(0, Math.min(100, px)).toFixed(2)}%`;
    playerDot.style.top = `${Math.max(0, Math.min(100, pz)).toFixed(2)}%`;
  }

  function openMap() {
    if (open) return;
    open = true;
    syncModalPlayer(lastX, lastZ);
    modal.classList.add('is-open');
    onModalToggle?.(true);
  }

  function closeMap() {
    if (!open) return;
    open = false;
    modal.classList.remove('is-open');
    onModalToggle?.(false);
  }

  function toggleMap() {
    if (open) closeMap();
    else openMap();
  }

  function setHudVisible(visible) {
    hudVisible = Boolean(visible);
    wrap.classList.toggle('is-hidden', !hudVisible);
  }

  function update(pos, yaw = 0) {
    if (!pos) return;
    const px = pos.x;
    const pz = pos.z;
    lastX = px;
    lastZ = pz;

    const mapX = offX + (px - x0) * scale;
    const mapZ = offZ + (pz - z0) * scale;
    const half = CORNER_SIZE * 0.5;
    const heading = Number.isFinite(yaw) ? yaw : 0;

    cornerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cornerCtx.fillStyle = '#0a2e34';
    cornerCtx.fillRect(0, 0, CORNER_SIZE, CORNER_SIZE);

    cornerCtx.translate(half, half);
    cornerCtx.rotate(heading);
    cornerCtx.scale(cornerDrawScale, cornerDrawScale);
    cornerCtx.drawImage(offscreen, -mapX, -mapZ);

    // Gold directional heading arrow centered at player position
    cornerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cornerCtx.beginPath();
    cornerCtx.moveTo(half, half - 9);
    cornerCtx.lineTo(half + 6.5, half + 7);
    cornerCtx.lineTo(half, half + 3.5);
    cornerCtx.lineTo(half - 6.5, half + 7);
    cornerCtx.closePath();
    cornerCtx.fillStyle = '#d4a22a';
    cornerCtx.fill();
    cornerCtx.lineWidth = 1.5;
    cornerCtx.strokeStyle = '#f4efe6';
    cornerCtx.stroke();

    if (open) syncModalPlayer(px, pz);
  }

  wrap.addEventListener('click', () => openMap());
  closeBtn.addEventListener('click', () => closeMap());
  modal.addEventListener('click', e => {
    if (e.target === modal) closeMap();
  });

  if (typeof addEventListener === 'function') {
    addEventListener('keydown', e => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;
      if (e.code === 'KeyM' && !e.repeat) {
        if (!hudVisible && !open) return;
        e.preventDefault();
        toggleMap();
      } else if (e.code === 'Escape' && open) {
        e.preventDefault();
        closeMap();
      }
    });
  }

  return {
    update,
    toggleMap,
    openMap,
    closeMap,
    isOpen: () => open,
    setHudVisible,
  };
}

// photomode.js: Postcard Photo Mode (KeyP) — free camera orbit/pan/zoom, time/weather pills, and PNG postcard export.
import * as THREE from 'three';
import { TIME_PRESETS } from './look.js';
import { WEATHER_PRESETS } from './weather.js';

export function createPhotoMode({ camera, renderer, player, onToggle, onTimeChange, onWeatherChange }) {
  let active = false;
  let yaw = 0, pitch = -0.15, dist = 12;
  const target = new THREE.Vector3();
  const keys = new Set();
  let dragging = false, lastX = 0, lastY = 0;

  if (!document.getElementById('cw-photo-style')) {
    const style = document.createElement('style');
    style.id = 'cw-photo-style';
    style.textContent = `
      .cw-photo-bar {
        position: fixed;
        bottom: calc(18px + env(safe-area-inset-bottom));
        left: 50%;
        transform: translateX(-50%);
        z-index: 44;
        display: none;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 8px;
        max-width: calc(100vw - 24px);
        padding: 10px 14px;
        border-radius: 16px;
        background: rgba(10, 46, 52, 0.88);
        backdrop-filter: blur(12px);
        border: 1px solid rgba(244, 239, 230, 0.18);
        color: #f4efe6;
        font-family: 'DM Sans', system-ui, sans-serif;
      }
      .cw-photo-bar.open { display: flex; }
      .cw-photo-pill {
        padding: 6px 10px; border-radius: 999px; border: 1px solid rgba(244,239,230,0.2);
        background: rgba(255,255,255,0.06); color: #f4efe6; font: 600 12px/1 inherit; cursor: pointer;
      }
      .cw-photo-pill.gold { background: #d4a22a; color: #0a2e34; border-color: #d4a22a; }
      .cw-photo-tip { width: 100%; text-align: center; font-size: 11px; opacity: 0.65; }
    `;
    document.head.appendChild(style);
  }

  const bar = document.createElement('div');
  bar.className = 'cw-photo-bar';
  const timeRow = [['Dawn', TIME_PRESETS.dawn], ['Midday', TIME_PRESETS.midday], ['Golden', TIME_PRESETS.golden], ['Dusk', TIME_PRESETS.dusk], ['Night', TIME_PRESETS.night]]
    .map(([lbl, h]) => `<button type="button" class="cw-photo-pill" data-hour="${h}">${lbl}</button>`).join('');
  const wxRow = WEATHER_PRESETS.map(w => `<button type="button" class="cw-photo-pill" data-wx="${w}">${w}</button>`).join('');
  bar.innerHTML = `
    ${timeRow}
    <span style="opacity:0.3">|</span>
    ${wxRow}
    <span style="opacity:0.3">|</span>
    <button type="button" class="cw-photo-pill gold cw-photo-snap">Save Postcard</button>
    <button type="button" class="cw-photo-pill cw-photo-exit">Exit (P)</button>
    <div class="cw-photo-tip">Drag to orbit · Scroll to zoom · WASD to pan</div>
  `;
  document.body.appendChild(bar);

  bar.querySelectorAll('[data-hour]').forEach(btn => {
    btn.addEventListener('click', () => onTimeChange?.(Number(btn.dataset.hour)));
  });
  bar.querySelectorAll('[data-wx]').forEach(btn => {
    btn.addEventListener('click', () => onWeatherChange?.(btn.dataset.wx));
  });
  bar.querySelector('.cw-photo-exit').addEventListener('click', () => exit());
  bar.querySelector('.cw-photo-snap').addEventListener('click', () => {
    const src = renderer.domElement;
    const out = document.createElement('canvas');
    out.width = src.width;
    out.height = src.height;
    const ctx = out.getContext('2d');
    ctx.drawImage(src, 0, 0);
    const pad = Math.round(out.width * 0.025);
    ctx.font = `700 ${Math.max(16, Math.round(out.width * 0.015))}px "DM Sans", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(10, 46, 52, 0.72)';
    const label = "CHANCELLOR'S WALK · UNC WILMINGTON";
    const tw = ctx.measureText(label).width;
    ctx.fillRect(out.width - tw - pad * 1.8, out.height - pad * 2.1, tw + pad * 1.2, pad * 1.4);
    ctx.fillStyle = '#f4efe6';
    ctx.fillText(label, out.width - tw - pad * 1.2, out.height - pad * 1.05);
    const a = document.createElement('a');
    a.href = out.toDataURL('image/png');
    a.download = `chancellors-walk-${Date.now()}.png`;
    a.click();
  });

  addEventListener('keydown', e => { if (active) keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code));
  const dom = renderer.domElement;
  dom.addEventListener('pointerdown', e => { if (active) { dragging = true; lastX = e.clientX; lastY = e.clientY; } });
  addEventListener('pointermove', e => {
    if (!active || !dragging) return;
    yaw -= (e.clientX - lastX) * 0.005;
    pitch = Math.max(-1.2, Math.min(0.6, pitch - (e.clientY - lastY) * 0.005));
    lastX = e.clientX; lastY = e.clientY;
  });
  addEventListener('pointerup', () => { dragging = false; });
  dom.addEventListener('wheel', e => {
    if (!active) return;
    dist = Math.max(3, Math.min(120, dist + e.deltaY * 0.02));
  }, { passive: true });

  function enter() {
    if (active) return;
    active = true;
    yaw = player.state.camYaw;
    pitch = player.state.camPitch;
    dist = 10;
    target.set(player.pos.x, player.pos.y + 1.8, player.pos.z);
    document.exitPointerLock?.();
    bar.classList.add('open');
    onToggle?.(true);
  }

  function exit() {
    if (!active) return;
    active = false;
    keys.clear();
    bar.classList.remove('open');
    onToggle?.(false);
  }

  function update(dt) {
    if (!active) return;
    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rightX = -fwdZ, rightZ = fwdX;
    const sp = 18 * dt;
    if (keys.has('KeyW') || keys.has('ArrowUp')) { target.x += fwdX * sp; target.z += fwdZ * sp; }
    if (keys.has('KeyS') || keys.has('ArrowDown')) { target.x -= fwdX * sp; target.z -= fwdZ * sp; }
    if (keys.has('KeyD') || keys.has('ArrowRight')) { target.x += rightX * sp; target.z += rightZ * sp; }
    if (keys.has('KeyA') || keys.has('ArrowLeft')) { target.x -= rightX * sp; target.z -= rightZ * sp; }
    camera.position.set(
      target.x + Math.sin(yaw) * Math.cos(pitch) * dist,
      target.y - Math.sin(pitch) * dist,
      target.z + Math.cos(yaw) * Math.cos(pitch) * dist,
    );
    camera.lookAt(target);
  }

  return {
    enter,
    exit,
    toggle: () => (active ? exit() : enter()),
    update,
    isActive: () => active,
  };
}

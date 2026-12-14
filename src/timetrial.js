// timetrial.js: Chancellor's Walk Longboard Time Trial with 6 checkpoints & Cloudflare leaderboard.
import * as THREE from 'three';
import { solidMaterial, paint } from './look.js';

const BEST_KEY = 'cw_tt_best_v1';

const GATES = [
  { name: 'Alderman Start', x: -372, z: -58 },
  { name: 'Hoggard Crossing', x: -295, z: -48 },
  { name: 'Randall Steps', x: -222, z: -42 },
  { name: 'Clock Tower Plaza', x: -145, z: -44 },
  { name: 'Amphitheatre Curve', x: -138, z: 12 },
  { name: 'Fisher Union Finish', x: -130, z: 72 },
];

function fmtTime(ms) {
  const s = ms / 1000;
  const m = Math.floor(s / 60);
  const rem = (s % 60).toFixed(2).padStart(5, '0');
  return m > 0 ? `${m}:${rem}` : `${rem}s`;
}

export function createTimeTrial({ scene, heightAt, player, apiBase = '', onModalToggle }) {
  let active = false;
  let gateIdx = 0;
  let startMs = 0;
  let bestMs = (() => { try { return Number(localStorage.getItem(BEST_KEY)) || 0; } catch { return 0; } })();
  let modalOpen = false;
  let lastRunMs = 0;

  // 3D ring beacon
  const ringGeo = paint(new THREE.TorusGeometry(2.6, 0.16, 8, 24).rotateX(Math.PI / 2), '#d4a22a');
  const ringMat = solidMaterial();
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.visible = false;
  scene.add(ringMesh);

  if (!document.getElementById('cw-tt-style')) {
    const style = document.createElement('style');
    style.id = 'cw-tt-style';
    style.textContent = `
      .cw-tt-hud {
        position: fixed;
        top: calc(54px + env(safe-area-inset-top));
        left: 50%;
        transform: translateX(-50%);
        z-index: 32;
        padding: 7px 16px;
        border-radius: 999px;
        background: rgba(10, 46, 52, 0.88);
        border: 1px solid rgba(212, 162, 42, 0.55);
        color: #f4efe6;
        font: 700 13px/1.2 'DM Sans', system-ui, sans-serif;
        display: none;
        align-items: center;
        gap: 12px;
      }
      .cw-tt-hud.show { display: inline-flex; }
      .cw-tt-hud b { color: #d4a22a; font-variant-numeric: tabular-nums; }
      .cw-tt-cancel {
        background: rgba(255,255,255,0.1); border: 0; color: #f4efe6; border-radius: 999px;
        padding: 3px 9px; font: 600 11px/1 'DM Sans', system-ui, sans-serif; cursor: pointer;
      }
      .cw-tt-backdrop {
        position: fixed; inset: 0; z-index: 48; display: none; place-items: center; padding: 16px;
        background: rgba(4, 18, 22, 0.65); backdrop-filter: blur(8px); font-family: 'DM Sans', system-ui, sans-serif;
      }
      .cw-tt-backdrop.open { display: grid; }
      .cw-tt-modal {
        width: min(380px, 100%); background: rgba(10, 46, 52, 0.94); border: 1px solid rgba(212, 162, 42, 0.4);
        border-radius: 16px; padding: 20px; color: #f4efe6; box-shadow: 0 20px 50px rgba(0,0,0,0.45);
      }
      .cw-tt-modal h3 { margin: 0 0 4px; font-size: 18px; }
      .cw-tt-time { font-size: 28px; font-weight: 800; color: #d4a22a; margin: 6px 0 12px; }
      .cw-tt-row { display: flex; gap: 8px; margin-bottom: 12px; }
      .cw-tt-row input {
        flex: 1; padding: 9px 11px; border-radius: 10px; border: 1px solid rgba(244,239,230,0.2);
        background: rgba(255,255,255,0.08); color: #f4efe6; font: inherit; outline: none;
      }
      .cw-tt-btn {
        padding: 9px 14px; border-radius: 10px; border: 1px solid rgba(244,239,230,0.2);
        background: rgba(255,255,255,0.08); color: #f4efe6; font: 600 13px/1 inherit; cursor: pointer;
      }
      .cw-tt-btn.primary { background: #d4a22a; color: #0a2e34; border-color: #d4a22a; }
      .cw-tt-board { max-height: 180px; overflow-y: auto; margin-top: 8px; font-size: 12.5px; }
      .cw-tt-entry { display: flex; justify-content: space-between; padding: 5px 8px; border-radius: 6px; background: rgba(255,255,255,0.04); margin-bottom: 4px; }
    `;
    document.head.appendChild(style);
  }

  const hud = document.createElement('div');
  hud.className = 'cw-tt-hud';
  hud.innerHTML = `<span class="cw-tt-gate">1/6</span><b class="cw-tt-clock">0.00s</b><button type="button" class="cw-tt-cancel">Cancel</button>`;
  document.body.appendChild(hud);

  const backdrop = document.createElement('div');
  backdrop.className = 'cw-tt-backdrop';
  backdrop.innerHTML = `
    <div class="cw-tt-modal" role="dialog" aria-modal="true" aria-label="Time Trial Results">
      <h3>Chancellor's Walk Time Trial</h3>
      <div style="font-size:12.5px;opacity:0.75;" class="cw-tt-best"></div>
      <div class="cw-tt-time"></div>
      <div class="cw-tt-row">
        <input type="text" maxlength="16" placeholder="Your name (Seahawk)" />
        <button type="button" class="cw-tt-btn primary cw-tt-submit">Submit</button>
      </div>
      <div class="cw-tt-board"></div>
      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
        <button type="button" class="cw-tt-btn cw-tt-close">Close</button>
        <button type="button" class="cw-tt-btn primary cw-tt-retry">Run Again</button>
      </div>
    </div>
  `;
  document.body.appendChild(backdrop);

  const gateEl = hud.querySelector('.cw-tt-gate');
  const clockEl = hud.querySelector('.cw-tt-clock');
  const nameInput = backdrop.querySelector('input');
  const submitBtn = backdrop.querySelector('.cw-tt-submit');
  const boardEl = backdrop.querySelector('.cw-tt-board');
  const timeEl = backdrop.querySelector('.cw-tt-time');
  const bestEl = backdrop.querySelector('.cw-tt-best');

  for (const evt of ['keydown', 'keyup', 'keypress']) {
    nameInput.addEventListener(evt, e => e.stopPropagation());
  }

  function placeRing(idx) {
    const g = GATES[idx];
    ringMesh.position.set(g.x, heightAt(g.x, g.z) + 1.35, g.z);
    ringMesh.visible = true;
    gateEl.textContent = `${idx + 1}/${GATES.length} · ${g.name}`;
  }

  function start() {
    closeModal();
    active = true;
    gateIdx = 0;
    const g0 = GATES[0];
    const yaw = Math.atan2(-(GATES[1].x - g0.x), -(GATES[1].z - g0.z));
    player.go(g0.x, g0.z, yaw);
    if (!player.riding) player.toggleBoard();
    startMs = performance.now();
    placeRing(1);
    gateIdx = 1;
    hud.classList.add('show');
  }

  function stop() {
    active = false;
    ringMesh.visible = false;
    hud.classList.remove('show');
  }

  async function loadBoard() {
    if (!apiBase) { boardEl.innerHTML = '<div style="opacity:0.65">Global leaderboard offline in local dev mode.</div>'; return; }
    try {
      const res = await fetch(`${apiBase}/api/leaderboard`);
      const data = await res.json();
      const rows = data.leaderboard || [];
      boardEl.innerHTML = rows.length
        ? rows.map((r, i) => `<div class="cw-tt-entry"><span>#${i + 1} ${r.name}</span><b>${fmtTime(r.ms)}</b></div>`).join('')
        : '<div style="opacity:0.65">No runs recorded yet. Be the first!</div>';
    } catch {
      boardEl.innerHTML = '<div style="opacity:0.65">Could not load leaderboard.</div>';
    }
  }

  function openModal(ms) {
    modalOpen = true;
    lastRunMs = ms;
    if (!bestMs || ms < bestMs) {
      bestMs = ms;
      try { localStorage.setItem(BEST_KEY, String(Math.round(bestMs))); } catch {}
    }
    timeEl.textContent = fmtTime(ms);
    bestEl.textContent = `Personal Best: ${fmtTime(bestMs)}`;
    submitBtn.disabled = !apiBase;
    backdrop.classList.add('open');
    document.exitPointerLock?.();
    onModalToggle?.(true);
    loadBoard();
  }

  function closeModal() {
    if (!modalOpen) return;
    modalOpen = false;
    backdrop.classList.remove('open');
    onModalToggle?.(false);
  }

  hud.querySelector('.cw-tt-cancel').addEventListener('click', stop);
  backdrop.querySelector('.cw-tt-close').addEventListener('click', closeModal);
  backdrop.querySelector('.cw-tt-retry').addEventListener('click', start);
  submitBtn.addEventListener('click', async () => {
    if (!apiBase || !lastRunMs) return;
    submitBtn.disabled = true;
    try {
      const res = await fetch(`${apiBase}/api/leaderboard`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nameInput.value, ms: lastRunMs }),
      });
      const data = await res.json();
      if (res.ok && data.leaderboard) {
        boardEl.innerHTML = data.leaderboard.map((r, i) => `<div class="cw-tt-entry"><span>#${i + 1} ${r.name}</span><b>${fmtTime(r.ms)}</b></div>`).join('');
      }
    } catch {}
  });

  function update(dt) {
    if (!active) return;
    const elapsed = performance.now() - startMs;
    clockEl.textContent = fmtTime(elapsed);
    ringMesh.rotation.y += dt * 1.4;
    const g = GATES[gateIdx];
    const dist = Math.hypot(player.pos.x - g.x, player.pos.z - g.z);
    if (dist <= 4.8) {
      if (gateIdx + 1 >= GATES.length) {
        stop();
        openModal(elapsed);
      } else {
        gateIdx++;
        placeRing(gateIdx);
      }
    }
  }

  return {
    start,
    stop,
    update,
    isActive: () => active,
    isOpen: () => modalOpen,
    closeModal,
  };
}

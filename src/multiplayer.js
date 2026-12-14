// multiplayer.js: live Cloudflare Durable Object WebSocket sync for remote Seahawks + Spirit Rock updates.
import * as THREE from 'three';
import { createCharacter, loadAppearance } from './character.js';

export function createMultiplayer({ scene, player, apiBase, onRockUpdate }) {
  const peers = new Map(); // id -> { char, targetPos, curPos, targetYaw, curYaw, riding, lean, phase }
  let ws = null;
  let started = false;
  let closed = false;
  let retryMs = 2000;
  let retryTimer = null;
  let sendAt = 0;
  let myId = null;

  if (!document.getElementById('cw-mp-style')) {
    const style = document.createElement('style');
    style.id = 'cw-mp-style';
    style.textContent = `
      .cw-mp-pill {
        position: fixed;
        top: calc(14px + env(safe-area-inset-top));
        left: calc(296px + env(safe-area-inset-left));
        z-index: 30;
        padding: 7px 12px;
        border-radius: 999px;
        background: rgba(10, 46, 52, 0.82);
        backdrop-filter: blur(10px);
        border: 1px solid rgba(244, 239, 230, 0.16);
        color: #f4efe6;
        font: 600 12px/1 'DM Sans', system-ui, sans-serif;
        display: none;
        align-items: center;
        gap: 6px;
        pointer-events: none;
      }
      .cw-mp-pill.show { display: inline-flex; }
      .cw-mp-dot { width: 7px; height: 7px; border-radius: 50%; background: #4ade80; box-shadow: 0 0 8px #4ade80; }
      @media (max-width: 720px) { .cw-mp-pill { top: calc(52px + env(safe-area-inset-top)); left: calc(14px + env(safe-area-inset-left)); } }
    `;
    document.head.appendChild(style);
  }
  const pill = document.createElement('div');
  pill.className = 'cw-mp-pill';
  pill.innerHTML = `<span class="cw-mp-dot"></span><span class="cw-mp-count">1 Seahawk online</span>`;
  document.body.appendChild(pill);

  function updatePill() {
    const n = peers.size;
    pill.querySelector('.cw-mp-count').textContent = `${n} ${n === 1 ? 'Seahawk' : 'Seahawks'} online`;
    pill.classList.toggle('show', started && n > 0);
  }

  function upsertPeer(msg) {
    if (!msg.id || msg.id === myId) return;
    let p = peers.get(msg.id);
    if (!p) {
      const char = createCharacter(msg.appearance || undefined);
      char.root.position.set(msg.x, msg.y || 0, msg.z);
      scene.add(char.root);
      p = {
        char,
        targetPos: new THREE.Vector3(msg.x, msg.y || 0, msg.z),
        curPos: new THREE.Vector3(msg.x, msg.y || 0, msg.z),
        targetYaw: msg.yaw || 0,
        curYaw: msg.yaw || 0,
        riding: Boolean(msg.riding),
        lean: msg.lean || 0,
        phase: msg.phase || 0,
        appearanceKey: JSON.stringify(msg.appearance || {}),
      };
      peers.set(msg.id, p);
      updatePill();
    } else {
      p.targetPos.set(msg.x, msg.y || 0, msg.z);
      p.targetYaw = msg.yaw || 0;
      p.riding = Boolean(msg.riding);
      p.lean = msg.lean || 0;
      p.phase = msg.phase || 0;
      const appKey = JSON.stringify(msg.appearance || {});
      if (msg.appearance && appKey !== p.appearanceKey) {
        p.appearanceKey = appKey;
        p.char.applyAppearance(msg.appearance);
      }
    }
  }

  function removePeer(id) {
    const p = peers.get(id);
    if (!p) return;
    scene.remove(p.char.root);
    peers.delete(id);
    updatePill();
  }

  function clearPeers() {
    for (const id of [...peers.keys()]) removePeer(id);
  }

  function connect() {
    if (!apiBase || closed || ws) return;
    try {
      const wsUrl = apiBase.replace(/^http/, 'ws') + '/ws';
      ws = new WebSocket(wsUrl);
      ws.onopen = () => { retryMs = 2000; };
      ws.onmessage = ev => {
        let msg;
        try { msg = JSON.parse(ev.data); } catch { return; }
        if (msg.type === 'init') {
          myId = msg.id;
          if (msg.rock) onRockUpdate?.(msg.rock);
          for (const peer of msg.peers || []) upsertPeer(peer);
        } else if (msg.type === 'state') {
          upsertPeer(msg);
        } else if (msg.type === 'leave') {
          removePeer(msg.id);
        } else if (msg.type === 'rock' && msg.rock) {
          onRockUpdate?.(msg.rock);
        }
      };
      ws.onerror = () => {};
      ws.onclose = () => {
        ws = null;
        clearPeers();
        if (!closed && started) {
          clearTimeout(retryTimer);
          retryTimer = setTimeout(connect, retryMs);
          retryMs = Math.min(30_000, retryMs * 1.8);
        }
      };
    } catch {
      ws = null;
    }
  }

  function update(dt, now = performance.now(), playing = false) {
    // Interpolate remote Seahawks
    const alpha = Math.min(1, dt * 10);
    for (const p of peers.values()) {
      p.curPos.lerp(p.targetPos, alpha);
      const dy = Math.atan2(Math.sin(p.targetYaw - p.curYaw), Math.cos(p.targetYaw - p.curYaw));
      p.curYaw += dy * alpha;
      p.char.root.position.copy(p.curPos);
      p.char.root.rotation.y = p.curYaw;
      p.char.setPose({
        phase: p.phase,
        speedRatio: p.targetPos.distanceTo(p.curPos) > 0.05 ? 0.8 : 0,
        ground: true,
        riding: p.riding,
        lean: p.lean,
        pushPulse: 0,
      });
    }

    if (playing && ws && ws.readyState === WebSocket.OPEN && now - sendAt >= 100) {
      sendAt = now;
      try {
        ws.send(JSON.stringify({
          type: 'state',
          x: player.pos.x,
          y: player.pos.y,
          z: player.pos.z,
          yaw: player.rig.rotation.y,
          riding: player.riding,
          lean: player.state.lean || 0,
          phase: player.state.phase || 0,
          appearance: loadAppearance(),
        }));
      } catch {}
    }
  }

  return {
    start() {
      if (!apiBase) return;
      started = true;
      updatePill();
      connect();
    },
    setHudVisible(v) {
      pill.classList.toggle('show', Boolean(v) && started && peers.size > 0);
    },
    update,
    dispose() {
      closed = true;
      clearTimeout(retryTimer);
      try { ws?.close(); } catch {}
      clearPeers();
    },
  };
}

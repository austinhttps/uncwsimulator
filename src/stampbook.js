// stampbook.js: Seahawk Stamp Book — tracks visited UNCW landmarks in localStorage
// with a discovery toast and compact checklist drawer.
const STORAGE_KEY = 'cw_stamps_v1';

function loadVisited() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function saveVisited(set) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...set])); } catch {}
}

export function createStampBook({ pins, onFastTravel }) {
  const visited = loadVisited();
  let hudVisible = false;
  let open = false;
  let toastTimer = null;

  if (!document.getElementById('cw-stamp-style')) {
    const style = document.createElement('style');
    style.id = 'cw-stamp-style';
    style.textContent = `
      .cw-stamp-pill {
        position: fixed;
        top: calc(14px + env(safe-area-inset-top));
        left: calc(176px + env(safe-area-inset-left));
        z-index: 30;
        padding: 7px 12px;
        border-radius: 999px;
        background: rgba(10, 46, 52, 0.82);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        border: 1px solid rgba(212, 162, 42, 0.35);
        color: #f4efe6;
        font: 600 12.5px/1 'DM Sans', system-ui, sans-serif;
        cursor: pointer;
        display: none;
        align-items: center;
        gap: 6px;
      }
      .cw-stamp-pill.show { display: inline-flex; }
      .cw-stamp-pill span { color: #d4a22a; }
      .cw-stamp-toast {
        position: fixed;
        top: calc(58px + env(safe-area-inset-top));
        left: 50%;
        transform: translateX(-50%) translateY(-8px);
        z-index: 35;
        padding: 8px 16px;
        border-radius: 999px;
        background: rgba(10, 46, 52, 0.92);
        border: 1px solid rgba(212, 162, 42, 0.55);
        color: #f4efe6;
        font: 600 13px/1.2 'DM Sans', system-ui, sans-serif;
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.25s, transform 0.25s;
      }
      .cw-stamp-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }
      .cw-stamp-toast b { color: #d4a22a; }
      .cw-stamp-drawer {
        position: fixed;
        top: calc(54px + env(safe-area-inset-top));
        left: calc(14px + env(safe-area-inset-left));
        width: min(300px, calc(100vw - 28px));
        max-height: 62vh;
        overflow-y: auto;
        z-index: 42;
        padding: 14px;
        border-radius: 14px;
        background: rgba(10, 46, 52, 0.92);
        backdrop-filter: blur(14px);
        border: 1px solid rgba(244, 239, 230, 0.16);
        color: #f4efe6;
        font-family: 'DM Sans', system-ui, sans-serif;
        display: none;
      }
      .cw-stamp-drawer.open { display: block; }
      .cw-stamp-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 14px; font-weight: 700; }
      .cw-stamp-item {
        width: 100%;
        text-align: left;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(244, 239, 230, 0.1);
        color: rgba(244, 239, 230, 0.8);
        padding: 7px 10px;
        border-radius: 8px;
        margin-bottom: 6px;
        cursor: pointer;
        font: 500 12.5px/1.2 'DM Sans', system-ui, sans-serif;
        display: flex;
        justify-content: space-between;
        align-items: center;
      }
      .cw-stamp-item.done { border-color: rgba(212, 162, 42, 0.45); color: #f4efe6; }
      .cw-stamp-item .mark { color: #d4a22a; font-weight: 700; }
    `;
    document.head.appendChild(style);
  }

  const pill = document.createElement('button');
  pill.className = 'cw-stamp-pill';
  pill.type = 'button';
  const toast = document.createElement('div');
  toast.className = 'cw-stamp-toast';
  const drawer = document.createElement('div');
  drawer.className = 'cw-stamp-drawer';

  document.body.append(pill, toast, drawer);

  const MINI_ICON = `<svg width="16" height="16" viewBox="0 0 64 64" aria-hidden="true" style="flex:none"><circle cx="32" cy="32" r="30" fill="#006666" stroke="#d4a22a" stroke-width="4"/><path d="M13 24c10-7 28-7 38 0-8 1-14 4-19 8-5-4-11-7-19-8z" fill="#d4a22a"/><text x="32" y="47" text-anchor="middle" font-family="'DM Sans',system-ui,sans-serif" font-weight="800" font-size="14.5" fill="#f5f2ea">UNCW</text></svg>`;

  function render() {
    pill.innerHTML = `${MINI_ICON} Stamps <span>${visited.size}/${pins.length}</span>`;
    drawer.innerHTML = `<div class="cw-stamp-head"><span>Seahawk Stamp Book</span><span>${visited.size}/${pins.length}</span></div>`;
    for (const pin of pins) {
      const has = visited.has(pin.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cw-stamp-item${has ? ' done' : ''}`;
      btn.innerHTML = `<span>${pin.name}</span><span class="mark">${has ? '✓' : '→'}</span>`;
      btn.addEventListener('click', () => {
        open = false;
        drawer.classList.remove('open');
        onFastTravel?.(pin);
      });
      drawer.appendChild(btn);
    }
  }
  render();

  pill.addEventListener('click', () => {
    open = !open;
    drawer.classList.toggle('open', open);
  });

  function showToast(name) {
    toast.innerHTML = `<b>Stamp Collected:</b> ${name} (${visited.size}/${pins.length})`;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }

  let checkAt = 0;
  function update(pos, now = performance.now()) {
    if (now - checkAt < 350) return;
    checkAt = now;
    let changed = false;
    for (const pin of pins) {
      if (visited.has(pin.id)) continue;
      const dx = pos.x - pin.x, dz = pos.z - pin.z;
      const radius = pin.id === 'brooks-field' ? 85 : 42;
      if (dx * dx + dz * dz <= radius * radius) {
        visited.add(pin.id);
        changed = true;
        showToast(pin.name);
      }
    }
    if (changed) {
      saveVisited(visited);
      render();
    }
  }

  return {
    update,
    setHudVisible(v) {
      hudVisible = Boolean(v);
      pill.classList.toggle('show', hudVisible);
      if (!hudVisible) { open = false; drawer.classList.remove('open'); }
    },
    getVisitedCount: () => visited.size,
  };
}

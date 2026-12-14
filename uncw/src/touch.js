// touch.js: mobile/tablet touch controls (floating left joystick, right drag-to-look, thumb buttons).

const STYLE_ID = 'uncw-touch-styles';
const JOY_RADIUS = 52;
const SPRINT_THRESHOLD = 0.82;

function detectTouch() {
  const hasTouch = typeof window !== 'undefined' && (
    window.matchMedia?.('(pointer: coarse)')?.matches ||
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
  const hasParam = typeof location !== 'undefined' &&
    new URLSearchParams(location.search).get('touch') === '1';
  return Boolean(hasTouch || hasParam);
}

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .uncw-touch-root {
      position: fixed;
      inset: 0;
      z-index: 20;
      pointer-events: none;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      -webkit-touch-callout: none;
      font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
    }
    .uncw-touch-zone {
      position: absolute;
      top: 0;
      bottom: 0;
      pointer-events: auto;
      touch-action: none;
    }
    .uncw-touch-left {
      left: 0;
      width: 50%;
    }
    .uncw-touch-right {
      right: 0;
      width: 50%;
    }
    .uncw-touch-joy {
      position: fixed;
      width: 104px;
      height: 104px;
      margin-left: -52px;
      margin-top: -52px;
      border-radius: 50%;
      background: rgba(10, 46, 52, 0.55);
      border: 1.5px solid rgba(244, 239, 230, 0.28);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.12s ease, border-color 0.12s ease;
      box-sizing: border-box;
    }
    .uncw-touch-joy.active {
      opacity: 1;
    }
    .uncw-touch-joy.sprinting {
      border-color: #d4a22a;
      box-shadow: 0 0 14px rgba(212, 162, 42, 0.35);
    }
    .uncw-touch-knob {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 44px;
      height: 44px;
      margin-left: -22px;
      margin-top: -22px;
      border-radius: 50%;
      background: rgba(244, 239, 230, 0.88);
      border: 2px solid rgba(10, 46, 52, 0.9);
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
      will-change: transform;
      pointer-events: none;
    }
    .uncw-touch-joy.sprinting .uncw-touch-knob {
      background: #d4a22a;
    }
    .uncw-touch-buttons {
      position: fixed;
      right: max(18px, env(safe-area-inset-right));
      bottom: max(20px, env(safe-area-inset-bottom));
      display: grid;
      grid-template-columns: auto auto;
      gap: 10px;
      align-items: end;
      justify-items: end;
      pointer-events: none;
    }
    .uncw-touch-btn {
      pointer-events: auto;
      touch-action: none;
      user-select: none;
      -webkit-user-select: none;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-width: 54px;
      height: 54px;
      padding: 0 12px;
      border-radius: 50%;
      background: rgba(10, 46, 52, 0.82);
      color: #f4efe6;
      border: 1.5px solid rgba(244, 239, 230, 0.28);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      font: 600 12px/1.1 'DM Sans', system-ui, -apple-system, sans-serif;
      letter-spacing: 0.03em;
      box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
      transition: transform 0.08s ease, border-color 0.12s ease, background 0.12s ease, color 0.12s ease;
      cursor: pointer;
      outline: none;
      -webkit-tap-highlight-color: transparent;
    }
    .uncw-touch-btn-jump {
      width: 64px;
      height: 64px;
      font-size: 13px;
    }
    .uncw-touch-btn-interact {
      grid-column: 1 / -1;
      width: auto;
      min-width: 96px;
      height: 44px;
      border-radius: 22px;
      border-color: #d4a22a;
      color: #d4a22a;
      display: none;
    }
    .uncw-touch-btn-interact.visible {
      display: flex;
    }
    .uncw-touch-btn.pressed {
      transform: scale(0.92);
      border-color: #d4a22a;
      background: rgba(10, 46, 52, 0.96);
    }
    .uncw-touch-btn.boarding {
      border-color: #d4a22a;
      color: #d4a22a;
      box-shadow: 0 0 14px rgba(212, 162, 42, 0.35);
    }
    .uncw-touch-sub {
      font-size: 9px;
      font-weight: 500;
      opacity: 0.72;
      margin-top: 2px;
    }
    @media (orientation: portrait) {
      .uncw-touch-buttons {
        bottom: max(28px, env(safe-area-inset-bottom));
      }
    }
  `;
  document.head.appendChild(style);
}

export function createTouchControls({ onJump, onToggleBoard, onInteract, onToggleMap } = {}) {
  const isTouch = detectTouch();
  const state = { moveX: 0, moveZ: 0, sprint: false };
  const lookAccum = { x: 0, y: 0 };
  const lookOut = { x: 0, y: 0 };

  function consumeLook() {
    lookOut.x = lookAccum.x;
    lookOut.y = lookAccum.y;
    lookAccum.x = 0;
    lookAccum.y = 0;
    return lookOut;
  }

  if (!isTouch || typeof document === 'undefined') {
    return {
      isTouch,
      state,
      consumeLook,
      setVisible() {},
      setBoarding() {},
      setInteractVisible() {},
    };
  }

  injectStyles();

  const root = document.createElement('div');
  root.className = 'uncw-touch-root';

  const leftZone = document.createElement('div');
  leftZone.className = 'uncw-touch-zone uncw-touch-left';

  const rightZone = document.createElement('div');
  rightZone.className = 'uncw-touch-zone uncw-touch-right';

  const joyEl = document.createElement('div');
  joyEl.className = 'uncw-touch-joy';
  const knobEl = document.createElement('div');
  knobEl.className = 'uncw-touch-knob';
  joyEl.appendChild(knobEl);

  const buttonsEl = document.createElement('div');
  buttonsEl.className = 'uncw-touch-buttons';

  function makeBtn(label, sub, extraClass, handler) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `uncw-touch-btn ${extraClass || ''}`.trim();
    btn.textContent = label;
    if (sub) {
      const subEl = document.createElement('span');
      subEl.className = 'uncw-touch-sub';
      subEl.textContent = sub;
      btn.appendChild(subEl);
    }
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.classList.add('pressed');
      handler?.();
    });
    const release = (e) => {
      e.stopPropagation();
      btn.classList.remove('pressed');
    };
    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
    return btn;
  }

  const interactBtn = makeBtn('Interact', 'E', 'uncw-touch-btn-interact', onInteract);
  const mapBtn = makeBtn('Map', 'M', '', onToggleMap);
  const boardBtn = makeBtn('Board', 'B', '', onToggleBoard);
  const jumpBtn = makeBtn('Jump', null, 'uncw-touch-btn-jump', onJump);

  // Grid order: Interact spans top row, Map + Board middle, Jump bottom-right
  buttonsEl.append(interactBtn, mapBtn, boardBtn, jumpBtn);
  root.append(leftZone, rightZone, joyEl, buttonsEl);
  document.body.appendChild(root);

  // ---- Left-half floating joystick (zero per-frame allocations)
  let joyId = null;
  let joyOriginX = 0;
  let joyOriginY = 0;

  function resetJoy() {
    joyId = null;
    state.moveX = 0;
    state.moveZ = 0;
    state.sprint = false;
    joyEl.classList.remove('active', 'sprinting');
    knobEl.style.transform = 'translate3d(0px, 0px, 0)';
  }

  function updateJoy(clientX, clientY) {
    const dx = clientX - joyOriginX;
    const dy = clientY - joyOriginY;
    const dist = Math.hypot(dx, dy);
    const scale = dist > JOY_RADIUS ? JOY_RADIUS / dist : 1;
    const kx = dx * scale;
    const ky = dy * scale;

    state.moveX = kx / JOY_RADIUS;
    state.moveZ = -ky / JOY_RADIUS;
    state.sprint = dist > JOY_RADIUS * SPRINT_THRESHOLD;

    knobEl.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
    if (state.sprint) joyEl.classList.add('sprinting');
    else joyEl.classList.remove('sprinting');
  }

  leftZone.addEventListener('pointerdown', (e) => {
    if (joyId !== null) return;
    e.preventDefault();
    joyId = e.pointerId;
    joyOriginX = e.clientX;
    joyOriginY = e.clientY;
    leftZone.setPointerCapture?.(e.pointerId);
    joyEl.style.left = `${joyOriginX}px`;
    joyEl.style.top = `${joyOriginY}px`;
    joyEl.classList.add('active');
    updateJoy(e.clientX, e.clientY);
  });

  leftZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== joyId) return;
    e.preventDefault();
    updateJoy(e.clientX, e.clientY);
  });

  const endJoy = (e) => {
    if (e.pointerId !== joyId) return;
    resetJoy();
  };
  leftZone.addEventListener('pointerup', endJoy);
  leftZone.addEventListener('pointercancel', endJoy);

  // ---- Right-half drag-to-look
  let lookId = null;
  let lastLookX = 0;
  let lastLookY = 0;

  rightZone.addEventListener('pointerdown', (e) => {
    if (lookId !== null) return;
    e.preventDefault();
    lookId = e.pointerId;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
    rightZone.setPointerCapture?.(e.pointerId);
  });

  rightZone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== lookId) return;
    e.preventDefault();
    lookAccum.x += e.clientX - lastLookX;
    lookAccum.y += e.clientY - lastLookY;
    lastLookX = e.clientX;
    lastLookY = e.clientY;
  });

  const endLook = (e) => {
    if (e.pointerId !== lookId) return;
    lookId = null;
  };
  rightZone.addEventListener('pointerup', endLook);
  rightZone.addEventListener('pointercancel', endLook);

  // ---- Control API
  let visible = true;

  function setVisible(show) {
    visible = Boolean(show);
    root.style.display = (isTouch && visible) ? 'block' : 'none';
    if (!visible) {
      resetJoy();
      lookId = null;
      lookAccum.x = 0;
      lookAccum.y = 0;
    }
  }

  function setBoarding(boarding) {
    const active = Boolean(boarding);
    boardBtn.classList.toggle('boarding', active);
    jumpBtn.textContent = active ? 'Ollie' : 'Jump';
  }

  function setInteractVisible(show) {
    interactBtn.classList.toggle('visible', Boolean(show));
  }

  setVisible(true);

  return {
    isTouch,
    state,
    consumeLook,
    setVisible,
    setBoarding,
    setInteractVisible,
  };
}

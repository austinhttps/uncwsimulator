// ui.js: Chancellor's Walk UI system (Title, Character Customizer, Settings, Play HUD, Context Lost).

const STYLE_ID = 'cw-ui-styles';
const QUALITY_STORAGE_KEY = 'cw_quality_v1';
const VALID_QUALITIES = ['Auto', 'Low', 'Medium', 'High'];
const VALID_MODES = new Set(['title', 'customize', 'settings', 'play']);

const TIME_PRESETS = [
  { label: 'Dawn', hour: 6.5 },
  { label: 'Midday', hour: 12.5 },
  { label: 'Golden', hour: 16.75 },
  { label: 'Dusk', hour: 19.5 },
  { label: 'Night', hour: 22.5 },
];

const SWATCH_GROUPS = [
  {
    key: 'skin',
    label: 'Skin',
    colors: [
      { name: 'Porcelain', hex: '#f5d2b8' },
      { name: 'Warm Sand', hex: '#e0b394' },
      { name: 'Golden Tan', hex: '#c68b63' },
      { name: 'Amber', hex: '#9e6844' },
      { name: 'Deep Umber', hex: '#6c422c' },
      { name: 'Espresso', hex: '#472a1c' },
    ],
  },
  {
    key: 'hair',
    label: 'Hair Color',
    colors: [
      { name: 'Jet', hex: '#1d1c21' },
      { name: 'Espresso', hex: '#3a2a20' },
      { name: 'Chestnut', hex: '#6c4228' },
      { name: 'Honey', hex: '#b88846' },
      { name: 'Sandy Blonde', hex: '#dfc180' },
      { name: 'Auburn', hex: '#8f3926' },
      { name: 'Silver', hex: '#c8cdd4' },
    ],
  },
  {
    key: 'top',
    label: 'Hoodie / Tee',
    colors: [
      { name: 'UNCW Teal', hex: '#006666' },
      { name: 'Seahawk Gold', hex: '#d4a22a' },
      { name: 'Coastal Navy', hex: '#0f2e47' },
      { name: 'Wrightsville Sand', hex: '#dfd5c6' },
      { name: 'Brick', hex: '#8d3b2e' },
      { name: 'Charcoal', hex: '#2a3138' },
    ],
  },
  {
    key: 'pants',
    label: 'Pants',
    colors: [
      { name: 'Slate Denim', hex: '#2c3d4f' },
      { name: 'Khaki', hex: '#b6a384' },
      { name: 'Charcoal', hex: '#262b31' },
      { name: 'Olive', hex: '#465642' },
      { name: 'Sandstone', hex: '#cfc4b2' },
    ],
  },
  {
    key: 'pack',
    label: 'Backpack',
    colors: [
      { name: 'Seahawk Gold', hex: '#d4a22a' },
      { name: 'UNCW Teal', hex: '#006666' },
      { name: 'Coastal Navy', hex: '#0f2e47' },
      { name: 'Rust', hex: '#9b4b32' },
      { name: 'Slate', hex: '#4a5560' },
    ],
  },
  {
    key: 'board',
    label: 'Longboard Deck',
    colors: [
      { name: 'UNCW Teal', hex: '#006666' },
      { name: 'Seahawk Gold', hex: '#d4a22a' },
      { name: 'Maple', hex: '#c89b62' },
      { name: 'Coastal Navy', hex: '#0f2e47' },
      { name: 'Coral', hex: '#c85a48' },
      { name: 'Midnight', hex: '#1e242b' },
    ],
  },
];

const HAIR_STYLES = [
  { value: 'short', label: 'Short' },
  { value: 'long', label: 'Long' },
  { value: 'cap', label: 'Cap' },
];

function loadQuality() {
  try {
    const raw = localStorage.getItem(QUALITY_STORAGE_KEY);
    if (VALID_QUALITIES.includes(raw)) return raw;
  } catch {
    // ignore storage errors
  }
  return 'Auto';
}

function saveQuality(quality) {
  try {
    localStorage.setItem(QUALITY_STORAGE_KEY, quality);
  } catch {
    // ignore storage errors
  }
}

function formatClock(hour) {
  const norm = ((Number(hour) % 24) + 24) % 24;
  const totalMinutes = Math.round(norm * 60) % (24 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 || 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${period}`;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function injectStyles() {
  if (typeof document === 'undefined' || document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .cw-ui-root {
      --cw-glass: rgba(10, 46, 52, 0.84);
      --cw-glass-soft: rgba(10, 46, 52, 0.68);
      --cw-border: rgba(244, 239, 230, 0.16);
      --cw-border-strong: rgba(244, 239, 230, 0.28);
      --cw-text: #f4efe6;
      --cw-text-75: rgba(244, 239, 230, 0.75);
      --cw-text-55: rgba(244, 239, 230, 0.55);
      --cw-gold: #d4a22a;
      --cw-gold-soft: rgba(212, 162, 42, 0.18);
      --cw-teal: #006666;
      font-family: 'DM Sans', system-ui, -apple-system, sans-serif;
      color: var(--cw-text);
      position: fixed;
      inset: 0;
      z-index: 30;
      pointer-events: none;
      user-select: none;
      -webkit-user-select: none;
    }
    .cw-ui-root *, .cw-ui-root *::before, .cw-ui-root *::after {
      box-sizing: border-box;
      font-family: inherit;
    }
    .cw-glass {
      background: var(--cw-glass);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border: 1px solid var(--cw-border);
      box-shadow: 0 18px 48px rgba(4, 18, 22, 0.42);
    }
    .cw-hidden {
      display: none !important;
    }

    /* Buttons */
    .cw-btn {
      appearance: none;
      border: 1px solid var(--cw-border-strong);
      background: rgba(244, 239, 230, 0.08);
      color: var(--cw-text);
      border-radius: 10px;
      padding: 10px 16px;
      font-size: 14px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease, transform 0.12s ease;
    }
    .cw-btn:hover {
      background: rgba(244, 239, 230, 0.16);
      border-color: rgba(244, 239, 230, 0.42);
    }
    .cw-btn:active {
      transform: translateY(1px);
    }
    .cw-btn-primary {
      background: var(--cw-gold);
      color: #09252a;
      border-color: var(--cw-gold);
      font-weight: 700;
    }
    .cw-btn-primary:hover {
      background: #e2b13b;
      border-color: #e2b13b;
    }
    .cw-pill {
      appearance: none;
      border: 1px solid var(--cw-border);
      background: var(--cw-glass);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      color: var(--cw-text);
      border-radius: 999px;
      padding: 7px 14px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
      transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
    }
    .cw-pill:hover {
      border-color: var(--cw-gold);
      background: rgba(14, 58, 65, 0.92);
    }
    .cw-pill.active {
      background: var(--cw-gold);
      color: #09252a;
      border-color: var(--cw-gold);
      font-weight: 700;
    }

    /* Title Overlay */
    .cw-title-overlay {
      position: fixed;
      inset: 0;
      z-index: 40;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      padding:
        max(24px, env(safe-area-inset-top))
        max(20px, env(safe-area-inset-right))
        max(24px, env(safe-area-inset-bottom))
        max(20px, env(safe-area-inset-left));
      background: radial-gradient(circle at 50% 45%, rgba(6, 26, 30, 0.16), rgba(6, 26, 30, 0.52));
      pointer-events: auto;
    }
    .cw-title-card {
      width: min(420px, 100%);
      border-radius: 18px;
      padding: 30px 28px;
      text-align: center;
    }
    .cw-title-eyebrow {
      font-size: 11px;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: var(--cw-gold);
      font-weight: 700;
      margin-bottom: 8px;
    }
    .cw-title-heading {
      margin: 0;
      font-size: clamp(26px, 4.4vw, 34px);
      font-weight: 700;
      letter-spacing: 0.06em;
      line-height: 1.1;
      color: var(--cw-text);
    }
    .cw-title-sub {
      margin: 10px 0 24px;
      font-size: 14px;
      line-height: 1.45;
      color: var(--cw-text-75);
    }
    .cw-title-actions {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .cw-title-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .cw-flyover-caption {
      position: fixed;
      left: max(18px, env(safe-area-inset-left));
      bottom: max(18px, env(safe-area-inset-bottom));
      padding: 7px 13px;
      border-radius: 999px;
      font-size: 12px;
      color: var(--cw-text-75);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      transition: opacity 0.25s ease;
    }
    .cw-flyover-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: var(--cw-gold);
      flex: none;
    }

    /* Side / Modal Panels (Customize & Settings) */
    .cw-panel-wrap {
      position: fixed;
      inset: 0;
      z-index: 40;
      pointer-events: auto;
      display: flex;
      padding:
        max(16px, env(safe-area-inset-top))
        max(16px, env(safe-area-inset-right))
        max(16px, env(safe-area-inset-bottom))
        max(16px, env(safe-area-inset-left));
    }
    .cw-panel-wrap.cw-align-right {
      justify-content: flex-end;
      align-items: center;
      pointer-events: none;
    }
    .cw-panel-wrap.cw-align-right .cw-panel {
      pointer-events: auto;
    }
    .cw-panel-wrap.cw-align-center {
      justify-content: center;
      align-items: center;
      background: rgba(6, 26, 30, 0.36);
    }
    .cw-panel {
      width: min(390px, 100%);
      max-height: 100%;
      border-radius: 16px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .cw-panel-wide {
      width: min(460px, 100%);
    }
    .cw-panel-head {
      padding: 16px 20px 12px;
      border-bottom: 1px solid var(--cw-border);
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
    }
    .cw-panel-title {
      margin: 0;
      font-size: 18px;
      font-weight: 700;
      color: var(--cw-text);
    }
    .cw-panel-sub {
      font-size: 12px;
      color: var(--cw-text-55);
    }
    .cw-panel-body {
      padding: 14px 20px;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .cw-panel-foot {
      padding: 12px 20px 16px;
      border-top: 1px solid var(--cw-border);
      display: flex;
      gap: 10px;
      justify-content: flex-end;
    }

    /* Customizer Controls */
    .cw-field {
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .cw-label-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 500;
      color: var(--cw-text-75);
    }
    .cw-label-val {
      color: var(--cw-gold);
      font-weight: 700;
      font-variant-numeric: tabular-nums;
    }
    .cw-swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    .cw-swatch {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 2px solid rgba(244, 239, 230, 0.24);
      cursor: pointer;
      padding: 0;
      transition: transform 0.12s ease, border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .cw-swatch:hover {
      transform: scale(1.08);
    }
    .cw-swatch.active {
      border-color: var(--cw-gold);
      box-shadow: 0 0 0 2px rgba(212, 162, 42, 0.45);
      transform: scale(1.08);
    }
    .cw-seg {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .cw-seg .cw-pill {
      padding: 6px 12px;
      font-size: 12px;
      background: rgba(244, 239, 230, 0.06);
      backdrop-filter: none;
    }
    .cw-seg .cw-pill.active {
      background: var(--cw-gold);
      color: #09252a;
    }

    /* Range & Checkbox */
    .cw-range {
      width: 100%;
      accent-color: var(--cw-gold);
      cursor: pointer;
    }
    .cw-check-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      font-size: 13px;
      color: var(--cw-text-75);
      cursor: pointer;
    }
    .cw-check-row input[type="checkbox"] {
      width: 16px;
      height: 16px;
      accent-color: var(--cw-gold);
      cursor: pointer;
    }
    .cw-section-sep {
      height: 1px;
      background: var(--cw-border);
      margin: 2px 0;
    }
    .cw-controls-list {
      font-size: 12px;
      line-height: 1.55;
      color: var(--cw-text-75);
    }
    .cw-controls-list strong {
      color: var(--cw-text);
      font-weight: 600;
    }
    .cw-credits-note {
      font-size: 11px;
      line-height: 1.45;
      color: var(--cw-text-55);
    }

    /* Play HUD */
    .cw-hud {
      position: fixed;
      inset: 0;
      z-index: 30;
      pointer-events: none;
    }
    .cw-hud-top-left {
      position: fixed;
      top: max(14px, env(safe-area-inset-top));
      left: max(14px, env(safe-area-inset-left));
      display: flex;
      gap: 8px;
      pointer-events: auto;
    }
    .cw-place-banner {
      position: fixed;
      top: max(14px, env(safe-area-inset-top));
      left: 50%;
      transform: translateX(-50%) translateY(-8px);
      padding: 8px 18px;
      border-radius: 999px;
      font-size: 14px;
      font-weight: 700;
      letter-spacing: 0.03em;
      color: var(--cw-text);
      border-color: rgba(212, 162, 42, 0.38);
      opacity: 0;
      transition: opacity 0.28s ease, transform 0.28s ease;
      pointer-events: none;
      white-space: nowrap;
      max-width: calc(100vw - 190px);
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .cw-place-banner.visible {
      opacity: 1;
      transform: translateX(-50%) translateY(0);
    }
    .cw-hud-bottom-left {
      position: fixed;
      left: max(14px, env(safe-area-inset-left));
      bottom: max(14px, env(safe-area-inset-bottom));
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      max-width: calc(100vw - 260px);
    }
    .cw-board-badge {
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      color: var(--cw-text-75);
      border: 1px solid var(--cw-border);
      background: var(--cw-glass-soft);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }
    .cw-board-badge.riding {
      color: #09252a;
      background: var(--cw-gold);
      border-color: var(--cw-gold);
    }
    .cw-hint-pill {
      padding: 5px 11px;
      border-radius: 999px;
      font-size: 12px;
      color: var(--cw-text-75);
      background: var(--cw-glass-soft);
      border: 1px solid var(--cw-border);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
    }

    /* Context Lost Overlay */
    .cw-context-lost {
      position: fixed;
      inset: 0;
      z-index: 100;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: rgba(6, 22, 26, 0.86);
      pointer-events: auto;
    }
    .cw-context-card {
      width: min(380px, 100%);
      border-radius: 16px;
      padding: 26px 24px;
      text-align: center;
    }
    .cw-context-card h2 {
      margin: 0 0 8px;
      font-size: 20px;
      color: var(--cw-text);
    }
    .cw-context-card p {
      margin: 0 0 18px;
      font-size: 13px;
      line-height: 1.5;
      color: var(--cw-text-75);
    }

    @media (max-width: 720px) {
      .cw-panel-wrap.cw-align-right {
        align-items: flex-end;
        justify-content: center;
      }
      .cw-panel-wrap.cw-align-right .cw-panel {
        max-height: 54vh;
        width: 100%;
      }
      .cw-hint-pill {
        display: none;
      }
      .cw-place-banner {
        top: max(54px, calc(env(safe-area-inset-top) + 44px));
        max-width: calc(100vw - 28px);
      }
    }
  `;
  document.head.appendChild(style);
}

export function createUI({
  player,
  audio,
  pins = [],
  initialWeather = 'Clear',
  onModeChange,
  onTimeChange,
  onLiveCycleChange,
  onQualityChange,
  onWeatherChange,
  onRingChimes,
  onToggleMap,
  onStartTimeTrial,
  onTogglePhotoMode,
} = {}) {
  injectStyles();

  let mode = 'title';
  let settingsReturnMode = 'title';
  let currentQuality = loadQuality();
  let placeHideTimer = null;
  let lastPlaceName = '';

  const root = el('div', 'cw-ui-root');

  // ---- 1. Title Overlay ----
  const titleOverlay = el('div', 'cw-title-overlay');
  const titleCard = el('div', 'cw-title-card cw-glass');
  const titleLogo = document.createElement('div');
  titleLogo.style.cssText = 'display:flex;justify-content:center;margin-bottom:10px;';
  titleLogo.innerHTML = `<svg width="46" height="46" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#006666" stroke="#d4a22a" stroke-width="3.5"/><path d="M13 24c10-7 28-7 38 0-8 1-14 4-19 8-5-4-11-7-19-8z" fill="#d4a22a"/><text x="32" y="47" text-anchor="middle" font-family="'DM Sans',system-ui,sans-serif" font-weight="800" font-size="14.5" letter-spacing="1" fill="#f5f2ea">UNCW</text></svg>`;
  titleCard.append(
    titleLogo,
    el('div', 'cw-title-eyebrow', 'UNC Wilmington'),
    el('h1', 'cw-title-heading', "CHANCELLOR'S WALK"),
    el('p', 'cw-title-sub', 'An Unofficial 3D Campus Simulator of UNC Wilmington'),
  );
  const titleActions = el('div', 'cw-title-actions');
  const playBtn = el('button', 'cw-btn cw-btn-primary', 'Play');
  const customizeBtn = el('button', 'cw-btn', 'Customize');
  const settingsBtn = el('button', 'cw-btn', 'Settings');
  const titleRow = el('div', 'cw-title-row');
  titleRow.append(customizeBtn, settingsBtn);
  titleActions.append(playBtn, titleRow);
  titleCard.append(titleActions);

  const flyoverCaption = el('div', 'cw-flyover-caption cw-glass cw-hidden');
  const flyoverDot = el('span', 'cw-flyover-dot');
  const flyoverText = el('span', '', '');
  flyoverCaption.append(flyoverDot, flyoverText);
  titleOverlay.append(titleCard, flyoverCaption);

  // ---- 2. Character Customizer Panel ----
  const customizerWrap = el('div', 'cw-panel-wrap cw-align-right cw-hidden');
  const customizerPanel = el('div', 'cw-panel cw-glass');
  const customizerHead = el('div', 'cw-panel-head');
  customizerHead.append(
    el('h2', 'cw-panel-title', 'Customize'),
    el('span', 'cw-panel-sub', 'Live Preview'),
  );
  const customizerBody = el('div', 'cw-panel-body');

  const initialAppearance = player?.character?.getAppearance?.() || {
    skin: '#e0b394',
    hair: '#3a2a20',
    hairStyle: 'short',
    top: '#006666',
    pants: '#2c3d4f',
    pack: '#d4a22a',
    board: '#006666',
  };
  let appearanceCfg = { ...initialAppearance };

  const swatchButtons = new Map();
  const hairStyleButtons = new Map();

  function applyCfg(patch) {
    appearanceCfg = { ...appearanceCfg, ...patch };
    player?.character?.applyAppearance?.(appearanceCfg);
    syncCustomizerControls();
  }

  function syncCustomizerControls() {
    for (const [key, btns] of swatchButtons.entries()) {
      const current = String(appearanceCfg[key] || '').toLowerCase();
      for (const { btn, hex } of btns) {
        btn.classList.toggle('active', hex.toLowerCase() === current);
      }
    }
    for (const [val, btn] of hairStyleButtons.entries()) {
      btn.classList.toggle('active', appearanceCfg.hairStyle === val);
    }
  }

  // Hair style segmented control
  const hairStyleField = el('div', 'cw-field');
  hairStyleField.append(el('div', 'cw-label-row', 'Hair Style'));
  const hairStyleSeg = el('div', 'cw-seg');
  for (const opt of HAIR_STYLES) {
    const btn = el('button', 'cw-pill', opt.label);
    btn.type = 'button';
    btn.addEventListener('click', () => applyCfg({ hairStyle: opt.value }));
    hairStyleButtons.set(opt.value, btn);
    hairStyleSeg.append(btn);
  }
  hairStyleField.append(hairStyleSeg);

  // Build swatch rows (insert Hair Style right after Skin)
  for (const group of SWATCH_GROUPS) {
    const field = el('div', 'cw-field');
    field.append(el('div', 'cw-label-row', group.label));
    const row = el('div', 'cw-swatches');
    const list = [];
    for (const c of group.colors) {
      const btn = el('button', 'cw-swatch');
      btn.type = 'button';
      btn.title = c.name;
      btn.setAttribute('aria-label', `${group.label}: ${c.name}`);
      btn.style.backgroundColor = c.hex;
      btn.addEventListener('click', () => applyCfg({ [group.key]: c.hex }));
      list.push({ btn, hex: c.hex });
      row.append(btn);
    }
    swatchButtons.set(group.key, list);
    field.append(row);
    customizerBody.append(field);
    if (group.key === 'skin') {
      customizerBody.append(hairStyleField);
    }
  }
  syncCustomizerControls();

  const customizerFoot = el('div', 'cw-panel-foot');
  const customBackBtn = el('button', 'cw-btn', 'Back');
  const customPlayBtn = el('button', 'cw-btn cw-btn-primary', 'Play');
  customizerFoot.append(customBackBtn, customPlayBtn);
  customizerPanel.append(customizerHead, customizerBody, customizerFoot);
  customizerWrap.append(customizerPanel);

  // ---- 3. Settings Panel ----
  const settingsWrap = el('div', 'cw-panel-wrap cw-align-center cw-hidden');
  const settingsPanel = el('div', 'cw-panel cw-panel-wide cw-glass');
  const settingsHead = el('div', 'cw-panel-head');
  settingsHead.append(
    el('h2', 'cw-panel-title', 'Settings'),
    el('span', 'cw-panel-sub', "Chancellor's Walk"),
  );
  const settingsBody = el('div', 'cw-panel-body');

  // Time of Day
  const timeField = el('div', 'cw-field');
  const timeLabelRow = el('div', 'cw-label-row');
  const timeClockVal = el('span', 'cw-label-val', formatClock(16.75));
  timeLabelRow.append(el('span', '', 'Time of Day'), timeClockVal);

  const timeSlider = el('input', 'cw-range');
  timeSlider.type = 'range';
  timeSlider.min = '0';
  timeSlider.max = '24';
  timeSlider.step = '0.25';
  timeSlider.value = '16.75';

  const presetRow = el('div', 'cw-seg');
  const presetButtons = [];
  function highlightPreset(hour) {
    for (const item of presetButtons) {
      item.btn.classList.toggle('active', Math.abs(item.hour - hour) < 0.05);
    }
  }
  for (const preset of TIME_PRESETS) {
    const btn = el('button', 'cw-pill', preset.label);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      syncTimeSlider(preset.hour);
      onTimeChange?.(preset.hour);
    });
    presetButtons.push({ btn, hour: preset.hour });
    presetRow.append(btn);
  }
  highlightPreset(16.75);

  timeSlider.addEventListener('input', () => {
    const h = parseFloat(timeSlider.value);
    timeClockVal.textContent = formatClock(h);
    highlightPreset(h);
    onTimeChange?.(h);
  });

  const liveCycleLabel = el('label', 'cw-check-row');
  const liveCycleCheck = document.createElement('input');
  liveCycleCheck.type = 'checkbox';
  liveCycleCheck.addEventListener('change', () => {
    onLiveCycleChange?.(liveCycleCheck.checked);
  });
  liveCycleLabel.append(el('span', '', 'Live Cycle (time advances automatically)'), liveCycleCheck);

  timeField.append(timeLabelRow, timeSlider, presetRow, liveCycleLabel);

  // Graphics Quality
  const qualityField = el('div', 'cw-field');
  qualityField.append(el('div', 'cw-label-row', 'Graphics Quality'));
  const qualityRow = el('div', 'cw-seg');
  const qualityButtons = new Map();
  function syncQualityButtons() {
    for (const [q, btn] of qualityButtons.entries()) {
      btn.classList.toggle('active', q === currentQuality);
    }
  }
  for (const q of VALID_QUALITIES) {
    const btn = el('button', 'cw-pill', q);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      currentQuality = q;
      saveQuality(q);
      syncQualityButtons();
      onQualityChange?.(q);
    });
    qualityButtons.set(q, btn);
    qualityRow.append(btn);
  }
  syncQualityButtons();
  qualityField.append(qualityRow);

  // Coastal Weather
  const weatherField = el('div', 'cw-field');
  weatherField.append(el('div', 'cw-label-row', 'Coastal Weather'));
  const weatherRow = el('div', 'cw-seg');
  const weatherButtons = new Map();
  let currentWeather = initialWeather;
  function syncWeatherButtons() {
    for (const [w, btn] of weatherButtons.entries()) {
      btn.classList.toggle('active', w === currentWeather);
    }
  }
  for (const w of ['Clear', 'Coastal Fog', 'Summer Squall']) {
    const btn = el('button', 'cw-pill', w);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      currentWeather = w;
      syncWeatherButtons();
      onWeatherChange?.(w);
    });
    weatherButtons.set(w, btn);
    weatherRow.append(btn);
  }
  syncWeatherButtons();
  weatherField.append(weatherRow);

  // Audio
  const audioField = el('div', 'cw-field');
  const audioLabelRow = el('div', 'cw-label-row');
  const initVol = typeof audio?.getVolume === 'function' ? audio.getVolume() : 0.45;
  const initMuted = typeof audio?.isMuted === 'function' ? audio.isMuted() : false;
  const volText = el('span', 'cw-label-val', `${Math.round(initVol * 100)}%`);
  audioLabelRow.append(el('span', '', 'Audio Volume'), volText);

  const volSlider = el('input', 'cw-range');
  volSlider.type = 'range';
  volSlider.min = '0';
  volSlider.max = '1';
  volSlider.step = '0.01';
  volSlider.value = String(initVol);
  volSlider.addEventListener('input', () => {
    const v = parseFloat(volSlider.value);
    volText.textContent = `${Math.round(v * 100)}%`;
    audio?.setVolume?.(v);
  });

  const muteLabel = el('label', 'cw-check-row');
  const muteCheck = document.createElement('input');
  muteCheck.type = 'checkbox';
  muteCheck.checked = initMuted;
  muteCheck.addEventListener('change', () => {
    audio?.setMuted?.(muteCheck.checked);
  });
  muteLabel.append(el('span', '', 'Mute All Audio'), muteCheck);
  const chimesBtn = el('button', 'cw-pill', 'Ring Clock Tower Chimes');
  chimesBtn.type = 'button';
  chimesBtn.style.marginTop = '8px';
  chimesBtn.addEventListener('click', () => onRingChimes?.());
  audioField.append(audioLabelRow, volSlider, muteLabel, chimesBtn);

  // Controls & Credits
  const controlsBox = el('div', 'cw-controls-list');
  controlsBox.innerHTML =
    '<strong>Controls:</strong> Click canvas to look · <strong>WASD / Arrows</strong> Move · ' +
    '<strong>Shift</strong> Sprint / Kick-Push · <strong>Space</strong> Jump · ' +
    '<strong>B</strong> Longboard · <strong>P</strong> Photo Mode · <strong>M</strong> Map · <strong>Esc</strong> Settings';

  const creditsBox = el(
    'div',
    'cw-credits-note',
    'Map data © OpenStreetMap contributors · Elevation via Open-Meteo / Copernicus DEM · Built with Campus Toolkit (stanfordsimulator.com)',
  );

  settingsBody.append(
    timeField,
    el('div', 'cw-section-sep'),
    weatherField,
    el('div', 'cw-section-sep'),
    qualityField,
    el('div', 'cw-section-sep'),
    audioField,
    el('div', 'cw-section-sep'),
    controlsBox,
    creditsBox,
  );

  const settingsFoot = el('div', 'cw-panel-foot');
  const settingsBackBtn = el('button', 'cw-btn cw-btn-primary', 'Back');
  settingsFoot.append(settingsBackBtn);
  settingsPanel.append(settingsHead, settingsBody, settingsFoot);
  settingsWrap.append(settingsPanel);

  // ---- 4. Play HUD ----
  const playHud = el('div', 'cw-hud cw-hidden');
  const topLeft = el('div', 'cw-hud-top-left');
  const hudMenuBtn = el('button', 'cw-pill', 'Menu');
  const hudMapBtn = el('button', 'cw-pill', 'Map (M)');
  const hudTrialBtn = el('button', 'cw-pill', 'Time Trial');
  const hudPhotoBtn = el('button', 'cw-pill', 'Photo (P)');
  topLeft.append(hudMenuBtn, hudMapBtn, hudTrialBtn, hudPhotoBtn);

  const placeBanner = el('div', 'cw-place-banner cw-glass');

  const bottomLeft = el('div', 'cw-hud-bottom-left');
  const boardBadge = el('div', 'cw-board-badge', 'On Foot');
  const hintPill = el(
    'div',
    'cw-hint-pill',
    'Click to look · WASD Walk · Shift Run · Space Jump · B Longboard',
  );
  bottomLeft.append(boardBadge, hintPill);
  playHud.append(topLeft, placeBanner, bottomLeft);

  // ---- 5. Context Lost Overlay ----
  const contextLostOverlay = el('div', 'cw-context-lost cw-hidden');
  const contextCard = el('div', 'cw-context-card cw-glass');
  const contextTitle = el('h2', '', 'Graphics Context Lost');
  const contextMsg = el(
    'p',
    '',
    'Your browser paused or reset the 3D WebGL context. Reload the page to restore the campus.',
  );
  const reloadBtn = el('button', 'cw-btn cw-btn-primary', 'Reload');
  reloadBtn.addEventListener('click', () => location.reload());
  contextCard.append(contextTitle, contextMsg, reloadBtn);
  contextLostOverlay.append(contextCard);

  root.append(titleOverlay, customizerWrap, settingsWrap, playHud, contextLostOverlay);
  document.body.appendChild(root);

  // ---- Mode Transitions ----
  function renderMode() {
    titleOverlay.classList.toggle('cw-hidden', mode !== 'title');
    customizerWrap.classList.toggle('cw-hidden', mode !== 'customize');
    settingsWrap.classList.toggle('cw-hidden', mode !== 'settings');
    playHud.classList.toggle('cw-hidden', mode !== 'play');
    settingsBackBtn.textContent = settingsReturnMode === 'play' ? 'Resume' : 'Back';
  }

  function setMode(nextMode) {
    if (!VALID_MODES.has(nextMode)) return;
    const prevMode = mode;
    if (nextMode === 'settings' && prevMode !== 'settings') {
      settingsReturnMode = prevMode === 'play' ? 'play' : 'title';
    }
    mode = nextMode;
    renderMode();
    if (prevMode !== mode) {
      onModeChange?.(mode);
    }
  }

  // Wire button clicks
  playBtn.addEventListener('click', () => setMode('play'));
  customizeBtn.addEventListener('click', () => setMode('customize'));
  settingsBtn.addEventListener('click', () => setMode('settings'));

  customBackBtn.addEventListener('click', () => setMode('title'));
  customPlayBtn.addEventListener('click', () => setMode('play'));

  settingsBackBtn.addEventListener('click', () => setMode(settingsReturnMode));

  hudMenuBtn.addEventListener('click', () => setMode('settings'));
  hudMapBtn.addEventListener('click', () => onToggleMap?.());
  hudTrialBtn.addEventListener('click', () => onStartTimeTrial?.());
  hudPhotoBtn.addEventListener('click', () => onTogglePhotoMode?.());

  // ---- Public Helpers ----
  function showPlace(name) {
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) {
      lastPlaceName = '';
      placeBanner.classList.remove('visible');
      return;
    }
    if (clean === lastPlaceName && placeBanner.classList.contains('visible')) return;
    lastPlaceName = clean;
    placeBanner.textContent = clean;
    placeBanner.classList.add('visible');
    if (placeHideTimer) clearTimeout(placeHideTimer);
    placeHideTimer = setTimeout(() => {
      placeBanner.classList.remove('visible');
    }, 3600);
  }

  function setFlyoverLabel(name) {
    const clean = typeof name === 'string' ? name.trim() : '';
    if (!clean) {
      flyoverCaption.classList.add('cw-hidden');
      flyoverText.textContent = '';
      return;
    }
    flyoverText.textContent = `Flyover · ${clean}`;
    flyoverCaption.classList.remove('cw-hidden');
  }

  function updateBoardState(riding, speedMps = 0) {
    const isRiding = Boolean(riding);
    const mph = Math.round(speedMps * 2.237);
    boardBadge.textContent = isRiding ? (mph > 0 ? `Longboard · ${mph} mph` : 'Longboard') : 'On Foot';
    boardBadge.classList.toggle('riding', isRiding);
  }

  function showContextLost() {
    contextLostOverlay.classList.remove('cw-hidden');
  }

  function syncTimeSlider(hour) {
    const h = ((Number(hour) % 24) + 24) % 24;
    if (!Number.isFinite(h)) return;
    timeSlider.value = String(h);
    timeClockVal.textContent = formatClock(h);
    highlightPreset(h);
  }

  renderMode();

  return {
    getMode: () => mode,
    setMode,
    setHudVisible(v) { playHud.classList.toggle('cw-hidden', !v || mode !== 'play'); },
    syncWeather(w) { currentWeather = w; syncWeatherButtons(); },
    showPlace,
    setFlyoverLabel,
    updateBoardState,
    showContextLost,
    syncTimeSlider,
  };
}

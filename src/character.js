// character.js: stylized low-poly articulated student character + longboard rig.
// Uses one shared solidMaterial() and repaints vertex colors in-place on customization.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint } from './look.js';

const STORAGE_KEY = 'cw_appearance_v1';
const HAIR_STYLES = new Set(['short', 'long', 'cap']);

export const DEFAULT_APPEARANCE = {
  skin: '#e0b394',
  hair: '#3a2a20',
  hairStyle: 'short',
  top: '#006666',
  pants: '#2c3d4f',
  pack: '#d4a22a',
  board: '#006666',
};

function sanitizeAppearance(raw) {
  const out = { ...DEFAULT_APPEARANCE };
  if (!raw || typeof raw !== 'object') return out;
  for (const k of ['skin', 'hair', 'top', 'pants', 'pack', 'board']) {
    if (typeof raw[k] === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw[k].trim())) {
      out[k] = raw[k].trim();
    }
  }
  if (HAIR_STYLES.has(raw.hairStyle)) out.hairStyle = raw.hairStyle;
  return out;
}

export function loadAppearance() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? sanitizeAppearance(JSON.parse(raw)) : { ...DEFAULT_APPEARANCE };
  } catch {
    return { ...DEFAULT_APPEARANCE };
  }
}

export function saveAppearance(cfg) {
  const next = sanitizeAppearance(cfg);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota / privacy mode errors
  }
  return next;
}

const _tmpColor = new THREE.Color();

export function createCharacter(initialConfig = loadAppearance()) {
  const mat = solidMaterial();
  const colorBindings = []; // { attr, spans: [{ offset, count, key, shade }] }
  let config = sanitizeAppearance(initialConfig);

  function buildMesh(parts) {
    const geos = [];
    const spans = [];
    let offset = 0;
    for (const { geo, key, shade = 1 } of parts) {
      const hex = config[key] || key;
      _tmpColor.set(hex).multiplyScalar(shade);
      paint(geo, _tmpColor);
      const count = geo.attributes.position.count;
      if (key in DEFAULT_APPEARANCE) spans.push({ offset, count, key, shade });
      offset += count;
      geos.push(geo);
    }
    const merged = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (spans.length) colorBindings.push({ attr: merged.attributes.color, spans });
    return new THREE.Mesh(merged, mat);
  }

  const box = (w, h, d, x = 0, y = 0, z = 0, rx = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rx) g.rotateX(rx);
    return g.translate(x, y, z);
  };
  const cyl = (rt, rb, h, seg, x = 0, y = 0, z = 0, rz = 0) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (rz) g.rotateZ(rz);
    return g.translate(x, y, z);
  };

  // ---- Root & Stance Hierarchy
  // Facing is -Z (nose of board, face, toes); +Z is rear (backpack, hood, heels).
  const root = new THREE.Group();
  const stanceGroup = new THREE.Group();
  root.add(stanceGroup);

  // ---- Upper Body (origin at waist y = 0.78)
  const bodyGroup = new THREE.Group();
  bodyGroup.position.set(0, 0.78, 0);
  stanceGroup.add(bodyGroup);

  const torsoMesh = buildMesh([
    // Hoodie / tee torso
    { geo: box(0.42, 0.52, 0.24, 0, 0.27, 0), key: 'top', shade: 1.0 },
    // Front kangaroo pocket
    { geo: box(0.28, 0.15, 0.03, 0, 0.13, -0.125), key: 'top', shade: 0.88 },
    // Hood resting behind collar
    { geo: box(0.28, 0.11, 0.14, 0, 0.50, 0.11, 0.35), key: 'top', shade: 0.90 },
    // Backpack main + front pocket + shoulder straps
    { geo: box(0.32, 0.38, 0.16, 0, 0.29, 0.19), key: 'pack', shade: 1.0 },
    { geo: box(0.25, 0.14, 0.05, 0, 0.20, 0.28), key: 'pack', shade: 0.86 },
    { geo: box(0.05, 0.34, 0.27, -0.13, 0.32, 0.01), key: 'pack', shade: 0.82 },
    { geo: box(0.05, 0.34, 0.27, 0.13, 0.32, 0.01), key: 'pack', shade: 0.82 },
  ]);
  bodyGroup.add(torsoMesh);

  // ---- Head & Hair Variants (origin at base of neck)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.54, 0);
  bodyGroup.add(headGroup);

  const headMesh = buildMesh([
    { geo: cyl(0.075, 0.085, 0.10, 8, 0, 0.03, 0), key: 'skin', shade: 0.94 },
    { geo: box(0.26, 0.27, 0.26, 0, 0.19, 0), key: 'skin', shade: 1.0 },
    { geo: box(0.034, 0.04, 0.014, -0.055, 0.19, -0.132), key: '#1f2328' },
    { geo: box(0.034, 0.04, 0.014, 0.055, 0.19, -0.132), key: '#1f2328' },
  ]);
  headGroup.add(headMesh);

  const hairGroups = {
    short: buildMesh([
      { geo: box(0.28, 0.085, 0.28, 0, 0.32, 0.01), key: 'hair', shade: 1.0 },
      { geo: box(0.284, 0.14, 0.16, 0, 0.23, 0.07), key: 'hair', shade: 0.95 },
      { geo: box(0.23, 0.055, 0.07, 0, 0.29, -0.115), key: 'hair', shade: 1.02 },
    ]),
    long: buildMesh([
      { geo: box(0.285, 0.09, 0.285, 0, 0.32, 0.01), key: 'hair', shade: 1.0 },
      { geo: box(0.29, 0.34, 0.13, 0, 0.13, 0.10), key: 'hair', shade: 0.94 },
      { geo: box(0.05, 0.25, 0.12, -0.13, 0.16, -0.02), key: 'hair', shade: 0.98 },
      { geo: box(0.05, 0.25, 0.12, 0.13, 0.16, -0.02), key: 'hair', shade: 0.98 },
    ]),
    cap: buildMesh([
      { geo: box(0.27, 0.09, 0.18, 0, 0.22, 0.05), key: 'hair', shade: 0.95 },
      { geo: box(0.285, 0.11, 0.285, 0, 0.31, 0), key: 'top', shade: 1.0 },
      { geo: box(0.26, 0.024, 0.15, 0, 0.265, -0.18), key: 'pack', shade: 0.95 },
    ]),
  };
  headGroup.add(hairGroups.short, hairGroups.long, hairGroups.cap);

  // ---- Arms (pivot at shoulders)
  function makeArm(x) {
    const arm = new THREE.Group();
    arm.position.set(x, 0.47, 0);
    arm.add(buildMesh([
      { geo: box(0.115, 0.27, 0.115, 0, -0.12, 0), key: 'top', shade: 0.96 },
      { geo: box(0.095, 0.22, 0.095, 0, -0.35, 0), key: 'skin', shade: 1.0 },
    ]));
    return arm;
  }
  const leftArm = makeArm(-0.27);
  const rightArm = makeArm(0.27);
  bodyGroup.add(leftArm, rightArm);

  // ---- Legs (pivot at hips, with knee sub-group + sneakers)
  function makeLeg(x) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.78, 0);
    hip.add(buildMesh([
      { geo: box(0.15, 0.40, 0.16, 0, -0.20, 0), key: 'pants', shade: 1.0 },
    ]));
    const knee = new THREE.Group();
    knee.position.set(0, -0.38, 0);
    knee.add(buildMesh([
      { geo: box(0.135, 0.34, 0.145, 0, -0.17, 0), key: 'pants', shade: 0.94 },
      { geo: box(0.145, 0.08, 0.24, 0, -0.35, -0.04), key: '#f2ece1' },
      { geo: box(0.15, 0.025, 0.25, 0, -0.3875, -0.04), key: '#24292e' },
    ]));
    hip.add(knee);
    return { hip, knee };
  }
  const leftLegObj = makeLeg(-0.11);
  const rightLegObj = makeLeg(0.11);
  const leftLeg = leftLegObj.hip;
  const rightLeg = rightLegObj.hip;
  stanceGroup.add(leftLeg, rightLeg);

  // ---- Longboard (underfoot at y = 0.08, hidden by default)
  const boardGroup = new THREE.Group();
  boardGroup.position.set(0, 0.08, 0);
  boardGroup.visible = false;
  boardGroup.add(buildMesh([
    // Pintail / cruiser deck
    { geo: box(0.26, 0.022, 0.96, 0, 0, 0), key: 'board', shade: 1.0 },
    { geo: box(0.19, 0.022, 0.12, 0, 0, -0.52), key: 'board', shade: 0.95 },
    { geo: box(0.19, 0.022, 0.12, 0, 0, 0.52), key: 'board', shade: 0.95 },
    // Dark grip tape strip
    { geo: box(0.22, 0.005, 0.94, 0, 0.013, 0), key: '#1e2226' },
    // Front & rear trucks
    { geo: box(0.24, 0.028, 0.04, 0, -0.025, -0.36), key: '#aeb6bf' },
    { geo: box(0.24, 0.028, 0.04, 0, -0.025, 0.36), key: '#aeb6bf' },
    // 4 urethane wheels (bottom at y = 0.08 - 0.044 - 0.036 = 0)
    { geo: cyl(0.036, 0.036, 0.038, 10, -0.135, -0.044, -0.36, Math.PI / 2), key: '#e09f3e' },
    { geo: cyl(0.036, 0.036, 0.038, 10, 0.135, -0.044, -0.36, Math.PI / 2), key: '#e09f3e' },
    { geo: cyl(0.036, 0.036, 0.038, 10, -0.135, -0.044, 0.36, Math.PI / 2), key: '#e09f3e' },
    { geo: cyl(0.036, 0.036, 0.038, 10, 0.135, -0.044, 0.36, Math.PI / 2), key: '#e09f3e' },
  ]));
  root.add(boardGroup);

  function applyAppearance(cfg = {}) {
    config = sanitizeAppearance({ ...config, ...cfg });
    for (const { attr, spans } of colorBindings) {
      const arr = attr.array;
      for (const { offset, count, key, shade } of spans) {
        _tmpColor.set(config[key]).multiplyScalar(shade);
        for (let i = 0; i < count; i++) {
          const idx = (offset + i) * 3;
          arr[idx] = _tmpColor.r;
          arr[idx + 1] = _tmpColor.g;
          arr[idx + 2] = _tmpColor.b;
        }
      }
      attr.needsUpdate = true;
    }
    hairGroups.short.visible = config.hairStyle === 'short';
    hairGroups.long.visible = config.hairStyle === 'long';
    hairGroups.cap.visible = config.hairStyle === 'cap';
    saveAppearance(config);
    return { ...config };
  }

  function setPose({
    phase = 0,
    speedRatio = 0,
    ground = true,
    riding = false,
    lean = 0,
    pushPulse = 0,
  } = {}) {
    boardGroup.visible = !!riding;

    if (!riding) {
      root.rotation.z = 0;
      const clampedSpeed = Math.min(1.5, Math.max(0, speedRatio));
      const swing = Math.sin(phase * Math.PI * 2) * Math.min(1, clampedSpeed);
      stanceGroup.position.y = ground ? Math.abs(swing) * 0.045 : 0;

      bodyGroup.rotation.set(
        -Math.min(0.16, Math.max(0, clampedSpeed - 0.85) * 0.14),
        0,
        0,
      );
      headGroup.rotation.set(0, 0, 0);

      leftArm.rotation.set(-swing * 0.55, 0, 0.06);
      rightArm.rotation.set(swing * 0.55, 0, -0.06);

      leftLeg.position.set(-0.11, 0.78, 0);
      rightLeg.position.set(0.11, 0.78, 0);
      leftLeg.rotation.set(swing * 0.65, 0, 0);
      rightLeg.rotation.set(-swing * 0.65, 0, 0);
      leftLegObj.knee.rotation.x = -(Math.max(0, -swing) * 0.35 + (ground ? 0.04 : 0.35));
      rightLegObj.knee.rotation.x = -(Math.max(0, swing) * 0.35 + (ground ? 0.04 : 0.35));
      return;
    }

    // Longboarding sideways cruiser stance
    root.rotation.z = lean;
    const kick = pushPulse > 0 ? Math.sin(Math.min(1, pushPulse) * Math.PI) : 0;
    stanceGroup.position.y = 0.055 - kick * 0.03;

    bodyGroup.rotation.set(-0.12 - kick * 0.08, -Math.PI * 0.36, 0);
    headGroup.rotation.set(0.08, Math.PI * 0.30, 0);

    leftArm.rotation.set(0.15, 0, 0.42 - lean * 0.5);
    rightArm.rotation.set(-0.15, 0, -0.42 - lean * 0.5);

    leftLeg.position.set(-0.02, 0.78, -0.22);
    leftLeg.rotation.set(0.26, -0.55, 0);
    leftLegObj.knee.rotation.x = -0.36;

    if (kick > 0.01) {
      // Kick-push leg off the right side of the deck
      rightLeg.position.set(0.20, 0.78, 0.05);
      rightLeg.rotation.set(0.22 - kick * 0.72, 0, -0.08);
      rightLegObj.knee.rotation.x = -0.18 - kick * 0.24;
    } else {
      rightLeg.position.set(0.02, 0.78, 0.22);
      rightLeg.rotation.set(-0.20, -1.15, 0);
      rightLegObj.knee.rotation.x = -0.32;
    }
  }

  // Apply initial hair visibility & normalize stored config without overwriting unless needed
  hairGroups.short.visible = config.hairStyle === 'short';
  hairGroups.long.visible = config.hairStyle === 'long';
  hairGroups.cap.visible = config.hairStyle === 'cap';

  return {
    root,
    bodyGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    boardGroup,
    applyAppearance,
    setPose,
    getAppearance: () => ({ ...config }),
  };
}

// landmarks/randall-library.js: William Madison Randall Library (OSM w309001930)
// Three-part campus landmark aligned to building.rings[0]:
//   - West Wing: Discovery Hall (modern 4-story brick & coastal-glass curtain-wall expansion)
//   - Center: "The Link" (full-height transparent glass atrium + Chancellor's Walk colonnade & canopy)
//   - East Wing: Original Randall Hall (Georgian red-brick wing with vertical brick piers & recessed bays)
// Built as a single merged vertex-colored THREE.Mesh (1 draw call, ~3,000 tris).

function toPointPairs(ring) {
  if (!ring || ring.length === 0) return [];
  if (Array.isArray(ring[0])) return ring;
  const pts = [];
  for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
  return pts;
}

function computeOBB(ring, fallbackBox) {
  const pts = toPointPairs(ring);
  if (pts.length < 3) {
    const [x0, z0, x1, z1] = fallbackBox;
    return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0, angle: 0 };
  }

  // Primary orientation from longest footprint edge, normalized so +X faces roughly East
  // and +Z faces roughly South-Southeast toward Chancellor's Walk.
  let bestLen = -1;
  let theta = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len > bestLen) {
      bestLen = len;
      theta = Math.atan2(dz, dx);
    }
  }
  if (Math.cos(theta) < 0) theta += Math.PI;

  const ux = Math.cos(theta), uz = Math.sin(theta);
  let uMin = Infinity, uMax = -Infinity, vMin = Infinity, vMax = -Infinity;
  for (const [x, z] of pts) {
    const u = x * ux + z * uz;
    const v = -x * uz + z * ux;
    if (u < uMin) uMin = u;
    if (u > uMax) uMax = u;
    if (v < vMin) vMin = v;
    if (v > vMax) vMax = v;
  }

  const cu = (uMin + uMax) / 2;
  const cv = (vMin + vMax) / 2;
  return {
    cx: cu * ux - cv * uz,
    cz: cu * uz + cv * ux,
    w: uMax - uMin,
    d: vMax - vMin,
    angle: -theta,
  };
}

export default function build({ THREE, building, palette, paint, mergeGeometries, material }) {
  const { cx, cz, w: W, d: D, angle } = computeOBB(building.rings?.[0], building.box);
  const y0 = building.base;
  const H = building.h || 19;

  const colBrick = palette.wall || '#9e4b3a';
  const colBrickLight = palette.wallBrickLight || '#b35c47';
  const colTrim = palette.trim || '#f3ece1';
  const colBase = palette.base || '#7d5347';
  const colRoof = palette.roof || '#4d5962';
  const colRoofPitched = palette.roofPitched || '#5d6870';
  const colGlass = palette.glass || '#3c4e59';
  const colPaving = palette.paving || palette.path || '#dfd7c8';

  const parts = [];
  const addBox = (w, h, d, x, y, z, hex) => {
    if (w <= 0 || h <= 0 || d <= 0) return;
    let g = new THREE.BoxGeometry(w, h, d);
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    g.translate(x, y + h / 2, z);
    parts.push(paint(g, hex));
  };

  // --- 1. Plinth, Base Course & Chancellor's Walk Entry Plaza ---
  const plinthTop = 0.7;
  const plinthH = plinthTop + 0.8; // sunk -0.8 m into terrain slope
  const wMain = W - 2.6;
  const dMain = D - 4.4;
  addBox(wMain, plinthH, dMain, 0, -0.8, 0, colBase);
  // Side stair/service projections matching footprint ears
  addBox(2.2, plinthH, 15.2, -wMain / 2 - 0.9, -0.8, 0, colBase);
  addBox(2.2, plinthH, 14.0, wMain / 2 + 0.9, -0.8, -0.6, colBase);

  // Broad entry terrace & steps on +Z (facing Chancellor's Walk)
  const plazaW = W * 0.50;
  const plazaZ0 = dMain / 2 - 0.5;
  addBox(plazaW, 1.15, 7.2, -W * 0.02, -0.8, plazaZ0 + 3.6, colPaving);
  addBox(plazaW * 0.78, 0.95, 1.3, -W * 0.02, -0.8, plazaZ0 + 7.85, colPaving);
  addBox(plazaW * 0.72, 0.75, 1.3, -W * 0.02, -0.8, plazaZ0 + 9.15, colPaving);

  // --- 2. West Wing: Discovery Hall (Modern 4-Story Brick & Curtain-Wall Expansion) ---
  const wW = W * 0.39;
  const xW = -W * 0.29;
  const dW = D * 0.90;
  const hW = H * 0.86;
  const wallY = plinthTop;

  // Recessed dark coastal glass curtain-wall core
  addBox(wW - 1.0, hW - 0.4, dW - 1.0, xW, wallY, 0, colGlass);

  // Corner brick anchor masses (proud of glass by 0.5 m)
  const cornerW = 6.2;
  const cornerD = 7.4;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      addBox(
        cornerW, hW, cornerD,
        xW + sx * (wW / 2 - cornerW / 2), wallY, sz * (dW / 2 - cornerD / 2),
        colBrick
      );
    }
  }
  // West end wall & stair/service ear
  addBox(4.2, hW, dW - 2 * cornerD + 0.4, xW - wW / 2 + 2.1, wallY, 0, colBrick);
  addBox(2.0, hW * 0.92, 14.6, xW - wW / 2 - 0.9, wallY, 0, colBrickLight);
  // West facade vertical glass slit & trim frame
  addBox(0.35, hW - 2.6, 5.4, xW - wW / 2 - 1.9, wallY + 1.2, 0, colGlass);
  addBox(0.45, 0.4, 6.2, xW - wW / 2 - 1.95, wallY + hW * 0.92 - 0.4, 0, colTrim);

  // Rhythmic vertical brick piers & curtain-wall mullions on South (+Z) and North (-Z)
  const westSpan = wW - 2 * cornerW;
  const westBays = 4;
  const bayStepW = westSpan / westBays;
  for (const sz of [-1, 1]) {
    const faceZ = sz * (dW / 2 - 0.1);
    for (let i = 1; i < westBays; i++) {
      const px = xW - westSpan / 2 + i * bayStepW;
      addBox(1.15, hW, 0.9, px, wallY, faceZ, colBrick);
    }
    // Slender cream aluminum mullions inside each curtain-wall bay (proud of glass)
    for (let i = 0; i < westBays; i++) {
      const bx = xW - westSpan / 2 + (i + 0.5) * bayStepW;
      for (const mOff of [-0.28, 0, 0.28]) {
        addBox(0.16, hW - 0.8, 0.24, bx + mOff * bayStepW, wallY + 0.4, sz * (dW / 2 - 0.45), colTrim);
      }
    }
    // Horizontal 4-story spandrel bands across curtain walls
    for (const frac of [0.26, 0.51, 0.76]) {
      addBox(westSpan + 0.2, 0.42, 0.28, xW, wallY + hW * frac, sz * (dW / 2 - 0.45), colTrim);
    }
  }

  // West Wing crisp white cornice, parapet & slate roof
  addBox(wW + 0.5, 0.55, dW + 0.5, xW, wallY + hW, 0, colTrim);
  addBox(wW + 0.1, 0.50, dW + 0.1, xW, wallY + hW + 0.55, 0, colBrick);
  addBox(wW - 1.2, 0.25, dW - 1.2, xW, wallY + hW + 0.90, 0, colRoof);

  // --- 3. Central "Link" Atrium (Full-Height Glass Connector & Colonnade) ---
  const wL = W * 0.19;
  const xL = -W * 0.015;
  const dL = D * 0.96;
  const hL = H * 0.94;

  // Full-height transparent dark coastal glass volume
  addBox(wL - 0.4, hL, dL - 0.4, xL, wallY, 0, colGlass);

  // Bold cream GFRC portal frame piers at Link edges + curtain-wall mullions
  for (const sz of [-1, 1]) {
    const faceZ = sz * (dL / 2 - 0.15);
    for (const sx of [-1, 1]) {
      addBox(0.95, hL, 0.7, xL + sx * (wL / 2 - 0.5), wallY, faceZ, colTrim);
    }
    for (let i = 1; i <= 4; i++) {
      const mx = xL - wL / 2 + (i / 5) * wL;
      addBox(0.20, hL - 0.4, 0.36, mx, wallY + 0.2, faceZ, colTrim);
    }
    for (const frac of [0.24, 0.48, 0.72]) {
      addBox(wL - 0.6, 0.26, 0.34, xL, wallY + hL * frac, faceZ, colTrim);
    }
  }
  // Link crisp white cornice & roof deck
  addBox(wL + 0.6, 0.60, dL + 0.6, xL, wallY + hL, 0, colTrim);
  addBox(wL - 0.6, 0.25, dL - 0.6, xL, wallY + hL + 0.45, 0, colRoof);

  // Grand Entry Canopy & Colonnade facing Chancellor's Walk (+Z)
  const colCount = 6;
  const colonnadeW = wL + 11.0;
  const canopyZ = dL / 2 + 2.4;
  const colY = 0.35; // stands on entry terrace
  const colH = 7.0;
  for (let i = 0; i < colCount; i++) {
    const cxCol = xL - colonnadeW / 2 + 1.2 + (i / (colCount - 1)) * (colonnadeW - 2.4);
    addBox(1.05, 0.50, 1.05, cxCol, colY, canopyZ + 1.6, colBase);
    addBox(0.75, colH - 0.85, 0.75, cxCol, colY + 0.50, canopyZ + 1.6, colTrim);
    addBox(0.98, 0.35, 0.98, cxCol, colY + colH - 0.35, canopyZ + 1.6, colTrim);
  }
  // Cantilevered canopy slab, fascia & dark slate cap
  addBox(colonnadeW, 0.28, 5.4, xL, colY + colH, canopyZ - 0.2, colRoof);
  addBox(colonnadeW + 0.3, 0.65, 5.7, xL, colY + colH + 0.28, canopyZ - 0.2, colTrim);
  addBox(colonnadeW - 0.2, 0.20, 5.2, xL, colY + colH + 0.93, canopyZ - 0.2, colRoof);
  // Recessed entry vestibule doors under canopy
  addBox(7.2, 3.6, 0.45, xL, colY, dL / 2 + 0.05, colGlass);
  addBox(7.6, 0.30, 0.60, xL, colY + 3.6, dL / 2 + 0.05, colTrim);

  // --- 4. East Wing: Original Randall Hall (Georgian Red-Brick Wing) ---
  const wE = W * 0.42;
  const xE = W * 0.275;
  const dE = D * 0.90;
  const hE = H * 0.82;

  // Recessed brick core + slightly proud dark glass layer behind vertical brick piers
  addBox(wE - 1.4, hE, dE - 1.4, xE, wallY, 0, colBrick);
  addBox(wE - 1.0, hE - 2.6, dE - 1.0, xE, wallY + 1.4, 0, colGlass);

  // Horizontal brick spandrels (proud of glass by 0.2 m)
  addBox(wE - 0.6, 1.5, dE - 0.6, xE, wallY, 0, colBrick);
  for (const frac of [0.27, 0.52, 0.77]) {
    addBox(wE - 0.6, 1.25, dE - 0.6, xE, wallY + hE * frac, 0, colBrick);
  }
  addBox(wE - 0.6, 1.1, dE - 0.6, xE, wallY + hE - 1.1, 0, colBrick);

  // Rhythmic vertical brick piers (proud of spandrels & glass) on South (+Z) and North (-Z)
  const eastPiers = 8;
  for (const sz of [-1, 1]) {
    const faceZ = sz * (dE / 2 - 0.15);
    for (let i = 0; i <= eastPiers; i++) {
      const px = xE - wE / 2 + 1.2 + (i / eastPiers) * (wE - 2.4);
      const pw = (i === 0 || i === eastPiers) ? 2.8 : 1.35;
      addBox(pw, hE, 0.85, px, wallY, faceZ, colBrick);
    }
  }
  // Vertical brick piers on East (+X) facade + East stair/service ear
  const eastSidePiers = 5;
  for (let i = 0; i <= eastSidePiers; i++) {
    const pz = -dE / 2 + 1.2 + (i / eastSidePiers) * (dE - 2.4);
    const pd = (i === 0 || i === eastSidePiers) ? 2.8 : 1.4;
    addBox(0.85, hE, pd, xE + wE / 2 - 0.15, wallY, pz, colBrick);
  }
  addBox(2.0, hE * 0.90, 13.4, xE + wE / 2 + 0.9, wallY, -0.6, colBrick);
  addBox(0.4, 0.4, 13.8, xE + wE / 2 + 1.95, wallY + hE * 0.90 - 0.4, -0.6, colTrim);

  // Ground-floor cream belt course, roofline cornice, brick parapet & slate roof
  addBox(wE + 0.15, 0.35, dE + 0.15, xE, wallY + 4.2, 0, colTrim);
  addBox(wE + 0.6, 0.60, dE + 0.6, xE, wallY + hE, 0, colTrim);
  addBox(wE + 0.1, 0.55, dE + 0.1, xE, wallY + hE + 0.60, 0, colBrick);
  addBox(wE - 1.2, 0.25, dE - 1.2, xE, wallY + hE + 0.95, 0, colRoof);

  // --- 5. Stepped Roof & Clerestory Monitor ---
  // Central Link Clerestory Skylight Monitor (reaches full building height H + 0.6 m)
  const clereY = wallY + hL + 0.60;
  const clereH = Math.max(1.5, H - hL + 0.3);
  const clereW = wL * 0.82;
  const clereD = dL * 0.72;
  addBox(clereW, clereH, clereD, xL, clereY, 0, colGlass);
  for (const sx of [-1, 1]) {
    addBox(0.45, clereH, clereD + 0.2, xL + sx * (clereW / 2), clereY, 0, colTrim);
  }
  addBox(clereW + 1.2, 0.35, clereD + 1.2, xL, clereY + clereH, 0, colTrim);
  addBox(clereW + 0.6, 0.55, clereD + 0.6, xL, clereY + clereH + 0.35, 0, colRoofPitched);

  // Discovery Hall stepped mechanical / skylight penthouse
  const pentWY = wallY + hW + 1.05;
  addBox(wW * 0.52, 1.9, dW * 0.42, xW, pentWY, 0, colRoof);
  addBox(wW * 0.52 + 0.4, 0.30, dW * 0.42 + 0.4, xW, pentWY + 1.9, 0, colTrim);
  addBox(wW * 0.46, 0.35, dW * 0.36, xW, pentWY + 2.2, 0, colRoofPitched);

  // Original Randall Hall stepped slate roof screen
  const pentEY = wallY + hE + 1.15;
  addBox(wE * 0.46, 1.4, dE * 0.38, xE, pentEY, 0, colRoofPitched);
  addBox(wE * 0.46 + 0.3, 0.25, dE * 0.38 + 0.3, xE, pentEY + 1.4, 0, colTrim);

  // --- 6. Merge & Return Single Draw-Call Mesh ---
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  mesh.rotation.y = angle;
  return mesh;
}

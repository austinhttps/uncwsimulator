// landmarks/alderman-hall.js: UNCW Alderman Hall (OSM w309002322, h = 15.6 m).
// Built in 1961 in UNCW's modified Georgian style: T-shaped two-story red-brick administration building
// with a four-columned entrance portico and pediment, white water table/belt/cornice trim, symmetrical
// window bays with sills and lintels, a polygonal rear bay, and hipped coastal slate roofs.
export default function build({ THREE, building, palette, paint, mergeGeometries, material }) {
  const ring = building.rings?.[0];
  if (!ring || ring.length < 3) {
    throw new Error('alderman-hall: missing building.rings[0]');
  }

  // Normalize ring points to [x, z] pairs (supports both [[x,z], ...] and flat [x,z, ...])
  const pts = typeof ring[0] === 'number'
    ? Array.from({ length: Math.floor(ring.length / 2) }, (_, i) => [ring[i * 2], ring[i * 2 + 1]])
    : ring;

  // Centroid of footprint vertices
  let cx = 0, cz = 0;
  for (const [x, z] of pts) { cx += x; cz += z; }
  cx /= pts.length;
  cz /= pts.length;

  // Dominant orientation angle (mod PI/2) weighted by edge length
  let sumCos = 0, sumSin = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, z1] = pts[i], [x2, z2] = pts[(i + 1) % pts.length];
    const len = Math.hypot(x2 - x1, z2 - z1);
    const a = Math.atan2(z2 - z1, x2 - x1);
    sumCos += len * Math.cos(4 * a);
    sumSin += len * Math.sin(4 * a);
  }
  let theta = Math.atan2(sumSin, sumCos) / 4;

  // Project vertices into local (u, v) frame and ensure wider crossbar is along u
  // and front portico faces +v (rear wing extends toward -v).
  const project = (ang) => {
    const c = Math.cos(ang), s = Math.sin(ang);
    return pts.map(([x, z]) => {
      const dx = x - cx, dz = z - cz;
      return [dx * c + dz * s, -dx * s + dz * c];
    });
  };

  let local = project(theta);
  const span = (arr, idx) => {
    let mn = Infinity, mx = -Infinity;
    for (const p of arr) { mn = Math.min(mn, p[idx]); mx = Math.max(mx, p[idx]); }
    return [mn, mx, mx - mn];
  };
  let [uMin, uMax, uSpan] = span(local, 0);
  let [vMin, vMax, vSpan] = span(local, 1);
  if (vSpan > uSpan) {
    theta += Math.PI / 2;
    local = project(theta);
    [uMin, uMax, uSpan] = span(local, 0);
    [vMin, vMax, vSpan] = span(local, 1);
  }
  // Ensure the wider front crossbar sits on the +v half (more vertices / larger u-extent near +v)
  const vMidRaw = (vMin + vMax) / 2;
  let posSpread = 0, negSpread = 0;
  for (const [u, v] of local) {
    if (v >= vMidRaw) posSpread = Math.max(posSpread, Math.abs(u));
    else negSpread = Math.max(negSpread, Math.abs(u));
  }
  if (negSpread > posSpread + 2) {
    theta += Math.PI;
    local = project(theta);
    [uMin, uMax, uSpan] = span(local, 0);
    [vMin, vMax, vSpan] = span(local, 1);
  }

  // Derive main wing, portico, and rear wing bounds from local footprint
  // Front crossbar: points with |u| > 15 define vBack..vFront
  const wingVs = local.filter(([u]) => Math.abs(u) > uSpan * 0.25).map(([, v]) => v);
  const vCrossBack = wingVs.length ? Math.min(...wingVs) : 2.8;
  const vCrossFront = wingVs.length ? Math.max(...wingVs) : 20.6;
  const crossW = uSpan;
  const crossD = vCrossFront - vCrossBack;
  const uCrossMid = (uMin + uMax) / 2;
  const vCrossMid = (vCrossBack + vCrossFront) / 2;

  // Portico projection on +v beyond vCrossFront
  const porticoPts = local.filter(([, v]) => v > vCrossFront + 0.5);
  const porticoW = porticoPts.length >= 2
    ? Math.max(...porticoPts.map(p => p[0])) - Math.min(...porticoPts.map(p => p[0]))
    : 9.8;
  const porticoD = porticoPts.length
    ? Math.max(...porticoPts.map(p => p[1])) - vCrossFront
    : 4.25;

  // Rear wing on -v behind vCrossBack
  const rearPts = local.filter(([, v]) => v < vCrossBack - 0.5);
  const rearSidePts = rearPts.filter(([u]) => Math.abs(u) > 4.5);
  const rearW = rearSidePts.length >= 2
    ? Math.max(...rearSidePts.map(p => p[0])) - Math.min(...rearSidePts.map(p => p[0]))
    : 20.2;
  const rearWallBack = rearSidePts.length
    ? Math.min(...rearSidePts.map(p => p[1]))
    : -19.6;
  const rearD = vCrossBack - rearWallBack;
  const vRearMid = (rearWallBack + vCrossBack) / 2;
  const rearBayDepth = Math.max(1.8, rearWallBack - vMin);

  // Palette colors
  const brick = palette.wall;
  const trim = palette.trim;
  const baseCol = palette.base;
  const roofCol = palette.roofPitched;
  const glass = palette.glass;
  const stepsCol = palette.steps || trim;
  const doorCol = '#3b261d';

  const H = building.h || 15.6;
  const eaveY = H * 0.62;          // ~9.67 m eaves
  const roofH = H - eaveY - 0.15;  // ~5.78 m hipped roof rise
  const parts = [];

  const add = (geom, hex) => {
    const g = geom.index ? geom.toNonIndexed() : geom;
    if (g.attributes.uv) g.deleteAttribute('uv');
    parts.push(paint(g, hex));
  };

  const box = (w, h, d, x, y, z, col) => {
    add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), col);
  };

  // --- 1. Plinth (-0.8 m sunk into terrain) & Water Table ---
  const plinthY0 = -0.8;
  const plinthTop = 0.55;
  const plinthH = plinthTop - plinthY0;
  box(crossW + 0.5, plinthH, crossD + 0.5, uCrossMid, plinthY0, vCrossMid, baseCol);
  box(rearW + 0.5, plinthH, rearD + 0.5, 0, plinthY0, vRearMid, baseCol);

  // Crisp white water table proud of brick (+0.08 m per face)
  box(crossW + 0.18, 0.24, crossD + 0.18, uCrossMid, plinthTop, vCrossMid, trim);
  box(rearW + 0.18, 0.24, rearD + 0.18, 0, plinthTop, vRearMid, trim);

  // --- 2. Main Red-Brick Massing ---
  const wallH = eaveY - plinthTop;
  box(crossW, wallH, crossD, uCrossMid, plinthTop, vCrossMid, brick);
  box(rearW, wallH, rearD + 0.4, 0, plinthTop, vRearMid + 0.2, brick);

  // Subtle mid-story belt course (proud by 0.06 m)
  const beltY = plinthTop + wallH * 0.48;
  box(crossW + 0.12, 0.16, crossD + 0.12, uCrossMid, beltY, vCrossMid, trim);
  box(rearW + 0.12, 0.16, rearD + 0.12, 0, beltY, vRearMid, trim);

  // --- 3. Georgian Frieze & Projecting Cornice ---
  const friezeH = 0.34;
  const corniceH = 0.26;
  const friezeY = eaveY - friezeH - corniceH;
  box(crossW + 0.16, friezeH, crossD + 0.16, uCrossMid, friezeY, vCrossMid, trim);
  box(crossW + 0.52, corniceH, crossD + 0.52, uCrossMid, eaveY - corniceH, vCrossMid, trim);

  box(rearW + 0.16, friezeH, rearD + 0.16, 0, friezeY, vRearMid, trim);
  box(rearW + 0.52, corniceH, rearD + 0.52, 0, eaveY - corniceH, vRearMid, trim);

  // --- 4. Rear Polygonal Bay (-v face of rear wing) ---
  const bayR = Math.min(3.2, rearBayDepth + 0.3);
  const bayZ = rearWallBack;
  add(new THREE.CylinderGeometry(bayR + 0.22, bayR + 0.22, plinthH, 8, 1).translate(0, plinthY0 + plinthH / 2, bayZ), baseCol);
  add(new THREE.CylinderGeometry(bayR + 0.08, bayR + 0.08, 0.24, 8, 1).translate(0, plinthTop + 0.12, bayZ), trim);
  add(new THREE.CylinderGeometry(bayR, bayR, wallH, 8, 1).translate(0, plinthTop + wallH / 2, bayZ), brick);
  add(new THREE.CylinderGeometry(bayR + 0.24, bayR + 0.24, corniceH, 8, 1).translate(0, eaveY - corniceH / 2, bayZ), trim);
  add(new THREE.ConeGeometry(bayR + 0.38, 2.2, 8, 1).translate(0, eaveY + 1.1, bayZ), roofCol);

  // --- 5. Symmetrical Georgian Window Bays ---
  // Helper: places a window proud of a wall facing outward along (nx, nz)
  const addWindow = (wx, wy, wz, nx, nz, w = 1.32, h = 2.15) => {
    const rotY = Math.atan2(nx, nz);
    const mk = (bw, bh, bd, ly, lz, col) => {
      const g = new THREE.BoxGeometry(bw, bh, bd).translate(0, ly, lz);
      g.rotateY(rotY);
      g.translate(wx, wy, wz);
      add(g, col);
    };
    mk(w, h, 0.06, 0, 0.03, glass);                          // recessed dark glass
    mk(w + 0.24, 0.12, 0.12, -h / 2 - 0.06, 0.06, trim);    // proud white sill
    mk(w + 0.20, 0.20, 0.10, h / 2 + 0.10, 0.05, trim);     // proud white lintel
    mk(0.06, h, 0.08, 0, 0.04, trim);                       // center mullion
  };

  const yFloor1 = plinthTop + 2.15;
  const yFloor2 = beltY + 2.15;

  // Front facade (+v): 5 bays left wing, 3 bays center portico, 5 bays right wing
  const frontLeftUs = [-26.5, -22.2, -17.9, -13.6, -9.3];
  const frontRightUs = [9.3, 13.6, 17.9, 22.2, 26.5];
  const centerUs = [-3.1, 0, 3.1];

  for (const u of [...frontLeftUs, ...frontRightUs]) {
    addWindow(u, yFloor1, vCrossFront, 0, 1, 1.35, 2.25);
    addWindow(u, yFloor2, vCrossFront, 0, 1, 1.30, 2.05);
  }
  for (const u of centerUs) {
    if (u !== 0) addWindow(u, yFloor1, vCrossFront, 0, 1, 1.35, 2.25);
    addWindow(u, yFloor2, vCrossFront, 0, 1, 1.30, 2.05);
  }

  // Side facades of main crossbar (u = uMin, u = uMax): 3 bays each
  const sideVs = [vCrossMid - 5.2, vCrossMid, vCrossMid + 5.2];
  for (const v of sideVs) {
    addWindow(uMin, yFloor1, v, -1, 0, 1.30, 2.20);
    addWindow(uMin, yFloor2, v, -1, 0, 1.25, 2.00);
    addWindow(uMax, yFloor1, v, 1, 0, 1.30, 2.20);
    addWindow(uMax, yFloor2, v, 1, 0, 1.25, 2.00);
  }

  // Back of main crossbar flanking rear wing (-v): 3 bays per side
  const backWingUs = [-25.5, -20.2, -14.9, 14.9, 20.2, 25.5];
  for (const u of backWingUs) {
    addWindow(u, yFloor1, vCrossBack, 0, -1, 1.30, 2.20);
    addWindow(u, yFloor2, vCrossBack, 0, -1, 1.25, 2.00);
  }

  // Rear wing side facades (u = ±rearW/2): 4 bays each
  const rearSideVs = [-16.0, -11.2, -6.4, -1.6];
  for (const v of rearSideVs) {
    addWindow(-rearW / 2, yFloor1, v, -1, 0, 1.28, 2.15);
    addWindow(-rearW / 2, yFloor2, v, -1, 0, 1.24, 1.98);
    addWindow(rearW / 2, yFloor1, v, 1, 0, 1.28, 2.15);
    addWindow(rearW / 2, yFloor2, v, 1, 0, 1.24, 1.98);
  }

  // Rear wing end wall flanking polygonal bay (-v)
  for (const u of [-6.8, 6.8]) {
    addWindow(u, yFloor1, rearWallBack, 0, -1, 1.28, 2.15);
    addWindow(u, yFloor2, rearWallBack, 0, -1, 1.24, 1.98);
  }
  // Windows on the rear polygonal bay
  for (const ang of [-Math.PI / 4, 0, Math.PI / 4]) {
    const nx = Math.sin(ang), nz = -Math.cos(ang);
    const wx = bayR * nx, wz = bayZ + bayR * nz;
    addWindow(wx, yFloor1, wz, nx, nz, 1.0, 2.0);
    addWindow(wx, yFloor2, wz, nx, nz, 0.95, 1.85);
  }

  // --- 6. Grand Entrance Portico, Columns, Pediment & Steps (+v center) ---
  const pMidZ = vCrossFront + porticoD / 2;
  const deckTop = plinthTop + 0.12;
  // Portico foundation & deck
  box(porticoW + 0.4, deckTop - plinthY0, porticoD + 0.3, 0, plinthY0, pMidZ, baseCol);
  box(porticoW + 0.55, 0.16, porticoD + 0.45, 0, deckTop - 0.14, pMidZ, trim);

  // Front steps descending from deckTop down to ground
  const stepCount = 4;
  const stepW = porticoW * 0.78;
  for (let i = 0; i < stepCount; i++) {
    const sy = deckTop - (i + 1) * 0.18;
    const sz = vCrossFront + porticoD + 0.22 + i * 0.42;
    box(stepW, 0.18 + (i === stepCount - 1 ? 0.5 : 0), 0.44, 0, sy - (i === stepCount - 1 ? 0.5 : 0), sz, stepsCol);
  }

  // Double entrance doorway + white surround
  box(2.7, 3.2, 0.12, 0, deckTop, vCrossFront + 0.06, trim);
  box(2.1, 2.8, 0.16, 0, deckTop, vCrossFront + 0.08, doorCol);
  box(0.08, 2.8, 0.18, 0, deckTop, vCrossFront + 0.09, trim); // center door astragal
  box(2.1, 0.45, 0.18, 0, deckTop + 2.35, vCrossFront + 0.09, glass); // transom

  // 4 Classical White Columns
  const colZ = vCrossFront + porticoD - 0.55;
  const colSpan = porticoW - 1.2;
  const colBaseH = 0.35;
  const colCapH = 0.30;
  const entabY = eaveY - 0.65;
  const colShaftH = entabY - deckTop - colBaseH - colCapH;

  for (let i = 0; i < 4; i++) {
    const ux = -colSpan / 2 + (i * colSpan) / 3;
    box(0.82, colBaseH, 0.82, ux, deckTop, colZ, trim);
    add(new THREE.CylinderGeometry(0.28, 0.34, colShaftH, 12, 1).translate(ux, deckTop + colBaseH + colShaftH / 2, colZ), trim);
    box(0.84, colCapH, 0.84, ux, entabY - colCapH, colZ, trim);
  }

  // Portico Entablature
  box(porticoW + 0.45, 0.65, porticoD + 0.35, 0, entabY, pMidZ, trim);

  // Triangular Pediment & Slate Portico Roof
  const pedW = porticoW + 0.55;
  const pedH = 2.35;
  const pedD = porticoD + 0.45;
  const pedBaseY = entabY + 0.65;

  const pedShape = new THREE.Shape();
  pedShape.moveTo(-pedW / 2, 0);
  pedShape.lineTo(pedW / 2, 0);
  pedShape.lineTo(0, pedH);
  pedShape.closePath();
  const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: pedD, bevelEnabled: false });
  pedGeo.translate(0, pedBaseY, vCrossFront - 0.05);
  add(pedGeo, trim);

  // Slate roof slopes over the pediment (slightly proud)
  const slopeLen = Math.hypot(pedW / 2 + 0.25, pedH + 0.12);
  const slopeAng = Math.atan2(pedH, pedW / 2);
  for (const sgn of [-1, 1]) {
    const rg = new THREE.BoxGeometry(slopeLen, 0.16, pedD + 0.35);
    rg.rotateZ(-sgn * slopeAng);
    rg.translate(sgn * (pedW / 4 + 0.06), pedBaseY + pedH / 2 + 0.08, vCrossFront + pedD / 2 - 0.05);
    add(rg, roofCol);
  }

  // --- 7. Hipped Coastal Slate Roofs ---
  // Helper: hipped roof prism from (x0..x1, z0..z1) at yBase rising to ridge at yBase + rise
  function addHippedRoof(x0, z0, x1, z1, yBase, rise, col) {
    const w = x1 - x0, d = z1 - z0;
    const inset = Math.min(w, d) * 0.48;
    const rx0 = x0 + (w > d ? inset : w * 0.48);
    const rx1 = x1 - (w > d ? inset : w * 0.48);
    const rz0 = z0 + (d > w ? inset : d * 0.48);
    const rz1 = z1 - (d > w ? inset : d * 0.48);
    const yt = yBase + rise;

    // 4 corners at eave, 2 ridge endpoints
    const A = [x0, yBase, z0], B = [x1, yBase, z0], C = [x1, yBase, z1], D = [x0, yBase, z1];
    const R0 = w >= d ? [rx0, yt, (z0 + z1) / 2] : [(x0 + x1) / 2, yt, rz0];
    const R1 = w >= d ? [rx1, yt, (z0 + z1) / 2] : [(x0 + x1) / 2, yt, rz1];

    const verts = [];
    const tri = (p1, p2, p3) => verts.push(...p1, ...p2, ...p3);
    if (w >= d) {
      // North/Back slope, South/Front slope, West hip, East hip
      tri(A, R0, R1); tri(A, R1, B);
      tri(C, R1, R0); tri(C, R0, D);
      tri(D, R0, A);
      tri(B, R1, C);
    } else {
      tri(D, R0, R1); tri(D, R1, C);
      tri(B, R1, R0); tri(B, R0, A);
      tri(A, R0, D);
      tri(C, R1, B);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    g.computeVertexNormals();
    add(g, col);
  }

  const ov = 0.45;
  addHippedRoof(
    uMin - ov, vCrossBack - ov,
    uMax + ov, vCrossFront + ov,
    eaveY, roofH, roofCol
  );
  addHippedRoof(
    -rearW / 2 - ov, rearWallBack - ov,
    rearW / 2 + ov, vCrossBack + 4.0,
    eaveY, roofH * 0.92, roofCol
  );

  // --- 8. Georgian Ridge Cupola & End-Wall Brick Chimneys ---
  const cupY = eaveY + roofH - 0.5;
  box(2.4, 0.9, 2.4, uCrossMid, cupY, vCrossMid, trim);
  box(1.8, 1.4, 1.8, uCrossMid, cupY + 0.9, vCrossMid, trim);
  box(1.2, 0.9, 1.2, uCrossMid, cupY + 1.15, vCrossMid, glass);
  add(new THREE.ConeGeometry(1.55, 1.6, 4, 1).rotateY(Math.PI / 4).translate(uCrossMid, cupY + 3.1, vCrossMid), roofCol);

  for (const cxOff of [-22.5, 22.5]) {
    box(1.2, roofH + 1.4, 1.2, cxOff, eaveY - 0.2, vCrossMid, brick);
    box(1.42, 0.25, 1.42, cxOff, eaveY + roofH + 1.2, vCrossMid, trim);
  }

  // Merge all parts into one BufferGeometry (1 draw call)
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, building.base, cz);
  mesh.rotation.y = -theta;
  return mesh;
}

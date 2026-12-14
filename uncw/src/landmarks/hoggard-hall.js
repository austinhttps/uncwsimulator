// landmarks/hoggard-hall.js: UNCW Hoggard Hall (OSM w309002601), built 1961 in modified Georgian style.
// Symmetrical red-brick wings, prominent white-columned Georgian portico with triangular pediment,
// crisp white entablature/cornices & window lintels/sills, recessed dark coastal-glass windows,
// hipped slate roofs with dormers, and a classic white octagonal central cupola.

export default function build({ THREE, building, palette, paint, mergeGeometries, material }) {
  const outer = building.rings[0];
  const y0 = building.base;

  // Derive dominant orientation angle from the longest edge of building.rings[0],
  // normalized into [-PI/4, PI/4] so +x_local points along the rear-wing axis (ESE)
  // and +z_local points along the main-facade axis (SSW).
  let bestLen = 0, ang = 0;
  for (let i = 0; i < outer.length; i++) {
    const a = outer[i], b = outer[(i + 1) % outer.length];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    if (len > bestLen) { bestLen = len; ang = Math.atan2(dz, dx); }
  }
  while (ang > Math.PI / 4) ang -= Math.PI / 2;
  while (ang < -Math.PI / 4) ang += Math.PI / 2;

  const ca = Math.cos(ang), sa = Math.sin(ang);
  const locPts = outer.map(([x, z]) => [x * ca + z * sa, -x * sa + z * ca]);

  let uMin = Infinity, uMax = -Infinity;
  for (const [u] of locPts) { uMin = Math.min(uMin, u); uMax = Math.max(uMax, u); }

  // Portico front sits at uMin; center z_local on the portico projection
  const porticoPts = locPts.filter(([u]) => u < uMin + 1.0);
  let vp0 = Infinity, vp1 = -Infinity;
  for (const [, v] of porticoPts) { vp0 = Math.min(vp0, v); vp1 = Math.max(vp1, v); }
  const vCenter = Number.isFinite(vp0) ? (vp0 + vp1) / 2 : 0;

  // Main front block sits 3.15 m behind the portico front and is 19.3 m deep
  const mainD = 19.3;
  const mainFrontU = uMin + 3.15;
  const uOrigin = mainFrontU + mainD / 2;

  const worldX = uOrigin * ca - vCenter * sa;
  const worldZ = uOrigin * sa + vCenter * ca;

  const brick = palette.wall;
  const trim = palette.trim;
  const baseCol = palette.base;
  const roofCol = palette.roofPitched;
  const roofDark = palette.roof;
  const glass = palette.glass;
  const stepCol = palette.path || trim;

  const parts = [];
  const add = (g, col) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (nonIdx.getAttribute('uv')) nonIdx.deleteAttribute('uv');
    parts.push(paint(nonIdx, col));
  };

  // Axis-aligned box helper with center (x, z), bottom y, dimensions (w, h, d)
  const box = (x, y, z, w, h, d, col) => {
    add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), col);
  };

  // Custom 6-triangle hipped roof helper over [x0..x1] x [z0..z1]
  const hippedRoof = (x0, x1, z0, z1, yEave, rise, col) => {
    const Lx = x1 - x0, Lz = z1 - z0;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    let rx0, rx1, rz0, rz1;
    if (Lz >= Lx) {
      const inset = Math.min(Lx * 0.5, Lz * 0.45);
      rx0 = cx; rx1 = cx;
      rz0 = z0 + inset; rz1 = z1 - inset;
    } else {
      const inset = Math.min(Lz * 0.5, Lx * 0.45);
      rz0 = cz; rz1 = cz;
      rx0 = x0 + inset; rx1 = x1 - inset;
    }
    const yPeak = yEave + rise;
    const pos = [];
    const tri = (a, b, c) => { pos.push(...a, ...b, ...c); };
    const quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
    // West (-x), East (+x), North (-z), South (+z) slopes (CCW looking from outside)
    quad([x0, yEave, z0], [x0, yEave, z1], [rx0, yPeak, rz1], [rx0, yPeak, rz0]);
    quad([x1, yEave, z1], [x1, yEave, z0], [rx1, yPeak, rz0], [rx1, yPeak, rz1]);
    quad([x1, yEave, z0], [x0, yEave, z0], [rx0, yPeak, rz0], [rx1, yPeak, rz0]);
    quad([x0, yEave, z1], [x1, yEave, z1], [rx1, yPeak, rz1], [rx0, yPeak, rz1]);
    // Bottom soffit cap so underside overhangs look solid
    quad([x0, yEave, z1], [x0, yEave, z0], [x1, yEave, z0], [x1, yEave, z1]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    add(g, col);
  };

  // --- 1. Exact Footprint Plinth (-0.8 m sunk into slope up to 0.65 m) ---
  {
    const shape = new THREE.Shape();
    locPts.forEach(([u, v], i) => {
      const lx = u - uOrigin, lz = v - vCenter;
      // Shape is in (x, y); after rotateX(PI/2), shape.y -> +z
      if (i === 0) shape.moveTo(lx, lz);
      else shape.lineTo(lx, lz);
    });
    shape.closePath();
    const plinth = new THREE.ExtrudeGeometry(shape, { depth: 1.45, bevelEnabled: false, curveSegments: 1 });
    plinth.rotateX(Math.PI / 2);
    plinth.translate(0, 0.65, 0);
    add(plinth, baseCol);
  }

  // --- 2. Core Georgian Massing ---
  const xFront = -mainD / 2;   // -9.65
  const xBack = mainD / 2;     // +9.65
  const eaveY = 11.40;
  const wallH = eaveY - 0.65;

  // Main front block (74.0 m long)
  box(0, 0.65, 0, mainD, wallH, 74.0, brick);
  // White water-table band & belt course & upper entablature/cornice around main block
  box(0, 0.65, 0, mainD + 0.14, 0.18, 74.14, trim);
  box(0, 4.28, 0, mainD + 0.14, 0.18, 74.14, trim);
  box(0, 10.82, 0, mainD + 0.18, 0.38, 74.18, trim);
  box(0, 11.20, 0, mainD + 0.52, 0.28, 74.52, trim);

  // Symmetrical slightly-projecting end pavilions (z = +/- 26.1..36.4)
  for (const s of [-1, 1]) {
    const zp = s * 31.25;
    box(-1.55 / 2 + xFront, 0.65, zp, 1.65, wallH, 10.3, brick);
    box(-1.55 / 2 + xFront, 0.65, zp, 1.79, 0.18, 10.44, trim);
    box(-1.55 / 2 + xFront, 4.28, zp, 1.79, 0.18, 10.44, trim);
    box(-1.55 / 2 + xFront, 10.82, zp, 1.83, 0.38, 10.48, trim);
    box(-1.55 / 2 + xFront, 11.20, zp, 2.15, 0.28, 10.82, trim);
  }

  // Stepped end wings (z = +/- 36.4..43.2)
  for (const s of [-1, 1]) {
    const ze = s * 39.8;
    box(-0.6, 0.65, ze, 11.2, wallH, 6.8, brick);
    box(-0.6, 0.65, ze, 11.34, 0.18, 6.94, trim);
    box(-0.6, 4.28, ze, 11.34, 0.18, 6.94, trim);
    box(-0.6, 10.82, ze, 11.38, 0.38, 6.98, trim);
    box(-0.6, 11.20, ze, 11.72, 0.28, 7.32, trim);
  }

  // Rear wing (extending from xBack to uMax - uOrigin)
  const rearEndX = uMax - uOrigin;
  const rearLen = Math.max(24, rearEndX - xBack);
  const rearCX = xBack + rearLen / 2;
  const rearW = 17.75;
  box(rearCX, 0.65, 0, rearLen, wallH, rearW, brick);
  box(rearCX, 0.65, 0, rearLen + 0.14, 0.18, rearW + 0.14, trim);
  box(rearCX, 4.28, 0, rearLen + 0.14, 0.18, rearW + 0.14, trim);
  box(rearCX, 10.82, 0, rearLen + 0.18, 0.38, rearW + 0.18, trim);
  box(rearCX, 11.20, 0, rearLen + 0.52, 0.28, rearW + 0.52, trim);

  // Rear wing connector shoulders
  box(xBack + 5.6, 0.65, 0, 11.2, wallH, 21.4, brick);
  box(xBack + 5.6, 11.20, 0, 11.6, 0.28, 21.8, trim);

  // --- 3. Grand Georgian Front Portico (facing -x) ---
  const portFrontX = xFront - 3.15; // -12.80
  const portW = 11.1;
  // Portico deck & 4 front steps
  box((portFrontX + xFront) / 2, -0.8, 0, 3.25, 1.48, portW, trim);
  for (let i = 0; i < 4; i++) {
    const sw = 0.42, sx = portFrontX - 0.21 - i * sw;
    const sh = 1.48 - (i + 1) * 0.22;
    box(sx, -0.8, 0, sw + 0.04, sh, portW - 0.8 + i * 0.2, stepCol);
  }

  // 4 Classical White Columns
  const colX = portFrontX + 0.55;
  for (const cz of [-4.5, -1.5, 1.5, 4.5]) {
    box(colX, 0.68, cz, 0.78, 0.32, 0.78, trim);                                                    // plinth
    add(new THREE.CylinderGeometry(0.32, 0.34, 0.16, 12).translate(colX, 1.08, cz), trim);          // torus
    add(new THREE.CylinderGeometry(0.22, 0.28, 8.30, 12).translate(colX, 1.16 + 4.15, cz), trim);   // shaft
    add(new THREE.CylinderGeometry(0.33, 0.23, 0.24, 12).translate(colX, 9.58, cz), trim);          // capital bell
    box(colX, 9.70, cz, 0.76, 0.20, 0.76, trim);                                                    // abacus
  }
  // Engaged wall pilasters framing the portico
  for (const cz of [-4.5, 4.5]) {
    box(xFront - 0.12, 0.68, cz, 0.24, 9.22, 0.68, trim);
  }

  // Portico Entablature
  box((portFrontX + xFront) / 2, 9.90, 0, 3.30, 0.98, portW + 0.2, trim);
  box((portFrontX + xFront) / 2 - 0.12, 10.66, 0, 3.55, 0.28, portW + 0.65, trim);

  // Triangular Pediment (extruded along x)
  {
    const halfW = (portW + 0.4) / 2;
    const pedH = 2.65;
    const tympShape = new THREE.Shape();
    tympShape.moveTo(-halfW, 0);
    tympShape.lineTo(halfW, 0);
    tympShape.lineTo(0, pedH);
    tympShape.closePath();
    const tymp = new THREE.ExtrudeGeometry(tympShape, { depth: 3.1, bevelEnabled: false, curveSegments: 1 });
    tymp.rotateY(-Math.PI / 2);
    tymp.translate(xFront, 10.94, 0);
    add(tymp, brick);

    // Crisp white raking cornice along the two sloped pediment edges
    const rakeLen = Math.hypot(halfW + 0.25, pedH + 0.15);
    const rakeAng = Math.atan2(pedH, halfW);
    for (const s of [-1, 1]) {
      const rake = new THREE.BoxGeometry(3.45, 0.26, rakeLen);
      rake.rotateX(s * rakeAng);
      rake.translate((portFrontX + xFront) / 2 - 0.10, 10.94 + pedH / 2 + 0.08, s * halfW / 2);
      add(rake, trim);
    }
    // Pediment roof behind gable connecting to main roof
    hippedRoof(portFrontX - 0.1, xFront + 3.5, -halfW - 0.2, halfW + 0.2, 10.94, pedH, roofCol);
  }

  // Georgian Main Entrance (centered at xFront, z = 0)
  box(xFront - 0.10, 0.68, 0, 0.20, 3.45, 2.85, trim);   // white door surround
  box(xFront - 0.14, 0.72, 0, 0.18, 2.75, 2.10, glass);  // double glazed doors
  box(xFront - 0.16, 0.72, 0, 0.16, 2.75, 0.12, trim);   // center stile
  box(xFront - 0.15, 3.48, 0, 0.18, 0.50, 2.10, glass);  // transom window
  box(xFront - 0.18, 4.02, 0, 0.30, 0.24, 3.15, trim);   // entrance cornice

  // --- 4. Symmetrical Recessed Georgian Window Bays ---
  const winFloors = [
    { y: 1.65, h: 1.85 },
    { y: 5.25, h: 1.75 },
    { y: 8.45, h: 1.45 },
  ];
  // Window on a wall parallel to Z (facing -x when dir = -1, +x when dir = +1)
  const addWinZ = (wx, wz, dir, ww = 1.25) => {
    for (const fl of winFloors) {
      box(wx + dir * 0.05, fl.y, wz, 0.10, fl.h, ww, glass);
      box(wx + dir * 0.09, fl.y - 0.12, wz, 0.18, 0.12, ww + 0.24, trim);     // sill
      box(wx + dir * 0.09, fl.y + fl.h, wz, 0.18, 0.18, ww + 0.24, trim);    // lintel
    }
  };
  // Window on a wall parallel to X (facing -z when dir = -1, +z when dir = +1)
  const addWinX = (wx, wz, dir, ww = 1.25) => {
    for (const fl of winFloors) {
      box(wx, fl.y, wz + dir * 0.05, ww, fl.h, 0.10, glass);
      box(wx, fl.y - 0.12, wz + dir * 0.09, ww + 0.24, 0.12, 0.18, trim);
      box(wx, fl.y + fl.h, wz + dir * 0.09, ww + 0.24, 0.18, 0.18, trim);
    }
  };

  // Main front wings (flanking portico) + end pavilions + stepped end wings
  for (const s of [-1, 1]) {
    for (const zOff of [8.2, 12.2, 16.2, 20.2, 24.0]) addWinZ(xFront, s * zOff, -1);
    for (const zOff of [28.4, 31.25, 34.1]) addWinZ(xFront - 1.55, s * zOff, -1);
    addWinZ(-6.2, s * 39.8, -1);
    // Main rear facade (flanking rear wing)
    for (const zOff of [14.0, 18.2, 22.4, 26.6, 30.8, 34.8]) addWinZ(xBack, s * zOff, 1);
    // North & south end walls
    for (const xOff of [-3.4, -0.6, 2.2]) addWinX(xOff, s * 43.2, s);
  }
  // Rear wing side & back windows
  const rearBayStart = xBack + 13.5;
  const rearBayEnd = rearEndX - 3.5;
  const rearSteps = Math.max(4, Math.floor((rearBayEnd - rearBayStart) / 4.4));
  for (let i = 0; i <= rearSteps; i++) {
    const wx = rearBayStart + (i / rearSteps) * (rearBayEnd - rearBayStart);
    addWinX(wx, -rearW / 2, -1);
    addWinX(wx, rearW / 2, 1);
  }
  for (const wz of [-5.2, 0, 5.2]) addWinZ(rearEndX, wz, 1);

  // --- 5. Hipped Slate Roofs & Dormers ---
  const ov = 0.45;
  hippedRoof(xFront - ov, xBack + ov, -37.0 - ov, 37.0 + ov, eaveY, 4.25, roofCol);
  for (const s of [-1, 1]) {
    hippedRoof(xFront - 1.55 - ov, xBack + ov, s * 31.25 - 5.15 - ov, s * 31.25 + 5.15 + ov, eaveY, 3.55, roofCol);
    hippedRoof(-6.2 - ov, 5.0 + ov, s * 39.8 - 3.4 - ov, s * 39.8 + 3.4 + ov, eaveY, 2.65, roofCol);
  }
  hippedRoof(xBack - 4.0, rearEndX + ov, -rearW / 2 - ov, rearW / 2 + ov, eaveY, 3.85, roofCol);

  // 6 Georgian roof dormers along the main front slope
  for (const dz of [-21.5, -14.5, -8.5, 8.5, 14.5, 21.5]) {
    const dx = xFront + 3.2;
    const dy = eaveY + 1.35;
    box(dx, dy, dz, 2.2, 1.55, 1.5, trim);
    box(dx - 1.12, dy + 0.18, dz, 0.10, 1.15, 0.95, glass);
    hippedRoof(dx - 1.25, dx + 1.25, dz - 0.90, dz + 0.90, dy + 1.55, 0.72, roofDark);
  }

  // --- 6. Classic White Central Cupola (straddling main ridge at 0, 0) ---
  const cupBaseY = eaveY + 3.1; // 14.50, embeds cleanly into ridge at 15.65
  box(0, cupBaseY, 0, 3.2, 1.75, 3.2, trim);       // square pedestal
  box(0, cupBaseY + 1.75, 0, 3.55, 0.25, 3.55, trim); // pedestal cornice

  const lantY = cupBaseY + 2.00;
  const lantH = 2.60;
  // Dark louvered/glazed octagonal core
  add(new THREE.CylinderGeometry(1.08, 1.08, lantH, 8).translate(0, lantY + lantH / 2, 0), glass);
  // 8 white corner pilasters around the octagonal lantern
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const px = Math.cos(a) * 1.16, pz = Math.sin(a) * 1.16;
    add(new THREE.CylinderGeometry(0.11, 0.13, lantH, 8).translate(px, lantY + lantH / 2, pz), trim);
  }
  // Octagonal lantern cornice
  add(new THREE.CylinderGeometry(1.52, 1.38, 0.34, 8).translate(0, lantY + lantH + 0.17, 0), trim);

  // Bell-cast slate dome & slender white spire/finial
  const domeY = lantY + lantH + 0.34;
  add(new THREE.CylinderGeometry(0.75, 1.46, 0.85, 8).translate(0, domeY + 0.425, 0), roofDark);
  add(new THREE.ConeGeometry(0.78, 1.35, 8).translate(0, domeY + 0.85 + 0.675, 0), roofDark);
  add(new THREE.CylinderGeometry(0.05, 0.09, 1.55, 8).translate(0, domeY + 2.20 + 0.775, 0), trim);

  // Merge all parts into 1 geometry, rotate into world orientation, and place on building.base
  const geo = mergeGeometries(parts);
  geo.rotateY(-ang);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(worldX, y0, worldZ);
  return mesh;
}

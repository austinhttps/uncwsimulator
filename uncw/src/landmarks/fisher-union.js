// landmarks/fisher-union.js: Fisher University Union (w309002872) & Campus Commons Amphitheater.
//
// Aligns the main Union massing to building.rings[0] on building.base (plinth sunk -0.8 m), featuring Georgian
// red-brick wings, white-columned entry porticos with pediments, multi-story glass atrium/lounge bays, hipped
// coastal-slate roofs with dormers & cupola, and the stepped semicircular Amphitheater lawn/stone tiers & stage
// toward (-147.4, 16.3) grounded via heightAt().

export default function build({ THREE, building, heightAt, palette, paint, mergeGeometries, material }) {
  const [x0, z0, x1, z1] = building.box;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const y0 = building.base ?? (heightAt ? heightAt(cx, cz) : 0);
  const H = building.h || 19;

  const wallCol = palette.wall || '#9e4b3a';
  const brickLight = palette.wallBrickLight || '#b35c47';
  const trimCol = palette.trim || '#f3ece1';
  const baseCol = palette.base || '#7d5347';
  const roofCol = palette.roofPitched || '#5d6870';
  const roofFlatCol = palette.roof || '#4d5962';
  const glassCol = palette.glass || '#3c4e59';
  const stepsCol = palette.steps || '#cfc7b8';
  const pavingCol = palette.paving || '#dcd4c5';
  const grassCol = palette.grass || '#6f994e';
  const accentCol = palette.accent || '#d4a22a';

  const prep = (g, hex) => {
    const out = g.index ? g.toNonIndexed() : g;
    if (out.attributes.uv) out.deleteAttribute('uv');
    return paint(out, hex);
  };

  // Convert ring (either [[x, z], ...] from buildings.js toPts or flat [x0, z0, ...]) into local [x - cx, z - cz]
  const ring = building.rings?.[0] || [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  const pts = [];
  if (Array.isArray(ring[0])) {
    for (const p of ring) pts.push([p[0] - cx, p[1] - cz]);
  } else {
    for (let i = 0; i < ring.length; i += 2) {
      pts.push([ring[i] - cx, ring[i + 1] - cz]);
    }
  }

  function makeRingShape(points, outset = 0) {
    // Outset polygon along averaged edge outward normals so plinth/cornice sit proud without z-fighting
    const n = points.length;
    const expanded = outset === 0 ? points : points.map((p, i) => {
      const prev = points[(i - 1 + n) % n];
      const next = points[(i + 1) % n];
      const dx1 = p[0] - prev[0], dz1 = p[1] - prev[1], l1 = Math.hypot(dx1, dz1) || 1;
      const dx2 = next[0] - p[0], dz2 = next[1] - p[1], l2 = Math.hypot(dx2, dz2) || 1;
      const nx = (dz1 / l1 + dz2 / l2) * 0.5;
      const nz = (-dx1 / l1 - dx2 / l2) * 0.5;
      const nl = Math.hypot(nx, nz) || 1;
      return [p[0] + (nx / nl) * outset, p[1] + (nz / nl) * outset];
    });
    const shape = new THREE.Shape();
    shape.moveTo(expanded[0][0], -expanded[0][1]);
    for (let i = 1; i < expanded.length; i++) {
      shape.lineTo(expanded[i][0], -expanded[i][1]);
    }
    shape.closePath();
    return shape;
  }

  function extrudeRing(points, yBottom, height, col, outset = 0) {
    const shape = makeRingShape(points, outset);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geo.rotateX(-Math.PI / 2);
    geo.translate(0, yBottom, 0);
    return prep(geo, col);
  }

  // Helper to place a transformed box in local coordinates
  function addBox(parts, w, h, d, x, y, z, rotY, col) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (rotY) g.rotateY(rotY);
    g.translate(x, y + h / 2, z);
    parts.push(prep(g, col));
  }

  // Helper to place a transformed cylinder
  function addCyl(parts, rTop, rBot, h, segs, x, y, z, col) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, segs, 1);
    g.translate(x, y + h / 2, z);
    parts.push(prep(g, col));
  }

  // =========================================================================
  // 1. FISHER UNIVERSITY UNION (aligned to building.rings[0])
  // =========================================================================
  const unionParts = [];
  const eaveH = H - 5.2; // ~13.8 m 3-story Georgian cornice line

  // Sunk foundation plinth (-0.8 m below base) + stone base course + proud water-table sill
  unionParts.push(extrudeRing(pts, -0.8, 1.55, baseCol, 0.25));
  unionParts.push(extrudeRing(pts, 0.75, 0.35, trimCol, 0.10));

  // Main 3-story Georgian red-brick body
  unionParts.push(extrudeRing(pts, 0.75, eaveH - 0.75, wallCol, 0.0));

  // Mid-level string course (between 1st & 2nd floor) + upper entablature/cornice
  unionParts.push(extrudeRing(pts, 5.1, 0.32, trimCol, 0.09));
  unionParts.push(extrudeRing(pts, eaveH - 0.55, 0.65, trimCol, 0.14));

  // Flat slate roof deck + low parapet cap covering the full irregular footprint
  unionParts.push(extrudeRing(pts, eaveH + 0.10, 0.35, roofFlatCol, 0.02));
  unionParts.push(extrudeRing(pts, eaveH + 0.45, 0.22, trimCol, 0.08));

  // Wall-aligned feature helper: places geometry along world-space wall segment (wx0, wz0) -> (wx1, wz1)
  // Outward normal points to the right of p0->p1 in XZ? Let's compute outward normal explicitly from ring orientation.
  function wallBasis(wx0, wz0, wx1, wz1) {
    const ax = wx0 - cx, az = wz0 - cz;
    const bx = wx1 - cx, bz = wz1 - cz;
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz) || 1;
    const tx = dx / len, tz = dz / len; // tangent along wall
    // Check outward normal (ring is CCW in XZ when viewed from +Y? In uncw.json, Edge 8->9 goes (-156,114)->(-132,74), dx>0, dz<0;
    // outward to NW is (-, -), which is (tz, -tx) = (-0.86, -0.51)!)
    const nx = tz, nz = -tx;
    const rotY = Math.atan2(nx, nz); // local +Z faces outward normal (nx, nz), local +X runs along -tangent
    return { mx: (ax + bx) / 2, mz: (az + bz) / 2, len, tx, tz, nx, nz, rotY };
  }

  // Add a grand multi-story glass atrium / lounge curtain-wall bay along a wall segment
  function addGlassAtrium(wx0, wz0, wx1, wz1, spanW, yBot, yTop, bays, proud = 0.09) {
    const wb = wallBasis(wx0, wz0, wx1, wz1);
    const h = yTop - yBot;
    const bayW = spanW / bays;
    // Recessed/proud dark coastal glass backing
    addBox(unionParts, spanW, h, 0.14, wb.mx + wb.nx * proud, yBot, wb.mz + wb.nz * proud, wb.rotY, glassCol);
    // Cream vertical mullions & outer frame
    for (let i = 0; i <= bays; i++) {
      const u = -spanW / 2 + i * bayW;
      const mw = (i === 0 || i === bays) ? 0.28 : 0.16;
      const px = wb.mx + wb.tx * u + wb.nx * (proud + 0.06);
      const pz = wb.mz + wb.tz * u + wb.nz * (proud + 0.06);
      addBox(unionParts, mw, h + 0.1, 0.18, px, yBot, pz, wb.rotY, trimCol);
    }
    // Horizontal transoms (floor spandrels & header)
    const floors = 3;
    for (let f = 0; f <= floors; f++) {
      const fy = yBot + (f / floors) * h;
      const th = (f === 0 || f === floors) ? 0.28 : 0.18;
      addBox(unionParts, spanW + 0.2, th, 0.20, wb.mx + wb.nx * (proud + 0.06), fy - th / 2, wb.mz + wb.nz * (proud + 0.06), wb.rotY, trimCol);
    }
  }

  // Add Georgian punched window bays along a wall segment
  function addWindowRow(wx0, wz0, wx1, wz1, count, margin = 4.0) {
    const wb = wallBasis(wx0, wz0, wx1, wz1);
    const usable = Math.max(4, wb.len - margin * 2);
    const step = usable / Math.max(1, count - 1);
    const floorYs = [1.8, 6.0, 9.8];
    const winHs = [2.4, 2.3, 2.1];
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0 : -usable / 2 + i * step;
      const wx = wb.mx + wb.tx * u;
      const wz = wb.mz + wb.tz * u;
      for (let f = 0; f < floorYs.length; f++) {
        const fy = floorYs[f], fh = winHs[f];
        addBox(unionParts, 1.5, fh, 0.10, wx + wb.nx * 0.05, fy, wz + wb.nz * 0.05, wb.rotY, glassCol);
        // Proud cream lintel & sill
        addBox(unionParts, 1.75, 0.18, 0.14, wx + wb.nx * 0.07, fy + fh, wz + wb.nz * 0.07, wb.rotY, trimCol);
        addBox(unionParts, 1.70, 0.14, 0.14, wx + wb.nx * 0.07, fy - 0.14, wz + wb.nz * 0.07, wb.rotY, trimCol);
      }
    }
  }

  // Add a classical white-columned Georgian entry portico with steps, columns, entablature & triangular pediment
  function addPortico(wx0, wz0, wx1, wz1, width = 12.0, depth = 3.8, cols = 4) {
    const wb = wallBasis(wx0, wz0, wx1, wz1);
    const colH = 7.4;
    const deckH = 0.85;
    // Stone entry steps & landing
    for (let s = 0; s < 3; s++) {
      const sd = depth + 1.8 - s * 0.6;
      const sw = width + 1.6 - s * 0.4;
      const sh = deckH / 3;
      const dist = sd / 2;
      addBox(unionParts, sw, sh, sd, wb.mx + wb.nx * dist, s * sh, wb.mz + wb.nz * dist, wb.rotY, stepsCol);
    }
    // White cylindrical columns
    const span = width - 1.4;
    for (let i = 0; i < cols; i++) {
      const u = cols === 1 ? 0 : -span / 2 + (i / (cols - 1)) * span;
      const px = wb.mx + wb.tx * u + wb.nx * (depth - 0.55);
      const pz = wb.mz + wb.tz * u + wb.nz * (depth - 0.55);
      addBox(unionParts, 0.95, 0.35, 0.95, px, deckH, pz, wb.rotY, trimCol); // plinth block
      addCyl(unionParts, 0.30, 0.36, colH, 8, px, deckH + 0.35, pz, trimCol);
      addBox(unionParts, 0.92, 0.30, 0.92, px, deckH + 0.35 + colH, pz, wb.rotY, trimCol); // capital
    }
    // Portico entablature
    const entY = deckH + 0.35 + colH + 0.30;
    addBox(unionParts, width + 0.6, 0.85, depth + 0.3, wb.mx + wb.nx * (depth / 2), entY, wb.mz + wb.nz * (depth / 2), wb.rotY, trimCol);

    // Triangular pediment & pitched slate roof behind it
    const pedH = 2.6;
    const pedShape = new THREE.Shape();
    pedShape.moveTo(-(width + 0.8) / 2, 0);
    pedShape.lineTo((width + 0.8) / 2, 0);
    pedShape.lineTo(0, pedH);
    pedShape.closePath();
    const pedGeo = new THREE.ExtrudeGeometry(pedShape, { depth: depth + 0.5, bevelEnabled: false });
    pedGeo.translate(0, entY + 0.85, 0);
    pedGeo.rotateY(wb.rotY);
    pedGeo.translate(wb.mx, 0, wb.mz);
    unionParts.push(prep(pedGeo, trimCol));

    // Slate roof cap over portico pediment (slightly proud)
    const roofGeo = new THREE.ExtrudeGeometry(pedShape, { depth: depth + 0.7, bevelEnabled: false });
    roofGeo.scale(1.03, 1.05, 1.0);
    roofGeo.translate(0, entY + 0.92, -0.05);
    roofGeo.rotateY(wb.rotY);
    roofGeo.translate(wb.mx, 0, wb.mz);
    unionParts.push(prep(roofGeo, roofCol));
  }

  // Apply facades to Fisher University Union's major walls:
  // Edge 8: (-156.1, 114.7) -> (-132.5, 74.8) [NW Commons & Amphitheater-facing facade, 46.4m]
  addPortico(-156.1, 114.7, -132.5, 74.8, 13.0, 4.0, 4);
  addGlassAtrium(-156.1, 114.7, -146.5, 98.5, 11.0, 1.2, eaveH - 0.8, 4);
  addGlassAtrium(-142.0, 90.9, -132.5, 74.8, 11.0, 1.2, eaveH - 0.8, 4);

  // Edge 9: (-132.5, 74.8) -> (-86.7, 101.3) [NE facade, 52.9m]
  addGlassAtrium(-122.0, 80.9, -97.2, 95.2, 22.0, 1.2, eaveH - 0.8, 7);
  addWindowRow(-132.5, 74.8, -122.0, 80.9, 3, 2.0);
  addWindowRow(-97.2, 95.2, -86.7, 101.3, 3, 2.0);

  // Edge 10: (-86.7, 101.3) -> (-115.1, 149.7) [SE facade, 56.1m]
  addPortico(-86.7, 101.3, -115.1, 149.7, 11.0, 3.4, 4);
  addWindowRow(-86.7, 101.3, -97.0, 118.9, 4, 2.2);
  addWindowRow(-104.8, 132.1, -115.1, 149.7, 4, 2.2);

  // Edge 12: (-119.9, 146.9) -> (-134.8, 172.4) [SW wing east facade, 29.5m]
  addWindowRow(-119.9, 146.9, -134.8, 172.4, 6, 2.5);

  // Curved glass lounge rotundas (NW apse & SW apse)
  const nwApseX = -152.5 - cx, nwApseZ = 132.2 - cz;
  addCyl(unionParts, 4.1, 4.1, eaveH - 2.2, 10, nwApseX, 1.1, nwApseZ, glassCol);
  addCyl(unionParts, 4.3, 4.3, 0.35, 10, nwApseX, 5.1, nwApseZ, trimCol);
  addCyl(unionParts, 4.35, 4.35, 0.45, 10, nwApseX, eaveH - 0.55, nwApseZ, trimCol);

  const swApseX = -157.0 - cx, swApseZ = 166.5 - cz;
  addCyl(unionParts, 6.2, 6.2, eaveH - 2.2, 12, swApseX, 1.1, swApseZ, glassCol);
  addCyl(unionParts, 6.4, 6.4, 0.35, 12, swApseX, 5.1, swApseZ, trimCol);
  addCyl(unionParts, 6.45, 6.45, 0.5, 12, swApseX, eaveH - 0.55, swApseZ, trimCol);
  // Conical slate rotunda roof over SW apse
  const coneGeo = new THREE.ConeGeometry(6.7, 3.8, 12, 1);
  coneGeo.translate(swApseX, eaveH + 0.1 + 1.9, swApseZ);
  unionParts.push(prep(coneGeo, roofCol));

  // Hipped Slate Roof over main NE-SW wing (aligned to +30 deg / -60 deg axis)
  function addHippedRoof(centerX, centerZ, w, d, h, rotY) {
    // Frustum-like hipped roof using 4-sided cylinder/pyramid stretched to rectangle
    const r = Math.SQRT1_2;
    const g = new THREE.CylinderGeometry(0.35 * r, r, h, 4, 1);
    g.rotateY(Math.PI / 4);
    g.scale(w, 1, d);
    g.rotateY(rotY);
    g.translate(centerX, eaveH + 0.1 + h / 2, centerZ);
    unionParts.push(prep(g, roofCol));
  }

  const mainWingAng = Math.atan2(26.5, 45.8); // ~30 deg
  const mainWingCx = (-156.1 - 86.7) / 2 - cx; // ~ -121.4 - cx
  const mainWingCz = (74.8 + 149.7) / 2 - cz; // ~ 112.25 - cz
  addHippedRoof(mainWingCx, mainWingCz, 52.0, 45.0, 4.8, -mainWingAng);

  // Secondary hipped slate roof over SW wing
  const swWingCx = -148.0 - cx;
  const swWingCz = 152.0 - cz;
  addHippedRoof(swWingCx, swWingCz, 34.0, 26.0, 3.8, -mainWingAng);

  // Roof Dormers along the NW & NE slopes of main hipped roof
  function addDormer(wx0, wz0, wx1, wz1, offsetAlong, insetDist) {
    const wb = wallBasis(wx0, wz0, wx1, wz1);
    const dx = wb.mx + wb.tx * offsetAlong - wb.nx * insetDist;
    const dz = wb.mz + wb.tz * offsetAlong - wb.nz * insetDist;
    const dy = eaveH + 0.8;
    addBox(unionParts, 2.2, 2.2, 2.6, dx, dy, dz, wb.rotY, trimCol);
    addBox(unionParts, 1.3, 1.5, 0.12, dx + wb.nx * 1.32, dy + 0.35, dz + wb.nz * 1.32, wb.rotY, glassCol);
    const dRoof = new THREE.ConeGeometry(1.85, 1.2, 4, 1);
    dRoof.rotateY(Math.PI / 4 + wb.rotY);
    dRoof.translate(dx, dy + 2.2 + 0.6, dz);
    unionParts.push(prep(dRoof, roofCol));
  }
  addDormer(-156.1, 114.7, -132.5, 74.8, -12, 4.2);
  addDormer(-156.1, 114.7, -132.5, 74.8, 12, 4.2);
  addDormer(-132.5, 74.8, -86.7, 101.3, -13, 4.2);
  addDormer(-132.5, 74.8, -86.7, 101.3, 13, 4.2);

  // Georgian Cupola / Lantern atop the main roof ridge
  const cupY = eaveH + 4.7;
  addBox(unionParts, 5.2, 1.4, 5.2, mainWingCx, cupY - 0.6, mainWingCz, -mainWingAng, trimCol);
  addBox(unionParts, 5.6, 0.25, 5.6, mainWingCx, cupY + 0.8, mainWingCz, -mainWingAng, trimCol);
  addCyl(unionParts, 1.85, 1.85, 2.6, 8, mainWingCx, cupY + 1.05, mainWingCz, trimCol);
  addCyl(unionParts, 1.72, 1.72, 1.6, 8, mainWingCx, cupY + 1.5, mainWingCz, glassCol);
  addCyl(unionParts, 2.15, 2.15, 0.3, 8, mainWingCx, cupY + 3.65, mainWingCz, trimCol);
  const spire = new THREE.ConeGeometry(2.1, 3.0, 8, 1);
  spire.translate(mainWingCx, cupY + 3.95 + 1.5, mainWingCz);
  unionParts.push(prep(spire, roofCol));
  // Gold finial spire tip
  addCyl(unionParts, 0.04, 0.14, 1.4, 6, mainWingCx, cupY + 6.9, mainWingCz, accentCol);

  const unionGeo = mergeGeometries(unionParts);
  unionGeo.computeVertexNormals();
  const unionMesh = new THREE.Mesh(unionGeo, material);
  unionMesh.position.set(cx, y0, cz);

  // =========================================================================
  // 2. CAMPUS COMMONS AMPHITHEATER (toward -147.4, 16.3)
  // =========================================================================
  const amphWx = -147.4;
  const amphWz = 16.3;
  const amphY = heightAt ? heightAt(amphWx, amphWz) : y0;
  const amphParts = [];

  // Stage sits on the north/northeast chord (~(-141, 7.5)), facing SSW (~158 deg / +2.76 rad toward (-148, 28))
  const stageOffX = 6.2;  // relative to amphWx (-141.2)
  const stageOffZ = -8.5; // relative to amphWz (7.8)
  const stageFaceAng = Math.atan2(-6.5, 16.0); // faces SSW into the semicircular bowl

  // Stage plinth & concrete deck (sunk -0.7 m into terrain)
  const stageDeck = new THREE.CylinderGeometry(8.2, 8.6, 1.35, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1);
  stageDeck.rotateY(stageFaceAng);
  stageDeck.translate(stageOffX, -0.7 + 0.675, stageOffZ);
  amphParts.push(prep(stageDeck, pavingCol));

  // Brick/stone stage apron wall & cream coping
  const stageApron = new THREE.CylinderGeometry(8.35, 8.65, 0.65, 14, 1, false, -Math.PI * 0.55, Math.PI * 1.1);
  stageApron.rotateY(stageFaceAng);
  stageApron.translate(stageOffX, -0.35, stageOffZ);
  amphParts.push(prep(stageApron, baseCol));

  // Rear stage brick backdrop piers & cream lintel beam
  const backDist = -5.2;
  const bx = stageOffX + Math.sin(stageFaceAng) * backDist;
  const bz = stageOffZ + Math.cos(stageFaceAng) * backDist;
  addBox(amphParts, 12.6, 0.85, 1.4, bx, 0.4, bz, stageFaceAng, baseCol);
  for (const u of [-5.2, -2.6, 2.6, 5.2]) {
    const px = bx + Math.cos(stageFaceAng) * u;
    const pz = bz - Math.sin(stageFaceAng) * u;
    addBox(amphParts, 0.9, 3.2, 0.9, px, 1.25, pz, stageFaceAng, wallCol);
    addBox(amphParts, 1.05, 0.25, 1.05, px, 4.45, pz, stageFaceAng, trimCol);
  }
  addBox(amphParts, 12.2, 0.35, 1.1, bx, 4.7, bz, stageFaceAng, trimCol);

  // Concentric stepped semicircular Amphitheater tiers (alternating stone seat risers & Carolina grass terraces)
  const tiers = 6;
  const arcSpan = Math.PI * 0.98;
  const arcStart = stageFaceAng - arcSpan / 2;
  const arcSegs = 18;

  for (let t = 0; t < tiers; t++) {
    const rInner = 9.5 + t * 2.55;
    const rOuter = rInner + 2.45;
    const tierY = 0.25 + t * 0.42;

    // Grass lawn terrace sector
    const lawnShape = new THREE.Shape();
    for (let s = 0; s <= arcSegs; s++) {
      const a = arcStart + (s / arcSegs) * arcSpan;
      const px = Math.sin(a) * rOuter;
      const pz = Math.cos(a) * rOuter;
      if (s === 0) lawnShape.moveTo(px, -pz);
      else lawnShape.lineTo(px, -pz);
    }
    for (let s = arcSegs; s >= 0; s--) {
      const a = arcStart + (s / arcSegs) * arcSpan;
      lawnShape.lineTo(Math.sin(a) * rInner, -Math.cos(a) * rInner);
    }
    lawnShape.closePath();

    const lawnGeo = new THREE.ExtrudeGeometry(lawnShape, { depth: tierY + 0.65, bevelEnabled: false, curveSegments: 1 });
    lawnGeo.rotateX(-Math.PI / 2);
    lawnGeo.translate(stageOffX, -0.65, stageOffZ);
    amphParts.push(prep(lawnGeo, grassCol));

    // Stone/concrete retaining riser & bench lip along the inner edge of each tier
    const riserShape = new THREE.Shape();
    const rRiserOut = rInner + 0.55;
    for (let s = 0; s <= arcSegs; s++) {
      const a = arcStart + (s / arcSegs) * arcSpan;
      const px = Math.sin(a) * rRiserOut;
      const pz = Math.cos(a) * rRiserOut;
      if (s === 0) riserShape.moveTo(px, -pz);
      else riserShape.lineTo(px, -pz);
    }
    for (let s = arcSegs; s >= 0; s--) {
      const a = arcStart + (s / arcSegs) * arcSpan;
      riserShape.lineTo(Math.sin(a) * rInner, -Math.cos(a) * rInner);
    }
    riserShape.closePath();

    const riserGeo = new THREE.ExtrudeGeometry(riserShape, { depth: tierY + 0.78, bevelEnabled: false, curveSegments: 1 });
    riserGeo.rotateX(-Math.PI / 2);
    riserGeo.translate(stageOffX, -0.65, stageOffZ);
    amphParts.push(prep(riserGeo, stepsCol));
  }

  // Two radial stone stair aisles cutting across the lawn tiers
  for (const aisleOffset of [-0.42, 0.42]) {
    const a = stageFaceAng + aisleOffset;
    for (let t = 0; t < tiers; t++) {
      const rMid = 9.5 + t * 2.55 + 1.25;
      const stepY = 0.25 + t * 0.42 + 0.08;
      const sx = stageOffX + Math.sin(a) * rMid;
      const sz = stageOffZ + Math.cos(a) * rMid;
      addBox(amphParts, 1.5, 0.22, 2.55, sx, stepY - 0.1, sz, a, pavingCol);
    }
  }

  const amphGeo = mergeGeometries(amphParts);
  amphGeo.computeVertexNormals();
  const amphMesh = new THREE.Mesh(amphGeo, material);
  amphMesh.position.set(amphWx, amphY, amphWz);

  const group = new THREE.Group();
  group.add(unionMesh);
  group.add(amphMesh);
  return group;
}

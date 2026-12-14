// landmarks/trask-coliseum.js: UNCW Trask Coliseum (OSM w965900458).
// Opened in 1977: 5,200-seat multi-purpose basketball arena with red/brown brick
// masonry, precast concrete vertical pilasters, an octagonal upper arena drum
// with a stepped slate roof crown, a projecting glass lobby concourse, and a
// Seahawk teal & gold entrance canopy.

export default function build({ THREE, building, heightAt, palette, paint, mergeGeometries, material }) {
  const ring = building?.rings?.[0];
  let cx = -584.95, cz = 196.3, ang = Math.PI / 6;
  let uMin = -41.3, uMax = 43.5, vMin = -39.4, vMax = 56.3;

  if (ring && ring.length >= 6) {
    const pts = [];
    for (let i = 0; i < ring.length; i += 2) pts.push([ring[i], ring[i + 1]]);
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    cx = (minX + maxX) / 2;
    cz = (minZ + maxZ) / 2;

    let bestLen = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len > bestLen) {
        bestLen = len;
        ang = Math.atan2(dz, dx);
      }
    }

    const ca = Math.cos(ang), sa = Math.sin(ang);
    uMin = Infinity; uMax = -Infinity; vMin = Infinity; vMax = -Infinity;
    for (const [x, z] of pts) {
      const u = (x - cx) * ca + (z - cz) * sa;
      const v = -(x - cx) * sa + (z - cz) * ca;
      if (u < uMin) uMin = u;
      if (u > uMax) uMax = u;
      if (v < vMin) vMin = v;
      if (v > vMax) vMax = v;
    }
  }

  const y0 = building?.base ?? heightAt(cx, cz);
  const H = building?.h ?? 19;

  const brick = palette.wall;            // #9e4b3a Georgian red brick
  const brickLight = palette.wallBrickLight || '#b35c47';
  const concrete = palette.wallAlt || '#dfd5c6'; // precast concrete / limestone
  const trim = palette.trim;             // #f3ece1 warm cream trim
  const baseCol = palette.base;          // #7d5347 base course
  const roofDark = palette.roof;         // #4d5962 coastal slate
  const roofPitch = palette.roofPitched; // #5d6870
  const glass = palette.glass;           // #3c4e59 dark coastal glass
  const stepsCol = palette.steps || '#cfc7b8';
  const teal = palette.body || '#006666';     // UNCW Seahawk Teal
  const gold = palette.accent || '#d4a22a';   // Seahawk Gold

  const parts = [];
  const prep = (g, col) => {
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (nonIdx.getAttribute('uv')) nonIdx.deleteAttribute('uv');
    return paint(nonIdx, col);
  };
  const addBox = (w, h, d, x, y, z, col, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d);
    if (ry) g.rotateY(ry);
    g.translate(x, y + h / 2, z);
    parts.push(prep(g, col));
  };
  const addCyl = (rt, rb, h, seg, x, y, z, col, ry = 0, sx = 1, sz = 1) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1);
    if (ry) g.rotateY(ry);
    if (sx !== 1 || sz !== 1) g.scale(sx, 1, sz);
    g.translate(x, y + h / 2, z);
    parts.push(prep(g, col));
  };

  // Main arena core bounds in local (u, v) coordinates
  const coreU0 = -36.9, coreU1 = 30.0;
  const coreV0 = -39.4, coreV1 = 30.4;
  const coreCx = (coreU0 + coreU1) / 2; // -3.45
  const coreCz = (coreV0 + coreV1) / 2; // -4.50
  const coreW = coreU1 - coreU0;        // 66.9
  const coreD = coreV1 - coreV0;        // 69.8

  // 1. Plinth sunk -0.8 m below grade pad
  addBox(coreW + 1.4, 1.4, coreD + 1.4, coreCx, -0.8, coreCz, baseCol);

  // 2. Lower brick & concrete arena concourse box (y: 0.6 .. 11.4 m)
  const lowerH = Math.min(10.8, H * 0.57);
  addBox(coreW, lowerH, coreD, coreCx, 0.6, coreCz, brick);
  // Concrete belt course / entablature above lower concourse
  addBox(coreW + 0.5, 0.75, coreD + 0.5, coreCx, 0.6 + lowerH, coreCz, concrete);
  // Ground-level concrete water-table trim
  addBox(coreW + 0.3, 0.45, coreD + 0.3, coreCx, 0.6, coreCz, concrete);

  // Rhythmic vertical pilasters along all 4 sides of lower arena drum (proud by 0.22 m)
  const pilasterH = lowerH - 0.1;
  const uCount = 10;
  for (let i = 0; i <= uCount; i++) {
    const px = coreU0 + 2.4 + (i / uCount) * (coreW - 4.8);
    addBox(0.95, pilasterH, 0.44, px, 0.65, coreV0 - 0.12, concrete);
    addBox(0.95, pilasterH, 0.44, px, 0.65, coreV1 + 0.12, concrete);
  }
  const vCount = 10;
  for (let i = 0; i <= vCount; i++) {
    const pz = coreV0 + 2.4 + (i / vCount) * (coreD - 4.8);
    addBox(0.44, pilasterH, 0.95, coreU0 - 0.12, 0.65, pz, concrete);
    addBox(0.44, pilasterH, 0.95, coreU1 + 0.12, 0.65, pz, concrete);
  }

  // Clerestory dark glass band tucked just under the belt course on the 4 facades
  addBox(coreW - 6.0, 1.35, 0.16, coreCx, 0.6 + lowerH - 1.75, coreV0 - 0.04, glass);
  addBox(coreW - 6.0, 1.35, 0.16, coreCx, 0.6 + lowerH - 1.75, coreV1 + 0.04, glass);
  addBox(0.16, 1.35, coreD - 6.0, coreU0 - 0.04, 0.6 + lowerH - 1.75, coreCz, glass);
  addBox(0.16, 1.35, coreD - 6.0, coreU1 + 0.04, 0.6 + lowerH - 1.75, coreCz, glass);

  // 3. Four corner stair/mechanical towers matching w965900458 corner projections
  const corners = [
    [22.9, 31.8, 8.8, 3.6],   // (+u, +v)
    [-29.6, 31.7, 9.4, 3.6],  // (-u, +v) N
    [-39.1, 21.7, 4.4, 10.6], // (-u, +v) W
    [-38.8, -31.8, 5.0, 9.9], // (-u, -v)
    [32.7, -31.6, 5.4, 10.8], // (+u, -v)
  ];
  const towerH = lowerH + 1.8;
  for (const [tx, tz, tw, td] of corners) {
    addBox(tw + 0.5, 1.4, td + 0.5, tx, -0.8, tz, baseCol);
    addBox(tw, towerH, td, tx, 0.6, tz, brickLight);
    addBox(tw + 0.35, 0.45, td + 0.35, tx, 0.6 + towerH, tz, trim);
    addBox(tw + 0.1, 0.3, td + 0.1, tx, 0.6 + towerH + 0.45, tz, roofDark);
  }

  // 4. Iconic octagonal upper arena drum & stepped roof crown
  const drumY = 0.6 + lowerH + 0.75;
  const drumH = Math.max(3.2, H - lowerH - 4.4);
  const octR = Math.min(coreW, coreD) * 0.49;
  const sx = coreW / (octR * 2), sz = coreD / (octR * 2);

  // Octagonal upper wall drum (brick)
  addCyl(octR, octR * 1.01, drumH, 8, coreCx, drumY, coreCz, brick, Math.PI / 8, sx, sz);

  // 8 vertical concrete ribs at the octagon vertices, proud of the drum
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const rx = coreCx + Math.sin(a) * octR * sx * 0.99;
    const rz = coreCz + Math.cos(a) * octR * sz * 0.99;
    addBox(1.1, drumH + 0.2, 1.1, rx, drumY, rz, concrete, a);
  }

  // Deep overhanging fascia / cornice ring around octagonal drum
  const fasciaY = drumY + drumH;
  addCyl(octR * 1.045, octR * 1.03, 0.85, 8, coreCx, fasciaY, coreCz, trim, Math.PI / 8, sx, sz);
  addCyl(octR * 1.055, octR * 1.05, 0.35, 8, coreCx, fasciaY + 0.85, coreCz, roofDark, Math.PI / 8, sx, sz);

  // Stepped sloped octagonal roof crown (Tier 1)
  const roof1Y = fasciaY + 1.2;
  const roof1H = 2.1;
  addCyl(octR * 0.68, octR * 1.03, roof1H, 8, coreCx, roof1Y, coreCz, roofDark, Math.PI / 8, sx, sz);

  // Raised central clerestory monitor & upper roof cap (Tier 2)
  const monY = roof1Y + roof1H;
  addCyl(octR * 0.65, octR * 0.66, 0.9, 8, coreCx, monY, coreCz, concrete, Math.PI / 8, sx, sz);
  addCyl(octR * 0.665, octR * 0.665, 0.55, 8, coreCx, monY + 0.18, coreCz, glass, Math.PI / 8, sx, sz);
  addCyl(octR * 0.25, octR * 0.68, 1.45, 8, coreCx, monY + 0.9, coreCz, roofPitch, Math.PI / 8, sx, sz);
  // Subtle rooftop mechanical penthouse / crown cap
  addBox(10.5, 0.9, 10.5, coreCx, monY + 2.1, coreCz, roofDark);
  addBox(10.9, 0.2, 10.9, coreCx, monY + 3.0, coreCz, trim);

  // 5. Projecting Front Glass Lobby Concourse (+v wing: u in [-10.6, 8.9], v in [30.4, 56.3])
  const lobCx = -0.85, lobW = 19.5;
  const lobV0 = 30.2, lobV1 = 56.3;
  const lobCz = (lobV0 + lobV1) / 2;
  const lobD = lobV1 - lobV0; // 26.1
  const lobH = Math.min(9.4, lowerH - 1.2);

  addBox(lobW + 1.2, 1.4, lobD + 1.2, lobCx, -0.8, lobCz, baseCol);
  // Side brick piers framing the glass concourse
  addBox(2.4, lobH, lobD, lobCx - lobW / 2 + 1.2, 0.6, lobCz, brick);
  addBox(2.4, lobH, lobD, lobCx + lobW / 2 - 1.2, 0.6, lobCz, brick);
  // Recessed dark coastal glass concourse core
  addBox(lobW - 4.4, lobH - 0.5, lobD - 0.4, lobCx, 0.6, lobCz, glass);
  // Vertical limestone mullions along the front and sides of the glass lobby
  for (let i = -3; i <= 3; i++) {
    const mx = lobCx + i * 2.2;
    addBox(0.32, lobH - 0.3, 0.36, mx, 0.6, lobV1 - 0.08, trim);
  }
  for (let i = 1; i <= 4; i++) {
    const mz = lobV0 + i * (lobD / 5);
    addBox(0.36, lobH - 0.3, 0.36, lobCx - lobW / 2 - 0.06, 0.6, mz, concrete);
    addBox(0.36, lobH - 0.3, 0.36, lobCx + lobW / 2 + 0.06, 0.6, mz, concrete);
  }
  // Lobby roof fascia & slate roof
  addBox(lobW + 0.9, 0.65, lobD + 0.9, lobCx, 0.6 + lobH, lobCz, trim);
  addBox(lobW + 0.4, 0.35, lobD + 0.4, lobCx, 0.6 + lobH + 0.65, lobCz, roofDark);

  // 6. Seahawk Teal (#006666) & Gold (#d4a22a) Entrance Canopy & Plaza Steps
  const canY = 4.35;
  const canW = lobW + 1.8, canD = 4.6, canZ = lobV1 + canD / 2 - 0.4;
  // Canopy structural deck
  addBox(canW, 0.35, canD, lobCx, canY, canZ, concrete);
  // Seahawk Teal fascia band around canopy
  addBox(canW + 0.16, 0.65, canD + 0.16, lobCx, canY + 0.35, canZ, teal);
  // Seahawk Gold accent stripe proud of teal fascia
  addBox(canW + 0.28, 0.18, canD + 0.28, lobCx, canY + 0.55, canZ, gold);
  // Twin concrete entrance piers supporting canopy
  addBox(0.95, canY - 0.5, 0.95, lobCx - lobW / 2 + 1.0, 0.6, lobV1 + canD - 1.1, concrete);
  addBox(0.95, canY - 0.5, 0.95, lobCx + lobW / 2 - 1.0, 0.6, lobV1 + canD - 1.1, concrete);
  // Entry plaza steps
  addBox(lobW + 2.6, 0.35, 3.2, lobCx, 0.25, lobV1 + 1.6, stepsCol);
  addBox(lobW + 3.4, 0.25, 4.4, lobCx, 0.0, lobV1 + 2.2, stepsCol);

  // 7. East / Northeast Auxiliary Wing (+u wing: u in [30.0, 43.5], v in [-21.8, 12.1])
  const ewU0 = 29.8, ewU1 = 43.5;
  const ewV0 = -21.8, ewV1 = 12.1;
  const ewCx = (ewU0 + ewU1) / 2, ewCz = (ewV0 + ewV1) / 2;
  const ewW = ewU1 - ewU0, ewD = ewV1 - ewV0;
  const ewH = Math.min(8.8, lowerH - 1.6);

  addBox(ewW + 1.0, 1.4, ewD + 1.0, ewCx, -0.8, ewCz, baseCol);
  addBox(ewW, ewH, ewD, ewCx, 0.6, ewCz, brick);
  for (let i = 0; i <= 5; i++) {
    const pz = ewV0 + 2.2 + (i / 5) * (ewD - 4.4);
    addBox(0.4, ewH - 0.1, 0.85, ewU1 + 0.1, 0.65, pz, concrete);
  }
  // Auxiliary wing glass entry bay & slate parapet
  addBox(0.18, 3.4, 8.0, ewU1 + 0.05, 0.6, ewCz, glass);
  addBox(ewW + 0.6, 0.55, ewD + 0.6, ewCx, 0.6 + ewH, ewCz, trim);
  addBox(ewW + 0.2, 0.35, ewD + 0.2, ewCx, 0.6 + ewH + 0.55, ewCz, roofDark);

  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  mesh.rotation.y = -ang;
  return mesh;
}

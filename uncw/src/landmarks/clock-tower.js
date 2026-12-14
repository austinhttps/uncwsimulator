// landmarks/clock-tower.js: UNCW Millennium Clock Tower & Campus Commons Plaza Apron.
// Standalone landmark centered at (-122.6, -62.9) on Campus Commons (no OSM building record).
// Georgian red-brick tower (~20 m tall) with stepped limestone plinth, arched base, quoined
// brick shaft, 4 clock faces with Seahawk Gold rims, open white octagonal belfry with bell,
// and copper-teal/slate spire with gold finial, set on an octagonal brick-and-concrete plaza.

export default function build({ THREE, building, heightAt, palette, paint, mergeGeometries, material }) {
  const cx = building ? (building.box[0] + building.box[2]) / 2 : -122.6;
  const cz = building ? (building.box[1] + building.box[3]) / 2 : -62.9;
  const y0 = building?.base ?? (typeof heightAt === 'function' ? heightAt(cx, cz) : 0);

  const brick = palette?.wall ?? '#9e4b3a';
  const brickDark = palette?.base ?? '#7d5347';
  const trim = palette?.trim ?? '#f3ece1';
  const limestone = palette?.wallAlt ?? '#dfd5c6';
  const paving = palette?.paving ?? '#dcd4c5';
  const brickPaver = '#8c4536';
  const copperTeal = '#44736e';
  const slate = palette?.roofPitched ?? '#5d6870';
  const gold = palette?.accent ?? '#d4a22a';
  const darkMetal = '#1e2932';
  const bellBronze = '#b5893a';

  const parts = [];
  const add = (geom, col) => {
    const g = geom.index ? geom.toNonIndexed() : geom;
    if (g.attributes.uv) g.deleteAttribute('uv');
    parts.push(paint(g, col));
  };

  const box = (w, h, d, x, y, z, col) =>
    add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), col);

  const cyl = (rt, rb, h, seg, x, y, z, col, rotY = 0) => {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1);
    if (rotY) g.rotateY(rotY);
    add(g.translate(x, y + h / 2, z), col);
  };

  // --- 1. Campus Commons Plaza Apron (sunk -0.8 m into terrain) ---
  const OCT = 8;
  const octRot = Math.PI / 8;
  cyl(13.2, 13.4, 0.82, OCT, 0, -0.8, 0, paving, octRot);     // outer sandy concrete apron (top y=0.02)
  cyl(9.6, 9.6, 0.04, OCT, 0, 0.01, 0, limestone, octRot);     // limestone border ring (top y=0.05)
  cyl(9.1, 9.1, 0.04, OCT, 0, 0.02, 0, brickPaver, octRot);    // brick-paver medallion (top y=0.06)
  cyl(6.2, 6.2, 0.03, OCT, 0, 0.04, 0, paving, octRot);        // inner concrete ring (top y=0.07)

  // Cardinal brick walkway spokes across the plaza apron
  for (let k = 0; k < 2; k++) {
    const g = new THREE.BoxGeometry(2.2, 0.04, 24.4).translate(0, 0.045, 0);
    if (k === 1) g.rotateY(Math.PI / 2);
    add(g, brickPaver);
  }

  // --- 2. Stepped Stone Plinth (sunk -0.8 m into terrain) ---
  cyl(5.2, 5.3, 1.15, OCT, 0, -0.8, 0, limestone, octRot);     // step 1 (top y=0.35)
  cyl(4.5, 4.5, 0.35, OCT, 0, 0.35, 0, limestone, octRot);     // step 2 (top y=0.70)
  box(5.0, 0.40, 5.0, 0, 0.70, 0, brickDark);                  // square base course (top y=1.10)
  box(5.24, 0.22, 5.24, 0, 1.10, 0, limestone);                // proud plinth cap (top y=1.32)

  // --- 3. Arched Red-Brick Base (y = 1.32 .. 5.32, h = 4.0 m) ---
  const archPath = (path, ax, r, spring, seg = 10) => {
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI - (i / seg) * Math.PI;
      path.lineTo(ax + Math.cos(a) * r, spring + Math.sin(a) * r);
    }
  };

  function archPanel(w, h, t, r, spring) {
    const shape = new THREE.Shape();
    shape.moveTo(-w / 2, 0);
    shape.lineTo(-r, 0);
    archPath(shape, 0, r, spring);
    shape.lineTo(r, 0);
    shape.lineTo(w / 2, 0);
    shape.lineTo(w / 2, h);
    shape.lineTo(-w / 2, h);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 1 });
  }

  const baseSide = 4.2, baseH = 4.0, wallT = 0.55, baseY = 1.32;
  for (let k = 0; k < 4; k++) {
    const w = k % 2 ? baseSide - 2 * wallT : baseSide;
    const g = archPanel(w, baseH, wallT, 1.02, 2.35)
      .translate(0, baseY, baseSide / 2 - wallT)
      .rotateY((k * Math.PI) / 2);
    add(g, brick);

    // Arch keystone & impost blocks (proud by 0.08 m)
    const faceZ = baseSide / 2 + 0.04;
    const key = new THREE.BoxGeometry(0.28, 0.42, 0.12).translate(0, baseY + 3.42, faceZ).rotateY((k * Math.PI) / 2);
    add(key, trim);
    for (const sx of [-1.06, 1.06]) {
      const imp = new THREE.BoxGeometry(0.28, 0.18, 0.12).translate(sx, baseY + 2.35, faceZ).rotateY((k * Math.PI) / 2);
      add(imp, trim);
    }
  }
  // Interior dark stone floor & coffered ceiling visible through the arches
  box(baseSide - 2 * wallT, 0.12, baseSide - 2 * wallT, 0, baseY, 0, brickDark);
  box(baseSide - 2 * wallT, 0.25, baseSide - 2 * wallT, 0, baseY + baseH - 0.25, 0, brickDark);

  // Corner limestone quoins on arched base (proud by 0.07 m)
  function addQuoins(side, yStart, count, stepH, col) {
    const c = side / 2 + 0.03;
    for (let i = 0; i < count; i++) {
      const qy = yStart + i * stepH;
      const w1 = i % 2 === 0 ? 0.46 : 0.30;
      const w2 = i % 2 === 0 ? 0.30 : 0.46;
      const qh = stepH * 0.68;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          box(w1, qh, w2, sx * (c - w1 / 2 + 0.06), qy, sz * (c - w2 / 2 + 0.06), col);
        }
      }
    }
  }
  addQuoins(baseSide, baseY + 0.15, 7, 0.54, trim);

  // Proud string course above arched base (y = 5.32 .. 5.66)
  box(4.54, 0.34, 4.54, 0, 5.32, 0, trim);

  // --- 4. Tiered Brick Shaft (y = 5.66 .. 10.66) ---
  // Lower shaft (y = 5.66 .. 8.36, side = 3.70 m)
  const shaft1Side = 3.70, shaft1Y = 5.66, shaft1H = 2.70;
  box(shaft1Side, shaft1H, shaft1Side, 0, shaft1Y, 0, brick);
  addQuoins(shaft1Side, shaft1Y + 0.12, 5, 0.50, trim);

  // Mid-shaft limestone string course (y = 8.36 .. 8.64)
  box(4.00, 0.28, 4.00, 0, 8.36, 0, trim);

  // Upper shaft (y = 8.64 .. 10.66, side = 3.44 m) with recessed vertical panels
  const shaft2Side = 3.44, shaft2Y = 8.64, shaft2H = 2.02;
  box(shaft2Side, shaft2H, shaft2Side, 0, shaft2Y, 0, brick);
  for (let k = 0; k < 4; k++) {
    const rot = (k * Math.PI) / 2;
    const panel = new THREE.BoxGeometry(1.15, 1.45, 0.08)
      .translate(0, shaft2Y + 1.0, shaft2Side / 2 + 0.02)
      .rotateY(rot);
    add(panel, brickDark);
    const sill = new THREE.BoxGeometry(1.32, 0.14, 0.14)
      .translate(0, shaft2Y + 0.24, shaft2Side / 2 + 0.05)
      .rotateY(rot);
    add(sill, trim);
  }

  // Belt course below clock stage (y = 10.66 .. 11.00)
  box(3.80, 0.34, 3.80, 0, 10.66, 0, trim);

  // --- 5. Clock Stage & 4 Clock Faces (y = 11.00 .. 14.00) ---
  const clockSide = 3.36, clockY = 11.00, clockH = 3.00;
  box(clockSide, clockH, clockSide, 0, clockY, 0, brick);

  // Corner pilasters on clock stage (proud by 0.07 m)
  const pOff = clockSide / 2 - 0.14;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      box(0.42, clockH, 0.42, sx * pOff, clockY, sz * pOff, trim);
    }
  }

  // 4 Clock faces (one per cardinal direction), proud of the brick wall
  const dialY = clockY + clockH * 0.52;
  const faceDist = clockSide / 2;
  for (let k = 0; k < 4; k++) {
    const rot = (k * Math.PI) / 2;

    // Gold outer bezel ring
    const bezel = new THREE.CylinderGeometry(1.06, 1.06, 0.10, 24, 1)
      .rotateX(Math.PI / 2)
      .translate(0, dialY, faceDist + 0.05)
      .rotateY(rot);
    add(bezel, gold);

    // White/cream clock dial
    const dial = new THREE.CylinderGeometry(0.93, 0.93, 0.08, 24, 1)
      .rotateX(Math.PI / 2)
      .translate(0, dialY, faceDist + 0.09)
      .rotateY(rot);
    add(dial, trim);

    // 12 dark hour tick marks
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const isMajor = h % 3 === 0;
      const tickLen = isMajor ? 0.16 : 0.10;
      const tickW = isMajor ? 0.055 : 0.035;
      const tr = 0.78 - tickLen / 2;
      const tick = new THREE.BoxGeometry(tickW, tickLen, 0.04)
        .rotateZ(-a)
        .translate(Math.sin(a) * tr, dialY + Math.cos(a) * tr, faceDist + 0.13)
        .rotateY(rot);
      add(tick, darkMetal);
    }

    // Clock hands set to ~4:45 (Golden Hour)
    const hourAngle = ((4 + 45 / 60) / 12) * Math.PI * 2;
    const minAngle = (45 / 60) * Math.PI * 2;
    const hourHand = new THREE.BoxGeometry(0.065, 0.46, 0.04)
      .translate(0, 0.19, 0)
      .rotateZ(-hourAngle)
      .translate(0, dialY, faceDist + 0.145)
      .rotateY(rot);
    add(hourHand, darkMetal);

    const minHand = new THREE.BoxGeometry(0.045, 0.68, 0.04)
      .translate(0, 0.29, 0)
      .rotateZ(-minAngle)
      .translate(0, dialY, faceDist + 0.155)
      .rotateY(rot);
    add(minHand, darkMetal);

    // Center gold cap
    const boss = new THREE.CylinderGeometry(0.08, 0.08, 0.06, 12, 1)
      .rotateX(Math.PI / 2)
      .translate(0, dialY, faceDist + 0.165)
      .rotateY(rot);
    add(boss, gold);
  }

  // Stepped cornice above clock stage (y = 14.00 .. 14.40)
  box(3.72, 0.18, 3.72, 0, 14.00, 0, trim);
  box(3.96, 0.22, 3.96, 0, 14.18, 0, trim);

  // --- 6. Open White Octagonal Belfry / Cupola (y = 14.40 .. 17.00) ---
  const belfryY = 14.40;
  cyl(1.58, 1.66, 0.26, OCT, 0, belfryY, 0, trim, octRot);     // octagonal cupola plinth

  // 8 slender white columns around the open belfry
  const colY = belfryY + 0.26;
  const colH = 2.05;
  const colR = 1.32;
  for (let i = 0; i < OCT; i++) {
    const a = (i / OCT) * Math.PI * 2 + octRot;
    const px = Math.cos(a) * colR;
    const pz = Math.sin(a) * colR;
    cyl(0.10, 0.12, colH, 10, px, colY, pz, trim);
    // Column capital & base collars
    box(0.28, 0.10, 0.28, px, colY, pz, trim);
    box(0.28, 0.10, 0.28, px, colY + colH - 0.10, pz, trim);
  }

  // Carillon bell hanging inside the open belfry
  cyl(0.18, 0.34, 0.55, 12, 0, colY + 0.85, 0, bellBronze);
  cyl(0.38, 0.42, 0.12, 12, 0, colY + 0.74, 0, bellBronze);
  cyl(0.06, 0.06, 0.55, 8, 0, colY + 1.40, 0, darkMetal);

  // Belfry entablature & cornice ring (y = 16.71 .. 17.10)
  cyl(1.62, 1.54, 0.22, OCT, 0, colY + colH, 0, trim, octRot);
  cyl(1.78, 1.68, 0.18, OCT, 0, colY + colH + 0.22, 0, trim, octRot);

  // --- 7. Copper-Teal / Slate Spire with Gold Finial (y = 17.11 .. 20.65) ---
  const spireBaseY = colY + colH + 0.40;
  cyl(1.02, 1.66, 0.65, OCT, 0, spireBaseY, 0, slate, octRot);          // lower slate bell-roof
  cyl(0.04, 1.04, 2.25, OCT, 0, spireBaseY + 0.65, 0, copperTeal, octRot); // tall copper-teal spire

  // Seahawk Gold finial at apex
  const finialY = spireBaseY + 2.90;
  add(new THREE.SphereGeometry(0.14, 12, 8).translate(0, finialY, 0), gold);
  cyl(0.025, 0.04, 0.68, 8, 0, finialY + 0.08, 0, gold);
  box(0.36, 0.04, 0.04, 0, finialY + 0.45, 0, gold);

  // Merge all parts into 1 draw call
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  mesh.name = 'landmark:clock-tower';
  return mesh;
}

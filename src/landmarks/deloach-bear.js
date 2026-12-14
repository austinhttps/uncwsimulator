// landmarks/deloach-bear.js: Shared Georgian brick hall builder for DeLoach Hall (w309001931) and Bear Hall (w309001932).
export default function buildGeorgianHall({ THREE, building, palette, paint, mergeGeometries, material }) {
  const ring = building.rings[0];
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;

  let bestLen = 0, ux = 1, uz = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L > bestLen) { bestLen = L; ux = (b[0] - a[0]) / L; uz = (b[1] - a[1]) / L; }
  }
  let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
  for (const [x, z] of ring) {
    const dx = x - cx, dz = z - cz;
    const s = dx * ux + dz * uz, t = -dx * uz + dz * ux;
    s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t);
  }
  const W = s1 - s0, D = t1 - t0;
  const y0 = building.base;
  const wallH = Math.max(10.5, (building.h || 16) * 0.68);
  const parts = [];
  const prep = (g, hex) => { const k = g.index ? g.toNonIndexed() : g; k.deleteAttribute('uv'); return paint(k, hex); };
  const box = (w, h, d, x, y, z, hex) => parts.push(prep(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex));

  const brick = palette.wall, trim = palette.trim, roof = palette.roofPitched, glass = palette.glass, base = palette.base;

  // Plinth & water table
  box(W + 0.9, 1.4, D + 0.9, 0, -0.8, 0, base);
  box(W + 0.25, 0.25, D + 0.25, 0, 0.6, 0, trim);
  // Main brick body
  box(W, wallH, D, 0, 0.6, 0, brick);
  box(W + 0.35, 0.5, D + 0.35, 0, 0.6 + wallH, 0, trim);

  // Symmetrical window bays on front & back
  const cols = Math.max(5, Math.floor(W / 6.5));
  for (let fl = 0; fl < 3; fl++) {
    const wy = 1.6 + fl * (wallH / 3.2);
    for (let i = 0; i < cols; i++) {
      const wx = -W * 0.40 + (i / (cols - 1 || 1)) * W * 0.80;
      box(1.5, 2.0, D + 0.14, wx, wy, 0, glass);
      box(1.75, 0.18, D + 0.22, wx, wy - 0.12, 0, trim);
      box(1.75, 0.18, D + 0.22, wx, wy + 2.0, 0, trim);
    }
  }

  // White-columned Georgian entrance portico
  const pz = D * 0.5 + 1.6;
  for (const sx of [-3.4, -1.3, 1.3, 3.4]) {
    parts.push(prep(new THREE.CylinderGeometry(0.26, 0.30, wallH * 0.72, 8).translate(sx, 0.6 + wallH * 0.36, pz), trim));
  }
  box(8.8, 0.55, 3.6, 0, 0.6 + wallH * 0.72, pz - 0.8, trim);
  const ped = new THREE.ConeGeometry(8.8 / Math.SQRT2, 2.0, 4).rotateY(Math.PI / 4).scale(1, 1, 0.32).translate(0, 0.6 + wallH * 0.72 + 1.55, pz - 0.8);
  parts.push(prep(ped, trim));

  // Hipped slate roof
  const rH = Math.min(4.2, D * 0.18);
  const rGeo = new THREE.ConeGeometry(Math.max(W, D) * 0.68, rH, 4).rotateY(Math.PI / 4).scale(W / Math.max(W, D), 1, D / Math.max(W, D)).translate(0, 1.1 + wallH + rH / 2, 0);
  parts.push(prep(rGeo, roof));

  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  mesh.rotation.y = Math.atan2(-uz, ux);
  return mesh;
}

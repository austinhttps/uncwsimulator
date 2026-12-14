// landmarks/wagoner-hall.js: Wagoner Dining Hall (OSM w309003983).
export default function buildWagonerHall({ THREE, building, palette, paint, mergeGeometries, material }) {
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
  const parts = [];
  const prep = (g, hex) => { const k = g.index ? g.toNonIndexed() : g; k.deleteAttribute('uv'); return paint(k, hex); };
  const box = (w, h, d, x, y, z, hex) => parts.push(prep(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex));

  const brick = palette.wall, trim = palette.trim, roof = palette.roofPitched, glass = palette.glass, base = palette.base;

  // Plinth
  box(W + 1.0, 1.3, D + 1.0, 0, -0.8, 0, base);
  // Main brick dining hall massing
  box(W * 0.90, 9.2, D * 0.84, 0, 0.5, 0, brick);
  box(W * 0.90 + 0.3, 0.45, D * 0.84 + 0.3, 0, 9.7, 0, trim);

  // Glass dining pavilion bays on front/sides
  box(W * 0.54, 7.2, D * 0.92, 0, 0.5, 0, glass);
  // Brick piers framing the glass
  for (let i = -2; i <= 2; i++) {
    box(1.4, 8.8, D * 0.94, i * (W * 0.13), 0.5, 0, brick);
  }

  // Hipped slate roof
  const rGeo = new THREE.ConeGeometry(Math.max(W, D) * 0.52, 4.2, 4).rotateY(Math.PI / 4).scale(W / Math.max(W, D), 1, D / Math.max(W, D)).translate(0, 12.2, 0);
  parts.push(prep(rGeo, roof));

  // Entry portico
  box(W * 0.24, 0.5, 5.2, 0, 6.2, D * 0.46, trim);
  for (const sx of [-1, 1]) {
    parts.push(prep(new THREE.CylinderGeometry(0.28, 0.32, 5.7, 8).translate(sx * W * 0.09, 3.35, D * 0.49), trim));
  }

  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  mesh.rotation.y = Math.atan2(-uz, ux);
  return mesh;
}

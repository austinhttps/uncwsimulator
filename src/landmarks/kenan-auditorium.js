// landmarks/kenan-auditorium.js: Kenan Auditorium (OSM w309003590).
export default function buildKenanAuditorium({ THREE, building, palette, paint, mergeGeometries, material }) {
  const ring = building.rings[0];
  let cx = 0, cz = 0;
  for (const [x, z] of ring) { cx += x; cz += z; }
  cx /= ring.length; cz /= ring.length;

  // OBB orientation from longest edge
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

  const brick = palette.wall, trim = palette.trim, roof = palette.roof, glass = palette.glass, base = palette.base;

  // Plinth
  box(W + 1.0, 1.4, D + 1.0, 0, -0.8, 0, base);
  // Main auditorium hall
  box(W * 0.92, 10.5, D * 0.85, 0, 0.6, 0, brick);
  box(W * 0.92 + 0.3, 0.5, D * 0.85 + 0.3, 0, 11.1, 0, trim);
  box(W * 0.88, 0.8, D * 0.81, 0, 11.6, 0, roof);

  // Stage fly-tower at rear
  box(W * 0.42, 15.2, D * 0.44, 0, 0.6, -D * 0.22, brick);
  box(W * 0.42 + 0.26, 0.45, D * 0.44 + 0.26, 0, 15.8, -D * 0.22, trim);
  box(W * 0.39, 0.7, D * 0.40, 0, 16.25, -D * 0.22, roof);

  // White-columned front portico + glass lobby
  const pz = D * 0.45;
  box(W * 0.52, 7.6, 3.6, 0, 0.6, pz - 1.2, glass);
  for (let i = -3; i <= 3; i++) {
    const x = i * (W * 0.072);
    parts.push(prep(new THREE.CylinderGeometry(0.30, 0.35, 8.2, 10).translate(x, 4.7, pz + 1.4), trim));
  }
  box(W * 0.56, 0.75, 4.4, 0, 8.8, pz - 0.1, trim);
  // Triangular pediment
  const ped = new THREE.ConeGeometry((W * 0.56) / Math.SQRT2, 2.4, 4).rotateY(Math.PI / 4).scale(1, 1, 0.28).translate(0, 10.75, pz - 0.1);
  parts.push(prep(ped, trim));

  // Front steps
  for (let s = 0; s < 3; s++) {
    box(W * 0.58 + s * 0.6, 0.22, 1.2, 0, -0.05 + (2 - s) * 0.22, pz + 2.4 + s * 0.9, trim);
  }

  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  mesh.rotation.y = Math.atan2(-uz, ux);
  return mesh;
}

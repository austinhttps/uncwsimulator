// landmarks/rec-center.js: UNCW Student Recreation Center (OSM r4127093).
export default function buildRecCenter({ THREE, building, palette, paint, mergeGeometries, material }) {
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

  const brick = palette.wall, trim = palette.trim, roof = palette.roof, glass = palette.glass, teal = '#006666', base = palette.base;

  // Plinth
  box(W + 1.0, 1.4, D + 1.0, 0, -0.8, 0, base);
  // Main athletic gym volume
  box(W * 0.92, 11.4, D * 0.88, 0, 0.6, 0, brick);
  box(W * 0.92 + 0.3, 0.55, D * 0.88 + 0.3, 0, 12.0, 0, trim);

  // Curved / stepped barrel roof crown
  box(W * 0.72, 2.2, D * 0.66, 0, 12.55, 0, roof);
  box(W * 0.50, 1.6, D * 0.46, 0, 14.75, 0, trim);

  // Curtain-wall glass fitness mezzanine
  box(W * 0.62, 8.2, D * 0.92, 0, 1.2, 0, glass);
  // Vertical piers
  for (let i = -3; i <= 3; i++) {
    box(1.2, 10.6, D * 0.94, i * (W * 0.095), 0.6, 0, brick);
  }
  // Teal & white entry canopy
  box(W * 0.28, 0.45, 5.4, 0, 4.6, D * 0.48, teal);
  box(W * 0.28 + 0.2, 0.2, 5.6, 0, 5.05, D * 0.48, trim);

  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  mesh.rotation.y = Math.atan2(-uz, ux);
  return mesh;
}

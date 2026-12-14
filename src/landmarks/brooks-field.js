// landmarks/brooks-field.js: Brooks Field Baseball Stadium (standalone around pitch area (-120.8, 535.1)).
export default function buildBrooksField({ THREE, heightAt, palette, paint, mergeGeometries, material }) {
  const cx = -120.8, cz = 535.1;
  const y0 = heightAt(cx, cz);
  const parts = [];
  const prep = (g, hex) => { const k = g.index ? g.toNonIndexed() : g; k.deleteAttribute('uv'); return paint(k, hex); };
  const box = (w, h, d, x, y, z, hex) => parts.push(prep(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex));

  const brick = palette.wall, trim = palette.trim, teal = '#006666', roof = palette.roof, seat = '#31444e';

  // Home plate grandstand behind south/southwest corner
  const hx = -36, hz = 42;
  // Brick stadium concourse wall
  box(44, 5.2, 14, hx, -0.5, hz, brick);
  box(44.4, 0.45, 14.4, hx, 4.7, hz, trim);
  // Tiered grandstand seating
  for (let t = 0; t < 6; t++) {
    box(40, 0.65, 1.8, hx, 0.8 + t * 0.65, hz - 4.5 + t * 1.7, seat);
  }
  // Press box + roof canopy
  box(20, 3.4, 4.6, hx, 5.1, hz + 3.2, brick);
  box(21, 0.4, 5.2, hx, 8.5, hz + 3.2, trim);
  box(28, 0.45, 9.5, hx, 9.4, hz + 1.0, teal);
  box(28.4, 0.25, 9.8, hx, 9.85, hz + 1.0, roof);

  // Dugouts (first & third base lines)
  box(16, 2.4, 3.6, hx - 28, -0.3, hz - 22, brick);
  box(16.4, 0.3, 4.0, hx - 28, 2.1, hz - 22, teal);
  box(3.6, 2.4, 16, hx + 26, -0.3, hz - 12, brick);
  box(4.0, 0.3, 16.4, hx + 26, 2.1, hz - 12, teal);

  // Outfield wall arc + foul poles
  const segs = 14;
  for (let i = 0; i < segs; i++) {
    const a = -0.35 + (i / (segs - 1)) * 1.65;
    const rx = hx + Math.cos(a) * 92;
    const rz = hz - Math.sin(a) * 92;
    const wall = new THREE.BoxGeometry(10.5, 2.8, 0.6).rotateY(a + Math.PI / 2).translate(rx, 1.1, rz);
    parts.push(prep(wall, teal));
  }
  // Two gold foul poles
  parts.push(prep(new THREE.CylinderGeometry(0.18, 0.22, 12.0, 6).translate(hx + 86, 5.8, hz - 10), palette.accent));
  parts.push(prep(new THREE.CylinderGeometry(0.18, 0.22, 12.0, 6).translate(hx - 14, 5.8, hz - 90), palette.accent));

  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  return mesh;
}

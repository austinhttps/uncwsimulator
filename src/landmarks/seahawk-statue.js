// landmarks/seahawk-statue.js: The iconic soaring Seahawk Statue on the Fisher plaza.
export default function buildSeahawkStatue({ THREE, heightAt, palette, paint, mergeGeometries, material }) {
  const cx = -158.0, cz = 54.0;
  const y0 = heightAt(cx, cz);
  const parts = [];
  const prep = (g, hex) => {
    const k = g.index ? g.toNonIndexed() : g;
    k.deleteAttribute('uv');
    return paint(k, hex);
  };
  const box = (w, h, d, x, y, z, hex) =>
    parts.push(prep(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex));

  const brick = palette.wall;
  const stone = palette.trim;
  const bronze = '#3d6360';
  const beak = palette.accent;

  // Octagonal plaza plinth + brick pedestal
  parts.push(prep(new THREE.CylinderGeometry(4.2, 4.5, 0.9, 8).translate(0, -0.35, 0), palette.paving));
  parts.push(prep(new THREE.CylinderGeometry(2.3, 2.5, 0.45, 8).translate(0, 0.32, 0), stone));
  box(1.9, 1.85, 1.9, 0, 0.55, 0, brick);
  box(2.15, 0.24, 2.15, 0, 2.40, 0, stone);
  box(1.5, 0.14, 0.08, 0, 1.45, 0.96, beak); // plaque

  // Soaring Seahawk sculpture
  const sy = 2.75;
  // Body & chest
  parts.push(prep(new THREE.ConeGeometry(0.45, 1.55, 8).rotateX(0.42).translate(0, sy + 0.75, 0.15), bronze));
  // Head & crest
  parts.push(prep(new THREE.IcosahedronGeometry(0.32, 1).translate(0, sy + 1.55, 0.48), bronze));
  parts.push(prep(new THREE.ConeGeometry(0.12, 0.38, 6).rotateX(1.35).translate(0, sy + 1.50, 0.85), beak));
  // Tail feathers
  parts.push(prep(new THREE.BoxGeometry(0.55, 0.08, 0.95).rotateX(-0.55).translate(0, sy + 0.35, -0.58), bronze));
  // Outstretched wings
  for (const sgn of [-1, 1]) {
    parts.push(prep(
      new THREE.BoxGeometry(1.55, 0.10, 0.65).rotateZ(sgn * 0.42).rotateY(sgn * -0.18).translate(sgn * 0.95, sy + 1.25, 0.05),
      bronze,
    ));
    parts.push(prep(
      new THREE.BoxGeometry(1.10, 0.08, 0.45).rotateZ(sgn * 0.62).rotateY(sgn * -0.25).translate(sgn * 1.95, sy + 1.72, -0.12),
      bronze,
    ));
  }

  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, y0, cz);
  return mesh;
}

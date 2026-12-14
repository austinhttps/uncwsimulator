// trees.js: instanced trees.
//
// Two low-poly coastal Carolina prototypes (Live Oak and Longleaf Pine), each one merged geometry. Trees are grouped
// into 250 m cells with one InstancedMesh per prototype per cell, so whole cells frustum-cull and far cells switch off.
// Each tree gets its own scale, rotation, hue and value (instanceColor), so a grove never looks stamped.
//
// Where they come from: OSM natural=tree points first. Woods are filled with clustered scatter (a jittered grid
// thinned by low-frequency noise, so you get groves and clearings, never an even grid); parks and lawns get a sparser
// scatter. Nothing lands on paths, roads, water, pitches, paving or inside buildings.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, solidMaterial } from './look.js';
import { toPts, inside, rng } from './geom.js';

const CELL = 250, FAR = 1600;

// color = per-vertex shade; aTint = how much the per-tree colour applies (crown 1, trunk 0)
function part(geo, color, tint, smoothFrom = null) {
  if (geo.index) geo = geo.toNonIndexed();
  const n = geo.attributes.position.count, c = new Float32Array(n * 3), t = new Float32Array(n).fill(tint), p = geo.attributes.position;
  const lo = new THREE.Box3().setFromBufferAttribute(p);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const yFrac = (p.getY(i) - lo.min.y) / (lo.max.y - lo.min.y || 1);
    let k = tint ? 0.72 + 0.28 * yFrac : 1; // crowns darken toward the bottom
    if (tint && smoothFrom) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)).sub(smoothFrom);
      k *= 0.84 + 0.20 * Math.min(1, v.length() / 3.8); // darker interior, brighter outer crown
    }
    c.set([color.r * k, color.g * k, color.b * k], i * 3);
  }
  if (smoothFrom) { // soft round shading: normals point out from the crown centre
    const nrm = geo.attributes.normal;
    for (let i = 0; i < n; i++) {
      v.set(p.getX(i), p.getY(i), p.getZ(i)).sub(smoothFrom).normalize();
      nrm.setXYZ(i, v.x, v.y, v.z);
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.setAttribute('aTint', new THREE.BufferAttribute(t, 1));
  geo.deleteAttribute('uv');
  return geo;
}

function prototypes() {
  const trunk = new THREE.Color(palette.trunk), white = new THREE.Color(1, 1, 1);

  // 1. Live Oak: sturdy flared trunk + 3 angled lower-branching limbs + wide spreading multi-cluster canopy
  const oakTrunk = part(new THREE.CylinderGeometry(0.24, 0.44, 2.3, 7).translate(0, 1.15, 0), trunk, 0);
  const limb = (len, tilt, yaw, y) => {
    const g = new THREE.CylinderGeometry(0.10, 0.18, len, 5).translate(0, len / 2, 0);
    g.rotateZ(tilt);
    g.rotateY(yaw);
    g.translate(0, y, 0);
    return part(g, trunk, 0);
  };
  const oakCenter = new THREE.Vector3(0, 3.5, 0);
  const oakBlob = (r, sx, sy, sz, x, y, z) => part(
    new THREE.IcosahedronGeometry(r, 1).scale(sx, sy, sz).translate(x, y, z),
    white, 1, oakCenter,
  );
  const liveOak = mergeGeometries([
    oakTrunk,
    limb(2.4, -1.0, 0.3, 1.85),
    limb(2.2, -1.05, 2.4, 1.9),
    limb(2.1, -0.95, 4.4, 1.8),
    oakBlob(2.55, 1.15, 0.68, 1.15, 0, 4.15, 0),
    oakBlob(1.95, 1.10, 0.65, 1.05, 2.1, 3.4, 0.7),
    oakBlob(1.85, 1.10, 0.65, 1.05, -1.8, 3.5, 1.3),
    oakBlob(1.90, 1.10, 0.65, 1.05, -0.8, 3.3, -2.0),
    oakBlob(1.65, 1.05, 0.68, 1.05, 1.4, 3.7, -1.6),
  ]);

  // 2. Longleaf Pine: tall bare slender trunk (~5.5 m) + high layered flat-ish tufted tiers near the top
  const pineTrunk = part(new THREE.CylinderGeometry(0.10, 0.21, 7.2, 6).translate(0, 3.6, 0), trunk, 0);
  const tuft = (r, h, x, y, z, segs = 7) => part(new THREE.ConeGeometry(r, h, segs).translate(x, y, z), white, 1);
  const longleafPine = mergeGeometries([
    pineTrunk,
    tuft(2.35, 1.45, 0, 5.85, 0),
    tuft(1.95, 1.35, 0.25, 6.80, -0.15),
    tuft(1.40, 1.25, -0.15, 7.65, 0.20),
    tuft(1.05, 0.95, 1.25, 5.95, 0.70, 6),
    tuft(1.00, 0.95, -1.15, 5.90, -0.80, 6),
  ]);

  return [liveOak, longleafPine];
}

export function buildTrees(data, heightAt, buildings, ground) {
  const r = rng(42), pts = [];
  const inBuilding = (x, z) => buildings.grid.at(x, z).some(b => inside(b.rings, x, z));
  const clearZones = [[-122.6, -62.9, 16], [-148.5, -34.0, 8], [-158.0, 54.0, 10]];
  const inClear = (x, z) => clearZones.some(([cx, cz, rad]) => (x - cx) ** 2 + (z - cz) ** 2 < rad * rad);
  const free = (x, z) => !ground.blocked(x, z) && !inClear(x, z) && ![[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => inBuilding(x + a, z + b));
  for (let i = 0; i < data.trees.length; i += 2) if (!inBuilding(data.trees[i], data.trees[i + 1])) pts.push([data.trees[i], data.trees[i + 1], r() < 0.15 ? 1 : 0]);

  // clustered scatter: jittered grid, kept where a low-frequency noise field is high (groves) and the ground is free
  const ph = [r() * 6.3, r() * 6.3, r() * 6.3];
  const grove = (x, z) => (Math.sin(x / 37 + ph[0]) + Math.sin(z / 29 + ph[1]) + Math.sin((x + z) / 53 + ph[2])) / 3;
  const scatter = (ring, step, keep, conifers) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of ring[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
      const px = x + r() * step, pz = z + r() * step;
      if (grove(px, pz) + r() * 0.5 < keep || !inside(ring, px, pz) || !free(px, pz)) continue;
      pts.push([px, pz, r() < conifers ? 1 : 0]);
    }
  };
  for (const a of data.areas) {
    if (a.k === 'wood') scatter(a.rings.map(toPts), 5, -0.5, 0.40);
    else if (a.k === 'park' || (a.k === 'grass' && data.trees.length === 0)) scatter(a.rings.map(toPts), 11, 0.15, 0.18);
  }

  // one InstancedMesh per prototype per cell
  const protos = prototypes(), material = solidMaterial(), cells = new Map();
  for (const p of pts) {
    const k = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`;
    if (!cells.has(k)) cells.set(k, [[], []]);
    cells.get(k)[p[2]].push(p);
  }
  const group = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const crowns = palette.crowns.map(c => new THREE.Color(c)), conifer = new THREE.Color(palette.conifer);
  let triangles = 0;
  for (const lists of cells.values()) lists.forEach((list, kind) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(protos[kind], material, list.length);
    list.forEach(([x, z], i) => {
      const s = 0.75 + r() * 0.55;
      q.setFromAxisAngle(up, r() * Math.PI * 2);
      m4.compose(new THREE.Vector3(x, heightAt(x, z) - 0.15, z), q, new THREE.Vector3(s, s * (0.9 + r() * 0.25), s));
      mesh.setMatrixAt(i, m4);
      col.copy(kind ? conifer : crowns[Math.floor(r() * crowns.length)]).offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.08, (r() - 0.5) * 0.06);
      mesh.setColorAt(i, col);
    });
    mesh.computeBoundingSphere();
    triangles += list.length * protos[kind].attributes.position.count / 3;
    group.add(mesh);
  });
  const update = cam => { for (const m of group.children) m.visible = m.boundingSphere.center.distanceTo(cam) - m.boundingSphere.radius < FAR; };
  return { group, update, stats: { trees: pts.length, drawCalls: group.children.length, triangles } };
}

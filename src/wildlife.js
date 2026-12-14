// wildlife.js: coastal seagulls soaring overhead + ducks paddling on Leutze Lake.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint } from './look.js';

function prep(g, hex) {
  const k = g.index ? g.toNonIndexed() : g;
  k.deleteAttribute('uv');
  return paint(k, hex);
}

export function buildWildlife(heightAt) {
  const mat = solidMaterial();
  const group = new THREE.Group();
  group.name = 'wildlife';

  // ---- Seagull prototype (body + left/right animated wings)
  const gullBodyGeo = mergeGeometries([
    prep(new THREE.ConeGeometry(0.11, 0.55, 6).rotateX(Math.PI / 2), '#f4f2ec'),
    prep(new THREE.ConeGeometry(0.05, 0.16, 5).rotateX(Math.PI / 2).translate(0, 0.01, 0.34), '#d4a22a'),
  ]);
  gullBodyGeo.computeVertexNormals();
  const wingGeo = prep(new THREE.BoxGeometry(0.55, 0.03, 0.22).translate(0.275, 0, 0), '#e8e6e0');
  wingGeo.computeVertexNormals();

  const gulls = [];
  for (let i = 0; i < 8; i++) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(gullBodyGeo, mat);
    const lw = new THREE.Mesh(wingGeo, mat);
    const rw = new THREE.Mesh(wingGeo, mat);
    rw.scale.x = -1;
    root.add(body, lw, rw);
    group.add(root);
    gulls.push({
      root, lw, rw,
      cx: -135 + (i % 3) * 45,
      cz: -25 + Math.floor(i / 3) * 35,
      rx: 28 + (i % 4) * 14,
      rz: 22 + (i % 3) * 16,
      alt: 24 + (i % 4) * 5,
      speed: 0.22 + (i % 3) * 0.05,
      phase: i * 1.1,
    });
  }

  // ---- Ducks on Leutze Lake (-78.8, -2.3)
  const duckGeo = mergeGeometries([
    prep(new THREE.SphereGeometry(0.18, 8, 6).scale(0.85, 0.65, 1.35), '#6e503b'),
    prep(new THREE.SphereGeometry(0.11, 7, 5).translate(0, 0.16, 0.18), '#235943'),
    prep(new THREE.ConeGeometry(0.04, 0.11, 5).rotateX(Math.PI / 2).translate(0, 0.15, 0.30), '#d4a22a'),
  ]);
  duckGeo.computeVertexNormals();
  const lakeY = heightAt(-78.8, -2.3) + 0.10;
  const ducks = [];
  for (let i = 0; i < 5; i++) {
    const mesh = new THREE.Mesh(duckGeo, mat);
    group.add(mesh);
    ducks.push({
      mesh,
      cx: -82 + (i - 2) * 11,
      cz: -4 + (i % 2) * 10,
      r: 5 + (i % 3) * 3,
      speed: 0.16 + i * 0.03,
      phase: i * 1.4,
    });
  }

  let t = 0;
  function update(dt) {
    t += dt;
    for (const g of gulls) {
      const a = t * g.speed + g.phase;
      const x = g.cx + Math.cos(a) * g.rx;
      const z = g.cz + Math.sin(a) * g.rz;
      const dx = -Math.sin(a) * g.rx * g.speed;
      const dz = Math.cos(a) * g.rz * g.speed;
      g.root.position.set(x, g.alt + Math.sin(a * 2) * 1.4, z);
      g.root.rotation.y = Math.atan2(dx, dz);
      const flap = Math.sin(t * 5.2 + g.phase * 3) * 0.42 * (Math.sin(t * 0.7 + g.phase) > -0.2 ? 1 : 0.12);
      g.lw.rotation.z = flap;
      g.rw.rotation.z = -flap;
    }
    for (const d of ducks) {
      const a = t * d.speed + d.phase;
      const x = d.cx + Math.cos(a) * d.r;
      const z = d.cz + Math.sin(a) * d.r;
      d.mesh.position.set(x, lakeY + Math.sin(t * 2.5 + d.phase) * 0.015, z);
      d.mesh.rotation.y = Math.atan2(-Math.sin(a), Math.cos(a));
    }
  }

  return { group, update, stats: { gulls: gulls.length, ducks: ducks.length } };
}

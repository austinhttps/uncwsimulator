// props.js: instanced UNCW street furniture (lamp posts with warm evening glow, benches, bike racks)
// and wind-swayed coastal grass tufts near the academic core.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, LIGHT, FOG, palette, paint, solidMaterial } from './look.js';
import { toPts, inside, rng } from './geom.js';

function prep(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  return paint(g, hex);
}

function makeLampProto() {
  const iron = '#222b30';
  const brass = '#594b36';
  const glass = '#fff3d6';
  const parts = [
    prep(new THREE.CylinderGeometry(0.14, 0.20, 0.55, 7).translate(0, 0.275, 0), iron),
    prep(new THREE.CylinderGeometry(0.055, 0.08, 3.05, 7).translate(0, 2.05, 0), iron),
    prep(new THREE.CylinderGeometry(0.18, 0.08, 0.14, 6).translate(0, 3.60, 0), brass),
    prep(new THREE.CylinderGeometry(0.16, 0.13, 0.34, 6).translate(0, 3.84, 0), glass),
    prep(new THREE.ConeGeometry(0.22, 0.22, 6).translate(0, 4.10, 0), iron),
  ];
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  return geo;
}

function makeBenchProto() {
  const iron = '#262f34';
  const wood = '#7c5338';
  const parts = [
    prep(new THREE.BoxGeometry(1.70, 0.08, 0.48).translate(0, 0.45, 0), wood),
    prep(new THREE.BoxGeometry(1.70, 0.36, 0.07).rotateX(-0.18).translate(0, 0.72, -0.22), wood),
    prep(new THREE.BoxGeometry(0.08, 0.44, 0.46).translate(-0.70, 0.22, 0), iron),
    prep(new THREE.BoxGeometry(0.08, 0.44, 0.46).translate(0.70, 0.22, 0), iron),
  ];
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  return geo;
}

function makeBikeRackProto() {
  const steel = '#3f4b52';
  const parts = [
    prep(new THREE.BoxGeometry(2.20, 0.05, 0.55).translate(0, 0.025, 0), steel),
  ];
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.46;
    parts.push(prep(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 6).translate(x, 0.36, -0.18), steel));
    parts.push(prep(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 6).translate(x, 0.36, 0.18), steel));
    parts.push(prep(new THREE.BoxGeometry(0.055, 0.055, 0.40).translate(x, 0.70, 0), steel));
  }
  const geo = mergeGeometries(parts);
  geo.computeVertexNormals();
  return geo;
}

function makeGrassProto() {
  // 3 crossed tapered blades per tuft cluster
  const baseCol = new THREE.Color('#5c8240');
  const tipCol = new THREE.Color('#88b35e');
  const blades = [
    [0, 0, 0, 0.14, 0.36],
    [-0.10, 0.06, 1.05, 0.12, 0.30],
    [0.09, -0.07, 2.20, 0.13, 0.33],
  ];
  const pos = [], nrm = [], col = [];
  for (const [ox, oz, rot, w, h] of blades) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const hw = w * 0.5;
    const p0 = [ox - hw * c, 0, oz - hw * s];
    const p1 = [ox + hw * c, 0, oz + hw * s];
    const p2 = [ox + 0.03 * s, h, oz - 0.03 * c];
    pos.push(...p0, ...p1, ...p2);
    nrm.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    col.push(baseCol.r, baseCol.g, baseCol.b, baseCol.r, baseCol.g, baseCol.b, tipCol.r, tipCol.g, tipCol.b);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

function lampMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { ...U },
    vertexColors: true,
    vertexShader: /* glsl */`
      varying vec3 vCol, vN, vWorld;
      varying float vIsGlass;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vCol = color;
        vIsGlass = step(0.85, color.r) * step(0.80, color.g);
        vec4 wp = m * vec4(position, 1.0);
        vWorld = wp.xyz;
        vN = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform float uNight;
      varying vec3 vCol, vN, vWorld;
      varying float vIsGlass;
      void main() {
        vec3 n = normalize(vN);
        vec3 lit = fog(twoTone(vCol, n, sampleShadow(vWorld, n)), vWorld);
        vec3 glow = vec3(1.0, 0.80, 0.45) * vIsGlass * uNight * 1.45;
        gl_FragColor = vec4(lit + glow, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

function grassMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U },
    vertexColors: true,
    vertexShader: /* glsl */`
      uniform float uTime;
      varying vec3 vCol, vWorld;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vec3 p = position;
        vec4 baseWp = m * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 1.9 + baseWp.x * 0.21 + baseWp.z * 0.17) * 0.08 * step(0.1, p.y);
        p.x += sway;
        p.z += sway * 0.6;
        vec4 wp = m * vec4(p, 1.0);
        vCol = color;
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      varying vec3 vCol, vWorld;
      void main() {
        vec3 n = vec3(0.0, 1.0, 0.0);
        gl_FragColor = vec4(fog(twoTone(vCol, n, sampleShadow(vWorld, n)), vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function buildProps(data, heightAt, buildings, ground) {
  const rand = rng(901);
  const group = new THREE.Group();
  group.name = 'props';

  const inBuilding = (x, z) => buildings.grid.at(x, z).some(b => inside(b.rings, x, z));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);

  // 1. Place lamp posts & benches along core pedestrian paths
  const lampPts = [], benchPts = [];
  const tooClose = (list, x, z, minD) => list.some(([lx, lz]) => (lx - x) ** 2 + (lz - z) ** 2 < minD * minD);

  for (const p of data.paths) {
    if (p.k !== 'path') continue;
    const pts = toPts(p.p);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const dx = bx - ax, dz = bz - az, segLen = Math.hypot(dx, dz);
      if (segLen < 6) continue;
      // Focus street furniture in the walkable core (~520 m around Commons)
      if (Math.hypot((ax + bx) * 0.5 + 180, (az + bz) * 0.5) > 540) continue;
      const nx = -dz / segLen, nz = dx / segLen;
      const yaw = Math.atan2(dx, dz);
      const steps = Math.floor(segLen / 22);
      for (let s = 1; s <= steps; s++) {
        const t = s / (steps + 1);
        const side = (s + i) % 2 ? 1 : -1;
        const off = (p.w || 2.5) * 0.5 + 0.9;
        const px = ax + dx * t + nx * side * off;
        const pz = az + dz * t + nz * side * off;
        if (inBuilding(px, pz)) continue;
        if (lampPts.length < 85 && !tooClose(lampPts, px, pz, 18)) {
          lampPts.push([px, pz, yaw]);
        } else if (benchPts.length < 38 && !tooClose(benchPts, px, pz, 16) && !tooClose(lampPts, px, pz, 4)) {
          benchPts.push([px, pz, Math.atan2(-nx * side, -nz * side)]);
        }
      }
    }
  }

  // 2. Bike racks near major UNCW plazas & halls
  const rackCandidates = [
    [-142, -52, 0.4], [-172, -62, -0.5], [-168, 52, 0.2], [-132, 82, 1.1],
    [-212, -46, 0.5], [-382, 42, -0.4], [-438, 12, 0.3], [-525, 148, 0.8],
    [-198, -22, 0.0], [-115, -36, -0.6],
  ];
  const rackPts = rackCandidates.filter(([x, z]) => !inBuilding(x, z));

  const sharedMat = solidMaterial();
  const lampGeo = makeLampProto(), benchGeo = makeBenchProto(), rackGeo = makeBikeRackProto();

  const makeInstanced = (geo, mat, list, name) => {
    if (!list.length) return null;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.name = name;
    list.forEach(([x, z, yaw], i) => {
      q.setFromAxisAngle(up, yaw);
      m4.compose(new THREE.Vector3(x, heightAt(x, z) - 0.04, z), q, new THREE.Vector3(1, 1, 1));
      mesh.setMatrixAt(i, m4);
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
    return mesh;
  };

  makeInstanced(lampGeo, lampMaterial(), lampPts, 'lamps');
  makeInstanced(benchGeo, sharedMat, benchPts, 'benches');
  makeInstanced(rackGeo, sharedMat, rackPts, 'bike-racks');

  // 3. Coastal grass tufts in core lawns
  const grassPts = [];
  for (const a of data.areas) {
    if (a.k !== 'grass' && a.k !== 'park') continue;
    const rings = a.rings.map(toPts);
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of rings[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    if (Math.hypot((x0 + x1) * 0.5 + 180, (z0 + z1) * 0.5) > 360) continue;
    for (let x = x0; x < x1 && grassPts.length < 1800; x += 4.2) {
      for (let z = z0; z < z1 && grassPts.length < 1800; z += 4.2) {
        const px = x + rand() * 3.8, pz = z + rand() * 3.8;
        if (Math.hypot(px + 180, pz) > 320) continue;
        if (ground.blocked(px, pz) || inBuilding(px, pz) || !inside(rings, px, pz)) continue;
        grassPts.push([px, pz, rand() * Math.PI * 2, 0.8 + rand() * 0.5]);
      }
    }
  }

  let grassMesh = null;
  if (grassPts.length) {
    const grassGeo = makeGrassProto();
    grassMesh = new THREE.InstancedMesh(grassGeo, grassMaterial(), grassPts.length);
    grassMesh.name = 'grass-tufts';
    grassPts.forEach(([x, z, yaw, sc], i) => {
      q.setFromAxisAngle(up, yaw);
      m4.compose(new THREE.Vector3(x, heightAt(x, z) - 0.02, z), q, new THREE.Vector3(sc, sc * (0.85 + rand() * 0.35), sc));
      grassMesh.setMatrixAt(i, m4);
    });
    grassMesh.computeBoundingSphere();
    group.add(grassMesh);
  }

  return {
    group,
    grassMesh,
    stats: {
      lamps: lampPts.length,
      benches: benchPts.length,
      bikeRacks: rackPts.length,
      grassTufts: grassPts.length,
    },
  };
}

// landmarks/index.js: the registry of hand-built UNCW landmarks. One builder file per landmark, keyed by OSM id
// (or standalone id for non-OSM structures like the Clock Tower).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, paint, solidMaterial } from '../look.js';
import clockTower from './clock-tower.js';
import randallLibrary from './randall-library.js';
import fisherUnion from './fisher-union.js';
import hoggardHall from './hoggard-hall.js';
import aldermanHall from './alderman-hall.js';
import traskColiseum from './trask-coliseum.js';

export const LANDMARKS = {
  w309001930: randallLibrary,
  w309002872: fisherUnion,
  w309002601: hoggardHall,
  w309002322: aldermanHall,
  w965900458: traskColiseum,
};

export const STANDALONE_LANDMARKS = {
  'clock-tower': clockTower,
};

const faceYaw = (sx, sz, tx, tz) => +Math.atan2(-(tx - sx), -(tz - sz)).toFixed(3);

export const LANDMARK_PINS = [
  { id: 'clock-tower', name: 'Clock Tower & Campus Commons', x: -122.6, z: -62.9, spawnX: -146.0, spawnZ: -45.0, yaw: faceYaw(-146.0, -45.0, -122.6, -62.9) },
  { id: 'w309001930', name: 'Randall Library', x: -208.1, z: -115.1, spawnX: -195.0, spawnZ: -38.0, yaw: faceYaw(-195.0, -38.0, -208.1, -115.1) },
  { id: 'w309002872', name: 'Fisher University Union & Amphitheater', x: -149.5, z: 145.9, spawnX: -128.0, spawnZ: 10.0, yaw: faceYaw(-128.0, 10.0, -149.5, 145.9) },
  { id: 'w309002601', name: 'Hoggard Hall', x: -409.5, z: 84.6, spawnX: -395.0, spawnZ: 22.0, yaw: faceYaw(-395.0, 22.0, -409.5, 84.6) },
  { id: 'w309002322', name: 'Alderman Hall', x: -459.1, z: -23.2, spawnX: -442.0, spawnZ: 25.0, yaw: faceYaw(-442.0, 25.0, -459.1, -23.2) },
  { id: 'w965900458', name: 'Trask Coliseum', x: -591.6, z: 202.3, spawnX: -520.0, spawnZ: 145.0, yaw: faceYaw(-520.0, 145.0, -591.6, 202.3) },
  { id: 'spirit-rock', name: 'Spirit Rock', x: -148.5, z: -34.0, spawnX: -152.5, spawnZ: -37.5, yaw: faceYaw(-152.5, -37.5, -148.5, -34.0) },
];

export function buildLandmarks(records, heightAt) {
  const material = solidMaterial(), group = new THREE.Group(), built = [];
  for (const rec of records) {
    const build = LANDMARKS[rec.id];
    if (!build) continue;
    try {
      const obj = build({ THREE, building: rec, heightAt, palette, paint, mergeGeometries, material });
      obj.name = `landmark:${rec.id}`;
      group.add(obj);
      built.push(rec.id);
    } catch (e) { console.warn(`landmark ${rec.id} failed to build:`, e); }
  }
  for (const [id, build] of Object.entries(STANDALONE_LANDMARKS)) {
    try {
      const obj = build({ THREE, building: null, heightAt, palette, paint, mergeGeometries, material });
      obj.name = `landmark:${id}`;
      group.add(obj);
      built.push(id);
    } catch (e) { console.warn(`standalone landmark ${id} failed to build:`, e); }
  }
  let triangles = 0, drawCalls = 0;
  group.traverse(o => { if (o.isMesh) { drawCalls++; const g = o.geometry; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return { group, stats: { landmarks: built, drawCalls, triangles } };
}

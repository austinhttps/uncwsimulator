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
import seahawkStatue from './seahawk-statue.js';
import kenanAuditorium from './kenan-auditorium.js';
import wagonerHall from './wagoner-hall.js';
import recCenter from './rec-center.js';
import brooksField from './brooks-field.js';
import deloachBear from './deloach-bear.js';

export const LANDMARKS = {
  w309001930: randallLibrary,
  w309002872: fisherUnion,
  w309002601: hoggardHall,
  w309002322: aldermanHall,
  w965900458: traskColiseum,
  w309003590: kenanAuditorium,
  w309003983: wagonerHall,
  r4127093: recCenter,
  w309001931: deloachBear,
  w309001932: deloachBear,
};

export const STANDALONE_LANDMARKS = {
  'clock-tower': clockTower,
  'seahawk-statue': seahawkStatue,
  'brooks-field': brooksField,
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
  { id: 'seahawk-statue', name: 'Seahawk Statue', x: -158.0, z: 54.0, spawnX: -158.0, spawnZ: 43.0, yaw: faceYaw(-158.0, 43.0, -158.0, 54.0) },
  { id: 'w309003590', name: 'Kenan Auditorium', x: -330.5, z: -289.4, spawnX: -322.0, spawnZ: -252.0, yaw: faceYaw(-322.0, -252.0, -330.5, -289.4) },
  { id: 'w309001931', name: 'DeLoach Hall', x: -229.4, z: -233.3, spawnX: -228.0, spawnZ: -190.0, yaw: faceYaw(-228.0, -190.0, -229.4, -233.3) },
  { id: 'w309001932', name: 'Bear Hall', x: -74.6, z: -202.6, spawnX: -75.0, spawnZ: -165.0, yaw: faceYaw(-75.0, -165.0, -74.6, -202.6) },
  { id: 'w309003983', name: 'Wagoner Hall', x: 664.0, z: 392.1, spawnX: 605.0, spawnZ: 385.0, yaw: faceYaw(605.0, 385.0, 664.0, 392.1) },
  { id: 'r4127093', name: 'Student Recreation Center', x: 433.4, z: 440.5, spawnX: 365.0, spawnZ: 410.0, yaw: faceYaw(365.0, 410.0, 433.4, 440.5) },
  { id: 'brooks-field', name: 'Brooks Field', x: -120.8, z: 535.1, spawnX: -135.0, spawnZ: 455.0, yaw: faceYaw(-135.0, 455.0, -120.8, 535.1) },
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

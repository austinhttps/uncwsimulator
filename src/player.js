// player.js: articulated student character, longboarding physics, touch support, and third-person camera.
//
// - WASD / arrows to walk (relative to where the camera looks), Shift to sprint (or kick-push on board), Space to
//   jump/ollie, B to toggle longboard. Click the canvas for pointer lock, then the mouse turns the camera.
// - Collision is 2D against building footprints (cheap, exact enough), plus terrain height from heightAt(), so the
//   player walks/rides on the same surface the GPU draws.
// - The step phase advances by distance walked, not by time, so the feet never slide whatever the speed.
// - The camera sits over the shoulder at ~4.5 m (pulling back on the longboard) and pulls in when a building or the
//   ground is in the way, snapping in fast and easing back out.
import * as THREE from 'three';
import { inside, closest } from './geom.js';
import { createCharacter } from './character.js';

const R = 0.35;
const WALK = 4.4;
const SPRINT = 8.8;
const BOARD_CRUISE = 12.0;
const BOARD_BOOST = 15.5;
const BOARD_DRAG = 2.2;
const BOARD_BRAKE = 7.5;
const MAX_LEAN = 0.28;
const STRIDE = 1.5;
const DIST = 4.5;
const EYE = 1.55;

export function createPlayer({ camera, dom, heightAt, buildings, touch = null, onBoardChange = null }) {
  const pos = new THREE.Vector3(0, heightAt(0, 0), 0);
  const st = {
    yaw: 0,
    camYaw: 0,
    camPitch: -0.18,
    vy: 0,
    vx: 0,
    vz: 0,
    ground: true,
    phase: 0,
    camDist: DIST,
    sprint: false,
    riding: false,
    lean: 0,
    pushPulse: 0,
  };
  const keys = new Set();
  let inputEnabled = true;

  const character = createCharacter();
  const rig = character.root;

  function jump() {
    if (!st.ground) return false;
    st.vy = st.riding ? 5.4 : 5.0;
    st.ground = false;
    return true;
  }

  function toggleBoard() {
    st.riding = !st.riding;
    if (!st.riding) {
      st.vx = 0;
      st.vz = 0;
      st.lean = 0;
      st.pushPulse = 0;
    }
    onBoardChange?.(st.riding);
    return st.riding;
  }

  function setInputEnabled(enabled) {
    inputEnabled = !!enabled;
    if (!inputEnabled) {
      keys.clear();
      if (document.pointerLockElement === dom) document.exitPointerLock?.();
    }
  }

  // ---- input
  addEventListener('keydown', e => {
    if (!inputEnabled) return;
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) jump();
    if (e.code === 'KeyB' && !e.repeat) toggleBoard();
    if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat && st.riding && st.ground) {
      st.pushPulse = 1;
    }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  dom.addEventListener('click', () => {
    if (inputEnabled) dom.requestPointerLock?.();
  });
  addEventListener('mousemove', e => {
    if (!inputEnabled || document.pointerLockElement !== dom) return;
    st.camYaw -= e.movementX * 0.0025;
    st.camPitch = Math.min(0.9, Math.max(-1.2, st.camPitch - e.movementY * 0.0025));
  });

  // ---- collision: push the circle out of nearby footprint edges (only below the roof)
  const near = (x, z) => {
    const s = new Set();
    for (const [a, b] of [[R, R], [-R, R], [R, -R], [-R, -R]]) {
      for (const r of buildings.grid.at(x + a, z + b)) s.add(r);
    }
    return s;
  };

  function collide() {
    for (const b of near(pos.x, pos.z)) {
      if (pos.y > b.top - 0.2 || pos.y + 1.8 < b.base - 2) continue;
      let best = null;
      for (const r of b.rings) {
        for (let i = 0; i < r.length; i++) {
          const c = closest(pos.x, pos.z, ...r[i], ...r[(i + 1) % r.length]);
          if (!best || c[2] < best[2]) best = c;
        }
      }
      if (!best) continue;
      const d = Math.sqrt(best[2]);
      const into = inside(b.rings, pos.x, pos.z);
      if (!into && d >= R) continue;
      const nx = (pos.x - best[0]) / (d || 1);
      const nz = (pos.z - best[1]) / (d || 1);
      const s = into ? -1 : 1; // inside: out past the nearest edge
      const wnx = nx * s;
      const wnz = nz * s;
      pos.x = best[0] + wnx * R;
      pos.z = best[1] + wnz * R;

      if (st.riding) {
        const vn = st.vx * wnx + st.vz * wnz;
        if (vn < 0) {
          st.vx -= vn * wnx;
          st.vz -= vn * wnz;
          st.vx *= 0.85;
          st.vz *= 0.85;
        }
      }
    }
  }

  const solid = (x, y, z) =>
    y < heightAt(x, z) + 0.25 ||
    [...buildings.grid.at(x, z)].some(b => y < b.top + 0.7 && y > b.base - 3 && inside(b.rings, x, z));

  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const move = new THREE.Vector3();
  const pivot = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const rayPos = new THREE.Vector3();

  function update(dt) {
    dt = Math.min(dt, 0.05);

    if (inputEnabled && touch) {
      const lk = touch.consumeLook?.();
      if (lk) {
        const lx = lk.lookX ?? lk.x ?? 0;
        const ly = lk.lookY ?? lk.y ?? 0;
        if (lx || ly) {
          st.camYaw -= lx * 0.004;
          st.camPitch = Math.min(0.9, Math.max(-1.2, st.camPitch - ly * 0.004));
        }
      }
    }

    fwd.set(-Math.sin(st.camYaw), 0, -Math.cos(st.camYaw));
    right.set(-fwd.z, 0, fwd.x);
    move.set(0, 0, 0);

    if (inputEnabled) {
      if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(fwd);
      if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(fwd);
      if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
      if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);

      if (touch?.isTouch && touch.state) {
        move.addScaledVector(right, touch.state.moveX || 0);
        move.addScaledVector(fwd, touch.state.moveZ || 0);
      }

      st.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || Boolean(touch?.isTouch && touch.state?.sprint);
    } else {
      st.sprint = false;
    }

    const x0 = pos.x;
    const z0 = pos.z;

    if (st.riding) {
      st.pushPulse = Math.max(0, st.pushPulse - dt * 2.4);
      const moveLen = move.length();
      const spd = Math.hypot(st.vx, st.vz);
      const bfx = -Math.sin(st.yaw);
      const bfz = -Math.cos(st.yaw);

      if (moveLen > 0.05) {
        move.multiplyScalar(1 / moveLen);
        const dot = move.x * bfx + move.z * bfz;

        if (spd < 0.8 && dot < -0.35) {
          // Starting from nearly stationary in a new direction: turn toward input
          const wantYaw = Math.atan2(-move.x, -move.z);
          st.yaw += Math.atan2(Math.sin(wantYaw - st.yaw), Math.cos(wantYaw - st.yaw)) * Math.min(1, dt * 8);
          const accel = (st.sprint ? BOARD_BOOST : BOARD_CRUISE) * 1.4;
          st.vx += move.x * accel * dt;
          st.vz += move.z * accel * dt;
          st.lean += (0 - st.lean) * Math.min(1, dt * 8);
        } else if (dot < -0.35) {
          // Braking on reverse input
          const brake = Math.exp(-BOARD_BRAKE * dt);
          st.vx *= brake;
          st.vz *= brake;
          st.lean += (0 - st.lean) * Math.min(1, dt * 8);
        } else {
          // Carving & accelerating forward
          const wantYaw = Math.atan2(-move.x, -move.z);
          const diff = Math.atan2(Math.sin(wantYaw - st.yaw), Math.cos(wantYaw - st.yaw));
          const maxTurn = 2.8 * dt;
          const stepYaw = Math.abs(diff) <= maxTurn ? diff : Math.sign(diff) * maxTurn;
          st.yaw += stepYaw;

          const targetLean = THREE.MathUtils.clamp(diff * 0.65, -MAX_LEAN, MAX_LEAN);
          st.lean += (targetLean - st.lean) * Math.min(1, dt * 9);

          if (st.sprint && st.ground && st.pushPulse <= 0.02) {
            st.pushPulse = 1;
          }

          const targetSpd = st.sprint ? BOARD_BOOST : BOARD_CRUISE;
          const newBfx = -Math.sin(st.yaw);
          const newBfz = -Math.cos(st.yaw);
          const accel = st.sprint ? 16 : 11;
          const nextSpd = Math.min(targetSpd, Math.max(spd, 0) + accel * dt);
          st.vx = newBfx * nextSpd;
          st.vz = newBfz * nextSpd;
        }
      } else {
        // Coasting with rolling drag
        const drag = Math.exp(-BOARD_DRAG * dt);
        st.vx *= drag;
        st.vz *= drag;
        if (Math.hypot(st.vx, st.vz) < 0.05) {
          st.vx = 0;
          st.vz = 0;
        }
        st.lean += (0 - st.lean) * Math.min(1, dt * 8);
      }

      pos.x += st.vx * dt;
      pos.z += st.vz * dt;
    } else {
      st.lean += (0 - st.lean) * Math.min(1, dt * 10);
      st.pushPulse = 0;
      if (move.lengthSq() > 0) {
        move.normalize().multiplyScalar((st.sprint ? SPRINT : WALK) * dt);
        pos.add(move);
        const want = Math.atan2(-move.x, -move.z); // turn toward where it walks
        st.yaw += Math.atan2(Math.sin(want - st.yaw), Math.cos(want - st.yaw)) * Math.min(1, dt * 12);
      }
    }

    collide();

    const g = heightAt(pos.x, pos.z);
    st.vy -= 14 * dt;
    pos.y += st.vy * dt;
    if (pos.y <= g) {
      pos.y = g;
      st.vy = 0;
      st.ground = true;
    } else if (st.ground && pos.y - g < 0.4 && st.vy <= 0) {
      pos.y = g; // stick to downhill slopes
    }

    // step phase by distance: one full cycle per two strides
    const moved = Math.hypot(pos.x - x0, pos.z - z0);
    st.phase = (st.phase + moved / (STRIDE * (st.sprint ? 1.6 : 1) * 2)) % 1;
    const speedRatio = st.riding
      ? Math.min(1, Math.hypot(st.vx, st.vz) / BOARD_BOOST)
      : Math.min(1, moved / dt / WALK);

    rig.position.copy(pos);
    rig.rotation.y = st.yaw;
    character.setPose({
      phase: st.phase,
      speedRatio,
      ground: st.ground,
      riding: st.riding,
      lean: st.lean,
      pushPulse: st.pushPulse,
    });

    // camera: orbit the pivot, pull in when blocked
    pivot.set(pos.x, pos.y + EYE, pos.z);
    dir.set(
      Math.sin(st.camYaw) * Math.cos(st.camPitch),
      -Math.sin(st.camPitch),
      Math.cos(st.camYaw) * Math.cos(st.camPitch)
    );
    const want = DIST * (st.riding ? 1.28 : st.sprint ? 1.12 : 1);
    let free = want;
    for (let t = 0.3; t <= want; t += 0.25) {
      rayPos.copy(pivot).addScaledVector(dir, t);
      if (solid(rayPos.x, rayPos.y, rayPos.z)) {
        free = Math.max(0.3, t - 0.3);
        break;
      }
    }
    st.camDist = free < st.camDist ? free : st.camDist + (free - st.camDist) * Math.min(1, dt * 3);
    camera.position.copy(pivot).addScaledVector(dir, st.camDist);
    rig.visible = st.camDist > 1.2; // pressed against a wall: don't fill the screen with the back of the character
    camera.lookAt(pivot);

    const baseFov = camera.aspect < 1 ? 75 : 55;
    const boardSpeedNorm = st.riding ? Math.min(1, Math.hypot(st.vx, st.vz) / BOARD_BOOST) : 0;
    const fov = baseFov + (st.riding ? 6 + 4 * boardSpeedNorm : st.sprint && moved > 0 ? 4 : 0);
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov += (fov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
  }

  return {
    rig,
    character,
    pos,
    state: st,
    update,
    go(x, z, yaw = null) {
      pos.set(x, heightAt(x, z), z);
      st.vy = 0;
      st.vx = 0;
      st.vz = 0;
      st.ground = true;
      st.lean = 0;
      st.pushPulse = 0;
      if (yaw !== null && yaw !== undefined) {
        st.yaw = yaw;
        st.camYaw = yaw;
      }
    },
    look(yaw, pitch = st.camPitch) {
      st.camYaw = yaw;
      st.camPitch = pitch;
    },
    jump,
    toggleBoard,
    setInputEnabled,
    get riding() {
      return st.riding;
    },
  };
}

// Run with: node --test tests/snowlight-core.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from '../games/snowlight/vendor/three.module.js';
import { movementVector, nearestSpot, resolveMovement } from '../games/snowlight/core.js';
import { createWorld } from '../games/snowlight/world.js';

const radius = .32;
const openBounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
const close = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-8, `${message}: ${actual} vs ${expected}`);

test('large frame movement cannot tunnel through a thin wall from either side', () => {
  for (const axis of ['x', 'z']) {
    const wall = axis === 'x' ? { x: 0, z: 0, hx: .04, hz: 12 } : { x: 0, z: 0, hx: 12, hz: .04 };
    for (const direction of [-1, 1]) {
      const start = { x: 0, z: 0, [axis]: -direction * 3 };
      const result = resolveMovement(start, axis === 'x' ? direction * 20 : 0, axis === 'z' ? direction * 20 : 0, [wall], openBounds);
      assert.ok(result[axis] * direction <= -(.04 + radius), `crossed ${axis} wall heading ${direction}`);
      assert.ok(result[axis] * direction > -1, 'player should reach the wall rather than refuse all movement');
      assert.deepEqual(start, { x: 0, z: 0, [axis]: -direction * 3 }, 'movement must not mutate the old position');
    }
  }
});

test('diagonal input slides along a wall while preserving unobstructed movement', () => {
  const wall = { x: 0, z: 0, hx: .5, hz: 8 };
  const end = resolveMovement({ x: -2, z: -2 }, 5, 3, [wall], openBounds);
  assert.ok(end.x <= -(.5 + radius));
  assert.ok(end.x > -1.1, 'player should approach the surface');
  close(end.z, 1, 'wall should not stop movement along its length');
  const away = resolveMovement(end, -2, 0, [wall], openBounds);
  close(away.x, end.x - 2, 'player can immediately walk away from a wall');
});

test('world bounds contain the whole player circle after large movement', () => {
  const bounds = { minX: -10, maxX: 10, minZ: -7, maxZ: 7 };
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const end = resolveMovement({ x: 0, z: 0 }, sx * 100, sz * 100, [], bounds);
    close(end.x, sx * (10 - radius), 'x boundary');
    close(end.z, sz * (7 - radius), 'z boundary');
  }
});

test('diagonal walking has the same speed as straight walking at any heading', () => {
  for (const yaw of [0, .37, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    for (const strafe of [-1, 1]) for (const forward of [-1, 1]) {
      const vector = movementVector(strafe, forward, yaw, 2.75);
      close(Math.hypot(vector.x, vector.z), 2.75, 'diagonal speed');
    }
  }
  const analog = movementVector(.3, .4, .71, 2);
  close(Math.hypot(analog.x, analog.z), 1, 'partial joystick deflection preserves analog speed');
  assert.deepEqual(movementVector(0, 0, 1.2, 3), { x: 0, z: -0 });
});

test('camera yaw transforms forward and strafe in the expected directions', () => {
  for (const [yaw, forward, right] of [
    [0, [0, -1], [1, 0]],
    [Math.PI / 2, [-1, 0], [0, -1]],
    [Math.PI, [0, 1], [-1, 0]],
    [-Math.PI / 2, [1, 0], [0, 1]]
  ]) {
    for (const [strafeInput, forwardInput, expected] of [[0, 1, forward], [1, 0, right]]) {
      const vector = movementVector(strafeInput, forwardInput, yaw, 1);
      close(vector.x, expected[0], 'rotated x');
      close(vector.z, expected[1], 'rotated z');
    }
  }
});

// World construction only uses Canvas 2D for textures. Keeping drawing inert lets
// Node inspect the real Three.js geometry and world colliders without a GPU.
function createTestWorld() {
  const previousDocument = globalThis.document;
  const noDraw = () => {};
  const gradient = () => ({ addColorStop: noDraw });
  const context = new Proxy({
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    createLinearGradient: gradient,
    createRadialGradient: gradient,
    createConicGradient: gradient,
    // Only geometry and collision matter here. Allow decorative drawing calls
    // to evolve without requiring this GPU-free canvas adapter to mirror them.
  }, { get: (target, key) => key in target ? target[key] : noDraw });
  globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => context }) };
  try {
    return createWorld(THREE, new THREE.Scene());
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

test('every discovery spot has a walkable route from the actual town spawn', async t => {
  const world = createTestWorld();
  assert.equal(world.spots.length, 5, 'all five scenes should be present');
  assert.equal(new Set(world.spots.map(s => s.id)).size, 5, 'spot IDs must be unique');
  const { spawn, bounds, colliders } = world;
  const spacing = .5;
  // Anchor the grid at the real spawn, so the first step never teleports.
  const lowX = Math.ceil((bounds.minX + radius - spawn.x) / spacing);
  const highX = Math.floor((bounds.maxX - radius - spawn.x) / spacing);
  const lowZ = Math.ceil((bounds.minZ + radius - spawn.z) / spacing);
  const highZ = Math.floor((bounds.maxZ - radius - spawn.z) / spacing);
  const width = highX - lowX + 1, height = highZ - lowZ + 1;
  const point = id => ({ x: spawn.x + (id % width + lowX) * spacing, z: spawn.z + (Math.floor(id / width) + lowZ) * spacing });
  const clear = ({ x, z }) => !colliders.some(b => {
    const dx = Math.max(Math.abs(x - b.x) - b.hx, 0);
    const dz = Math.max(Math.abs(z - b.z) - b.hz, 0);
    return Math.hypot(dx, dz) < radius;
  });
  assert.ok(clear(spawn), 'the player must spawn outside all obstacles');
  const walkable = Uint8Array.from({ length: width * height }, (_, id) => Number(clear(point(id))));
  const parent = new Int32Array(width * height).fill(-1);
  const queue = new Int32Array(width * height);
  const start = -lowZ * width - lowX;
  let head = 0, tail = 1;
  queue[0] = start; parent[start] = start;
  while (head < tail) {
    const id = queue[head++], column = id % width, row = Math.floor(id / width), from = point(id);
    const neighbors = [];
    if (column > 0) neighbors.push(id - 1);
    if (column + 1 < width) neighbors.push(id + 1);
    if (row > 0) neighbors.push(id - width);
    if (row + 1 < height) neighbors.push(id + width);
    for (const next of neighbors) {
      if (!walkable[next] || parent[next] !== -1) continue;
      const target = point(next);
      const end = resolveMovement(from, target.x - from.x, target.z - from.z, colliders, bounds);
      if (Math.hypot(end.x - target.x, end.z - target.z) > 1e-8) continue;
      parent[next] = id; queue[tail++] = next;
    }
  }
  for (const spot of world.spots) await t.test(`${spot.id}: ${spot.title}`, () => {
    let goal = -1, closest = Infinity;
    for (let i = 0; i < tail; i++) {
      const id = queue[i], p = point(id), distance = Math.hypot(p.x - spot.x, p.z - spot.z);
      if (distance < closest) { closest = distance; goal = id; }
    }
    assert.ok(closest < spot.radius * .75, `no usable approach to ${spot.id}; nearest is ${closest.toFixed(2)}m`);
    const route = [];
    for (let id = goal; id !== start; id = parent[id]) route.push(point(id));
    let position = { x: spawn.x, z: spawn.z };
    for (const target of route.reverse()) {
      position = resolveMovement(position, target.x - position.x, target.z - position.z, colliders, bounds);
      close(position.x, target.x, 'route x'); close(position.z, target.z, 'route z');
      assert.ok(clear(position), 'route may not enter a building or river');
    }
    assert.equal(nearestSpot([spot], position.x, position.z, spot.radius)?.id, spot.id, 'walking the route must trigger discovery');
    t.diagnostic(`${spot.id}: ${(route.length * spacing).toFixed(1)}m walk, ${closest.toFixed(2)}m from scene center`);
  });
});

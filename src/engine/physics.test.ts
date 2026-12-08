import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIRTHDAY_MESSAGE,
  clampToBounds,
  computeMovementVector,
  computeResponsiveFov,
  decideNextCherryBehavior,
  findNearestInteractable,
  getNextWorldId,
  getPrevWorldId,
  resolveAABBCollisions,
  resolveCircleCollisions,
  resolveGroundTapTarget,
  resolvePlayerMovement,
} from './physics';

test('clampToBounds keeps player inside room boundaries with radius padding', () => {
  const bounds = { minX: -4, maxX: 4, minZ: -3, maxZ: 3 };
  const clamped = clampToBounds({ x: 10, z: -10 }, bounds, 0.5);
  assert.equal(clamped.x, 3.5);
  assert.equal(clamped.z, -2.5);
});

test('resolveAABBCollisions pushes player out of furniture boxes', () => {
  const bed = { minX: -2, maxX: 0, minZ: -2, maxZ: 0 };
  const pushed = resolveAABBCollisions({ x: 0.1, z: -1 }, 0.4, [bed]);
  assert.ok(pushed.x >= 0.4 - 1e-6);
  assert.equal(pushed.z, -1);
});

test('resolveCircleCollisions separates player from tree trunks', () => {
  const tree = { x: 2, z: 2, radius: 0.5 };
  const pushed = resolveCircleCollisions({ x: 2.3, z: 2 }, 0.4, [tree]);
  const dist = Math.hypot(pushed.x - 2, pushed.z - 2);
  assert.ok(dist >= 0.9 - 1e-6);
});

test('resolvePlayerMovement combines obstacles and bounds cleanly', () => {
  const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const boxes = [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }];
  const circles = [{ x: 3, z: 0, radius: 0.5 }];
  const pos = resolvePlayerMovement({ x: 0, z: 1.3 }, { x: 0, z: -0.5 }, 0.4, bounds, boxes, circles);
  assert.ok(pos.z >= 1.4 - 1e-6);
});

test('resolveGroundTapTarget pushes tapped coordinates outside obstacles and bounds', () => {
  const bounds = { minX: -5, maxX: 5, minZ: -5, maxZ: 5 };
  const boxes = [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1 }];
  const circles = [{ x: 3, z: 0, radius: 0.5 }];
  const safe = resolveGroundTapTarget({ x: 0, z: 0.8 }, bounds, 0.45, boxes, circles);
  assert.ok(safe.z >= 1.45 - 1e-6);
  const clamped = resolveGroundTapTarget({ x: 12, z: -12 }, bounds, 0.45, boxes, circles);
  assert.equal(clamped.x, 4.55);
  assert.equal(clamped.z, -4.55);
});

test('findNearestInteractable returns closest reachable object inside radius', () => {
  const items = [
    { id: 'window', label: 'Rainy Window', actionHint: 'Look outside', x: 0, y: 1.5, z: -3, radius: 2 },
    { id: 'cherry', label: 'Cherry', actionHint: 'Pet Cherry', x: 0.5, y: 0.3, z: 0, radius: 1.8 },
  ];
  const near = findNearestInteractable({ x: 0.4, z: 0.2 }, items);
  assert.equal(near?.id, 'cherry');

  const none = findNearestInteractable({ x: 10, z: 10 }, items);
  assert.equal(none, null);
});

test('computeMovementVector aligns forward input with camera yaw', () => {
  const forward = computeMovementVector(1, 0, 0);
  assert.ok(Math.abs(forward.x) < 1e-6);
  assert.ok(Math.abs(forward.z + 1) < 1e-6);

  const right = computeMovementVector(0, 1, 0);
  assert.ok(Math.abs(right.x - 1) < 1e-6);
  assert.ok(Math.abs(right.z) < 1e-6);
});

test('computeResponsiveFov keeps desktop FOV steady and widens portrait mobile FOV', () => {
  assert.equal(computeResponsiveFov(1440 / 900, 50), 50);
  const mobileFov = computeResponsiveFov(390 / 844, 50);
  assert.ok(mobileFov > 58 && mobileFov <= 64);
});

test('Cherry AI transitions smoothly from waking -> stretching -> idle, pouncing -> sitting, and chases butterflies in garden', () => {
  const stretch = decideNextCherryBehavior({
    worldId: 'bedroom',
    currentBehavior: 'waking',
    cherryPos: { x: 0, z: 0 },
    playerPos: { x: 1, z: 1 },
    distToPlayer: 1.4,
    timerRemaining: 0,
    rngValue: 0.5,
  });
  assert.equal(stretch.nextBehavior, 'stretching');

  const idle = decideNextCherryBehavior({
    worldId: 'bedroom',
    currentBehavior: 'stretching',
    cherryPos: { x: 0, z: 0 },
    playerPos: { x: 1, z: 1 },
    distToPlayer: 1.4,
    timerRemaining: 0,
    rngValue: 0.5,
  });
  assert.equal(idle.nextBehavior, 'idle');

  const pounceEnd = decideNextCherryBehavior({
    worldId: 'bedroom',
    currentBehavior: 'pouncing',
    cherryPos: { x: 0, z: 0 },
    playerPos: { x: 1, z: 1 },
    distToPlayer: 1.4,
    timerRemaining: 0,
    rngValue: 0.5,
  });
  assert.equal(pounceEnd.nextBehavior, 'sitting');

  const chase = decideNextCherryBehavior({
    worldId: 'garden',
    currentBehavior: 'idle',
    cherryPos: { x: 0, z: 0 },
    playerPos: { x: 1, z: 1 },
    distToPlayer: 1.4,
    timerRemaining: 0,
    rngValue: 0.1,
  });
  assert.equal(chase.nextBehavior, 'chasing');
});

test('World cycling wraps smoothly and birthday message contains key personalization', () => {
  assert.equal(getNextWorldId('bedroom'), 'garden');
  assert.equal(getNextWorldId('birthday'), 'bedroom');
  assert.equal(getPrevWorldId('bedroom'), 'birthday');
  assert.ok(BIRTHDAY_MESSAGE.includes('Happy Birthday, Sania!'));
  assert.ok(BIRTHDAY_MESSAGE.includes('Cherry'));
});

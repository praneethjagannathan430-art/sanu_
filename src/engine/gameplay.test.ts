import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMobileJoystickDeadzone,
  checkCollectiblePickups,
  computeMagneticPull,
  computeParabolicArc,
  easeOutBack,
  getTotalCollectionProgress,
  getWorldCollectionProgress,
  WORLD_COLLECTIBLES,
} from './gameplay';

test('checkCollectiblePickups detects uncollected items in range of player in matching world', () => {
  const picked = checkCollectiblePickups({ x: -3.1, z: -2.7 }, 'bedroom', new Set());
  assert.equal(picked.length, 1);
  assert.equal(picked[0].id, 'bed_k1');

  // Already collected item should not fire again
  const repeat = checkCollectiblePickups({ x: -3.1, z: -2.7 }, 'bedroom', new Set(['bed_k1']));
  assert.equal(repeat.length, 0);

  // Item from another world should not fire
  const wrongWorld = checkCollectiblePickups({ x: -3.1, z: -2.7 }, 'cottage', new Set());
  assert.equal(wrongWorld.length, 0);
});

test('collection progress tracks per-world and total progress accurately', () => {
  const gar = getWorldCollectionProgress('garden', ['gar_b1', 'gar_b3', 'bed_k1']);
  assert.equal(gar.collected, 2);
  assert.equal(gar.total, 5);

  const total = getTotalCollectionProgress(['gar_b1', 'gar_b3', 'bed_k1']);
  assert.equal(total.collected, 3);
  assert.equal(total.total, WORLD_COLLECTIBLES.length);
});

test('computeParabolicArc and easeOutBack produce smooth leap peaks and overshoot', () => {
  assert.equal(computeParabolicArc(0, 0, 0.64, 0.7), 0);
  assert.equal(computeParabolicArc(1, 0, 0.64, 0.7), 0.64);
  const mid = computeParabolicArc(0.5, 0, 0.64, 0.7);
  assert.ok(mid > 1.0 && mid < 1.05);

  assert.equal(easeOutBack(0), 0);
  assert.equal(easeOutBack(1), 1);
  assert.ok(easeOutBack(0.65) > 1.0);
});

test('computeMagneticPull pulls nearby collectibles smoothly toward player without overshooting', () => {
  const far = computeMagneticPull({ x: 5, z: 5 }, { x: 0, z: 0 }, 2.2, 0.1);
  assert.deepEqual(far, { x: 5, z: 5 });

  const near = computeMagneticPull({ x: 1.5, z: 0 }, { x: 0, z: 0 }, 2.2, 0.1, 4.0);
  assert.ok(Math.abs(near.x - 1.1) < 1e-6);
  assert.equal(near.z, 0);
});

test('applyMobileJoystickDeadzone zeros micro jitter and smooths ramp', () => {
  assert.deepEqual(applyMobileJoystickDeadzone(0.05, -0.05, 0.14), { x: 0, y: 0 });
  const slow = applyMobileJoystickDeadzone(0.5, 0, 0.14);
  assert.ok(slow.x > 0 && slow.x < 0.5);
  const full = applyMobileJoystickDeadzone(0, 1, 0.14);
  assert.ok(Math.abs(full.y - 1) < 1e-6);
});

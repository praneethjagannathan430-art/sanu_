import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateWishId,
  hasUnlockedAllTreasuresGift,
  isValidWishText,
  MAX_WISH_LENGTH,
  sanitizeWishText,
} from './wishes';
import { WORLD_COLLECTIBLES } from './gameplay';

test('sanitizeWishText trims whitespace and enforces max length cleanly', () => {
  assert.equal(sanitizeWishText('   May Cherry stay healthy and happy!  '), 'May Cherry stay healthy and happy!');
  assert.equal(sanitizeWishText('   '), '');
  assert.equal(isValidWishText('   '), false);
  assert.equal(isValidWishText('Warm tea and rain'), true);

  const oversized = 'a'.repeat(MAX_WISH_LENGTH + 45);
  const sanitized = sanitizeWishText(oversized);
  assert.equal(sanitized.length, MAX_WISH_LENGTH);
  assert.equal(isValidWishText(oversized), true);
});

test('generateWishId produces Firestore-safe alphanumeric-underscore IDs', () => {
  const id = generateWishId(1700000000000, 'abc123!@#');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.ok(id.length <= 128);
});

test('hasUnlockedAllTreasuresGift triggers only once all 14 unique treasures are collected', () => {
  const partial = WORLD_COLLECTIBLES.slice(0, 13).map((c) => c.id);
  assert.equal(hasUnlockedAllTreasuresGift(partial), false);

  // Duplicate IDs should not count toward 14 unique treasures
  const withDupes = [...partial, partial[0], partial[1]];
  assert.equal(hasUnlockedAllTreasuresGift(withDupes), false);

  const allIds = WORLD_COLLECTIBLES.map((c) => c.id);
  assert.equal(hasUnlockedAllTreasuresGift(allIds), true);
});

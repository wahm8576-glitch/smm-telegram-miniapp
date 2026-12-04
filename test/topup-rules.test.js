'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DEFAULT_TOPUP_PACKAGES, normalizeTopupConfig, calculateCustomTopup } = require('../topup-rules');

test('default package tiers include the requested 100-point and 140-point examples', () => {
  assert.deepEqual(DEFAULT_TOPUP_PACKAGES.slice(0, 2).map(({ points, stars }) => ({ points, stars })), [
    { points: 100, stars: 10 }, { points: 140, stars: 12 },
  ]);
});

test('custom price uses the editable rate and rounds Stars up', () => {
  assert.deepEqual(calculateCustomTopup(100, { customPointsPerStar: 10 }), { points: 100, stars: 10, pointsPerStar: 10 });
  assert.deepEqual(calculateCustomTopup(140, { customPointsPerStar: 10 }), { points: 140, stars: 14, pointsPerStar: 10 });
  assert.deepEqual(calculateCustomTopup(141, { customPointsPerStar: 14 }), { points: 141, stars: 11, pointsPerStar: 14 });
});

test('custom amount rejects invalid points and amounts exceeding Telegram Stars limits', () => {
  for (const amount of [0, 9, 10.5, -10, 10_000_001, 'not-a-number']) {
    assert.throws(() => calculateCustomTopup(amount, { customPointsPerStar: 10 }));
  }
  assert.throws(() => calculateCustomTopup(1_000_001, { customPointsPerStar: 1 }), /حد الدفع/);
});

test('invalid stored conversion settings safely fall back to 10 points per Star', () => {
  assert.equal(normalizeTopupConfig({ customPointsPerStar: 0 }).customPointsPerStar, 10);
  assert.equal(normalizeTopupConfig({ customPointsPerStar: 2.5 }).customPointsPerStar, 10);
  assert.equal(normalizeTopupConfig({ customPointsPerStar: 20 }).customPointsPerStar, 20);
});

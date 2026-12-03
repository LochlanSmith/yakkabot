const test = require('node:test');
const assert = require('node:assert/strict');
const { charters } = require('../data/charters');
const { applyCharterRewards } = require('../src/engine/charterRewards');

test('all charters boost XP, remain XP-only and use economy-calibrated fees', () => {
  assert.equal(charters.length, 7);
  const expectedFees = {
    estuary: 125,
    coastal: 325,
    reef: 800,
    kingfish: 750,
    tuna: 700,
    shark: 750,
    billfish: 2050,
  };
  for (const charter of charters) {
    assert.ok(charter.xpMultiplier > 1, `${charter.id} should award boosted XP`);
    assert.equal(Object.prototype.hasOwnProperty.call(charter, 'catchValueMultiplier'), false);
    assert.equal(charter.fee, expectedFees[charter.id]);
  }
});

test('charter catches award multiplied XP but are always worth zero and released', () => {
  const result = applyCharterRewards({ type: 'catch', xp: 101, value: 1001, status: 'kept' }, {
    xpMultiplier: 2.5,
  });
  assert.equal(result.xp, 253);
  assert.equal(result.value, 0);
  assert.deepEqual(result.charterRewardModifiers, { xpMultiplier: 2.5 });
});

test('already released charter fish receive XP but no cash value', () => {
  const result = applyCharterRewards({ type: 'released', xp: 80, value: 500 }, {
    xpMultiplier: 3,
  });
  assert.equal(result.xp, 240);
  assert.equal(result.value, 0);
});

test('misses and tackle failures are returned unchanged', () => {
  for (const type of ['no_bite', 'missed_hook', 'fish_escaped', 'line_snapped', 'invalid_setup']) {
    const original = { type };
    assert.equal(applyCharterRewards(original, { xpMultiplier: 3 }), original);
  }
});

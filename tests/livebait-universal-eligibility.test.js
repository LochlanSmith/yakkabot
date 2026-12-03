const test = require('node:test');
const assert = require('node:assert/strict');
const { saltwaterFish, byId } = require('../data/fish');
const { groups: catalog } = require('../data/catalog');
const {
  MAX_LIVE_BAIT_LENGTH_CM,
  getLiveBaitEligibleRangeCm,
  isLiveBaitEligible,
  canStoreLiveBait,
  liveBaitStorageUnits,
} = require('../src/utils/liveBait');
const tackledex = require('../src/commands/tackledex');
const { buildSpeciesEmbed } = require('../src/commands/fishdex');

test('largest live-bait limit is derived from the bucket catalogue', () => {
  const largest = catalog.bucket.reduce((best, bucket) =>
    Number(bucket.maxBaitLengthCm) > Number(best.maxBaitLengthCm) ? bucket : best,
  catalog.bucket[0]);
  assert.equal(MAX_LIVE_BAIT_LENGTH_CM, largest.maxBaitLengthCm);
  assert.equal(MAX_LIVE_BAIT_LENGTH_CM, 120);
});

test('every active Australian fish and squid can be stored when an individual catch fits the tank', () => {
  const list = tackledex.getItems('livebait');
  assert.equal(list.length, saltwaterFish.length);
  for (const fish of saltwaterFish) {
    const range = getLiveBaitEligibleRangeCm(fish);
    assert.ok(range, `${fish.id} should be eligible`);
    assert.equal(isLiveBaitEligible(fish, range.min), true, `${fish.id} minimum`);
    assert.equal(isLiveBaitEligible(fish, range.max), true, `${fish.id} maximum`);
    assert.ok(range.max <= MAX_LIVE_BAIT_LENGTH_CM, `${fish.id} exceeds max tank length`);
  }
});

test('species-specific actual catch ranges and the 120 cm tank cap still apply', () => {
  const bream = byId.get('yellowfin_bream');
  const mulloway = byId.get('mulloway');
  const marlin = byId.get('black_marlin');
  assert.equal(isLiveBaitEligible(bream, 50), true);
  assert.equal(isLiveBaitEligible(bream, 56), false);
  assert.equal(isLiveBaitEligible(mulloway, 110), true);
  assert.equal(isLiveBaitEligible(mulloway, 121), false);
  assert.deepEqual(getLiveBaitEligibleRangeCm(marlin), { min: 120, max: 120 });
  assert.equal(isLiveBaitEligible(marlin, 120), true);
  assert.equal(isLiveBaitEligible(marlin, 120.1), false);
});

test('each bucket retains its own lower specimen length limit and storage capacity', () => {
  const small = catalog.bucket.find((bucket) => bucket.id === 'small_live_bait_bucket');
  const large = catalog.bucket.find((bucket) => bucket.id === 'commercial_live_bait_tank_100l');
  assert.equal(canStoreLiveBait(small, 0, 24), true);
  assert.equal(canStoreLiveBait(small, 0, 26), false);
  assert.equal(canStoreLiveBait(large, 0, 120), true);
  assert.equal(canStoreLiveBait(large, 0, 120.1), false);
  assert.equal(liveBaitStorageUnits(120), 12);
  assert.equal(liveBaitStorageUnits(120.1), Infinity);
});

test('Tackledex lets players inspect previously unlisted bait species', () => {
  const marlin = byId.get('black_marlin');
  const entries = tackledex.getItems('livebait');
  assert.ok(entries.some((entry) => entry.item.id === marlin.id));
  assert.equal(tackledex.findItem(`livebait:${marlin.id}`).item.id, marlin.id);
  assert.equal(tackledex.getDefaultLiveBaitSizeCm(marlin), 120);
});

test('Fishdex explains universal transfer eligibility and the largest tank cap', () => {
  const marlin = byId.get('black_marlin');
  const embed = buildSpeciesEmbed(marlin);
  assert.match(embed.data.description, /can be transferred to live-bait storage/i);
  assert.match(embed.data.description, /120 cm/);
});

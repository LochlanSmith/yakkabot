const test = require('node:test');
const assert = require('node:assert/strict');

const { saltwaterFish, byId: fishById } = require('../data/fish');
const { groups: catalogue, byId: itemById } = require('../data/catalog');
const { scoreLurePreference } = require('../src/engine/lurePreferenceEngine');
const { scoreSpecies } = require('../src/engine/biteEngine');

test('Australian squid catalogue contains a curated set of 16 inshore, offshore and giant squid entries', () => {
  const squid = saltwaterFish.filter((fish) => fish.tags.includes('squid'));
  assert.equal(squid.length, 16);
  assert.equal(new Set(squid.map((fish) => fish.id)).size, squid.length);

  for (const fish of squid) {
    assert.equal(fish.gameLengthBasis, 'ML', `${fish.id} should display mantle length`);
    assert.ok(fish.lengthCm.min > 0, `${fish.id} needs a positive minimum mantle length`);
    assert.ok(fish.lengthCm.max > fish.lengthCm.min, `${fish.id} has an invalid mantle-length range`);
    assert.ok(fish.lurePreferences.some((preference) => preference.styles.includes('squid_jig')), `${fish.id} needs an explicit squid-jig preference`);
  }
});

test('deepwater giants are present and exceptionally uncommon', () => {
  const giant = fishById.get('giant_squid');
  const colossal = fishById.get('colossal_squid');
  const dana = fishById.get('dana_octopus_squid');

  assert.ok(giant && colossal && dana);
  assert.equal(giant.rarity, 'legendary');
  assert.equal(colossal.rarity, 'legendary');
  assert.equal(dana.rarity, 'legendary');
  assert.ok(giant.encounterWeight < 0.001);
  assert.ok(colossal.encounterWeight < 0.001);
  assert.ok(dana.encounterWeight < 0.001);
});

test('dedicated squid jigs are restricted to explicitly tagged squid', () => {
  const jig = itemById.get('australian_squid_jig_giant_7_0');
  const calamari = fishById.get('southern_calamari');
  const bream = fishById.get('yellowfin_bream');

  assert.ok(jig);
  assert.equal(scoreLurePreference(bream, jig), 0);
  assert.equal(scoreSpecies(bream, { mode: 'lure', item: jig }), 0);
  assert.equal(scoreLurePreference(calamari, jig), 0, 'small calamari should not take a giant jig');
});

test('micro EGI targets the smallest squid while giant EGI suits offshore giant squid', () => {
  const micro = itemById.get('australian_squid_jig_micro_1_5');
  const giantJig = itemById.get('australian_squid_jig_giant_7_0');
  const pygmy = fishById.get('luminous_bay_squid');
  const giant = fishById.get('giant_squid');

  assert.ok(micro && giantJig && pygmy && giant);
  assert.ok(scoreLurePreference(pygmy, micro) > 0);
  assert.equal(scoreLurePreference(pygmy, giantJig), 0);
  assert.ok(scoreLurePreference(giant, giantJig) > 0);
});

test('squid-jig catalogue IDs remain unique and contain micro through giant sizes', () => {
  const jigs = catalogue.lure.filter((item) => item.lureStyle === 'squid_jig');
  assert.ok(jigs.length >= 11);
  assert.ok(jigs.some((item) => item.sizeMm <= 50));
  assert.ok(jigs.some((item) => item.sizeMm >= 200));
  assert.equal(new Set(jigs.map((item) => item.id)).size, jigs.length);
});


test('retired squid IDs remain readable for old catches but are not in the active catch pool', () => {
  const retired = fishById.get('southern_pygmy_squid');
  assert.ok(retired, 'legacy species should remain resolvable for historical records');
  assert.equal(saltwaterFish.some((fish) => fish.id === 'southern_pygmy_squid'), false);
});

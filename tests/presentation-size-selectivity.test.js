const test = require('node:test');
const assert = require('node:assert/strict');
const { byId: fishById } = require('../data/fish');
const { byId: itemById } = require('../data/catalog');
const { scoreSpecies } = require('../src/engine/biteEngine');
const { generateFishLength } = require('../src/engine/sizeEngine');
const {
  getLureLengthMm,
  getMinimumTargetLengthCm,
  canSpeciesTakePresentation,
} = require('../src/engine/presentationSize');

test('a giant 190 mm lure cannot be taken by small bream, but is suitable for large trevally', () => {
  const lure = itemById.get('nomad_madscad_190');
  const bream = fishById.get('yellowfin_bream');
  const giantTrevally = fishById.get('giant_trevally');
  const presentation = { mode: 'lure', item: lure };

  assert.equal(getLureLengthMm(lure), 190);
  assert.equal(canSpeciesTakePresentation(bream, presentation), false);
  assert.equal(scoreSpecies(bream, presentation), 0);
  assert.equal(canSpeciesTakePresentation(giantTrevally, presentation), true);
  assert.ok(scoreSpecies(giantTrevally, presentation) > 0);

  const landedLength = generateFishLength(giantTrevally, presentation, () => 0);
  assert.ok(landedLength >= 60.8, `large-lure fish should be at least 60.8 cm, got ${landedLength}`);
});

test('heavy metal lures without a published body length still impose a size threshold', () => {
  const lure = itemById.get('halco_twisty_70g');
  const herring = fishById.get('australian_sardine');
  const presentation = { mode: 'lure', item: lure };

  assert.ok(getLureLengthMm(lure) > 100);
  assert.equal(canSpeciesTakePresentation(herring, presentation), false);
  assert.equal(scoreSpecies(herring, presentation), 0);
});

test('small dead bait can attract small fish while large bait excludes undersized targets', () => {
  const herring = fishById.get('australian_anchovy');
  const bread = { mode: 'bait', item: itemById.get('bread_bait') };
  const mullet = { mode: 'bait', item: itemById.get('mullet_strips') };

  assert.ok(canSpeciesTakePresentation(herring, bread));
  assert.equal(canSpeciesTakePresentation(herring, mullet), false);
  assert.equal(scoreSpecies(herring, mullet), 0);
});

test('small cut bait keeps both its minimum and maximum target-size limits', () => {
  const flathead = fishById.get('dusky_flathead');
  const presentation = { mode: 'bait', item: itemById.get('small_cut_bait') };
  const smallest = generateFishLength(flathead, presentation, () => 0);
  const largest = generateFishLength(flathead, presentation, () => 1);

  assert.ok(smallest >= 24);
  assert.ok(largest <= 48);
});

test('large live bait requires a substantially larger predator', () => {
  const baitfish = fishById.get('sea_mullet');
  const bream = fishById.get('yellowfin_bream');
  const shark = fishById.get('bronze_whaler');
  const presentation = {
    mode: 'livebait',
    item: { liveBaitFish: baitfish, liveBaitSpecimen: { lengthCm: 65, weightKg: 3.5 } },
  };
  const sharkRatio = Math.max(2.5, Number(shark.liveBaitMinPredatorLengthRatio) || 2.6);
  const minimum = 65 * sharkRatio;

  assert.equal(getMinimumTargetLengthCm(presentation, shark), minimum);
  assert.ok(minimum >= 162.5);
  assert.equal(canSpeciesTakePresentation(bream, presentation), false);
  assert.equal(scoreSpecies(bream, presentation), 0);
  assert.equal(canSpeciesTakePresentation(shark, presentation), true);
  assert.ok(generateFishLength(shark, presentation, () => 0) >= minimum);
});

test('a 32 cm live blue mackerel cannot be taken by a 39.6 cm barramundi', () => {
  const baitfish = fishById.get('blue_mackerel');
  const barramundi = fishById.get('barramundi');
  const presentation = {
    mode: 'livebait',
    item: { liveBaitFish: baitfish, liveBaitSpecimen: { lengthCm: 32, weightKg: 0.5 } },
  };

  const ratio = Math.max(2.5, Number(barramundi.liveBaitMinPredatorLengthRatio) || 2.6);
  const minimum = 32 * ratio;
  assert.ok(minimum >= 80);
  assert.ok(!canSpeciesTakePresentation({ ...barramundi, lengthCm: { min: 35, max: 39.6 } }, presentation));
  assert.ok(generateFishLength(barramundi, presentation, () => 0) >= minimum);
});

test('lure size does not apply finfish length limits to squid jigs', () => {
  const squid = fishById.get('southern_calamari');
  const jig = itemById.get('shimano_sephia_clinch_flash_boost_3_0');
  const presentation = { mode: 'lure', item: jig };
  assert.equal(getMinimumTargetLengthCm(presentation), 0);
  assert.ok(canSpeciesTakePresentation(squid, presentation));
});

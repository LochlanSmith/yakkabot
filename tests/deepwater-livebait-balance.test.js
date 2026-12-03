const test = require('node:test');
const assert = require('node:assert/strict');

const { saltwaterFish, byId: fishById } = require('../data/fish');
const { byId: itemById } = require('../data/catalog');
const {
  getMinimumTargetLengthCm,
  getSpeciesPresentationBounds,
  canSpeciesTakePresentation,
} = require('../src/engine/presentationSize');
const { scoreSpecies, liveBaitSizeMultiplier } = require('../src/engine/biteEngine');
const { generateFishLength, rollUniqueLength, estimateFishWeight } = require('../src/engine/sizeEngine');
const { calculateFight } = require('../src/engine/fightEngine');

function liveBaitPresentation(fishId, lengthCm, snakeCase = false) {
  return {
    mode: 'livebait',
    item: {
      id: `livebait:${fishId}:test`,
      liveBaitFish: fishById.get(fishId),
      liveBaitSpecimen: snakeCase ? { fish_id: fishId, length_cm: lengthCm } : { fishId, lengthCm },
    },
  };
}

test('tuna and marlin increasingly prefer the largest live baits in their prey range', () => {
  const yellowfin = fishById.get('yellowfin_tuna');
  const smallMullet = liveBaitPresentation('sea_mullet', 35);
  const largeMullet = liveBaitPresentation('sea_mullet', 65, true);
  assert.ok(scoreSpecies(yellowfin, largeMullet) > scoreSpecies(yellowfin, smallMullet));
  assert.ok(liveBaitSizeMultiplier(yellowfin, largeMullet) > liveBaitSizeMultiplier(yellowfin, smallMullet));

  const blackMarlin = fishById.get('black_marlin');
  const mediumCobia = liveBaitPresentation('cobia', 45);
  const largeCobia = liveBaitPresentation('cobia', 85, true);
  assert.ok(scoreSpecies(blackMarlin, largeCobia) > scoreSpecies(blackMarlin, mediumCobia));
});

test('predators enforce their configured maximum live-prey length', () => {
  const yellowfin = fishById.get('yellowfin_tuna');
  assert.equal(canSpeciesTakePresentation(yellowfin, liveBaitPresentation('sea_mullet', 75)), true);
  assert.equal(canSpeciesTakePresentation(yellowfin, liveBaitPresentation('sea_mullet', 76)), false);
  assert.equal(scoreSpecies(yellowfin, liveBaitPresentation('sea_mullet', 76)), 0);

  const flathead = fishById.get('dusky_flathead');
  assert.equal(canSpeciesTakePresentation(flathead, liveBaitPresentation('yellowtail_scad', 29)), false);
  assert.equal(canSpeciesTakePresentation(flathead, liveBaitPresentation('yellowtail_scad', 28)), true);

  const blackMarlin = fishById.get('black_marlin');
  assert.equal(canSpeciesTakePresentation(blackMarlin, liveBaitPresentation('cobia', 150)), true);
  assert.equal(canSpeciesTakePresentation(blackMarlin, liveBaitPresentation('cobia', 151)), false);
});

test('database-shaped live-bait rows still apply predator length requirements', () => {
  const yellowfin = fishById.get('yellowfin_tuna');
  const presentation = liveBaitPresentation('sea_mullet', 60, true);
  assert.equal(getMinimumTargetLengthCm(presentation, yellowfin), 150);
  const bounds = getSpeciesPresentationBounds(yellowfin, presentation);
  assert.deepEqual(bounds, { min: 150, max: 200 });
});

test('deepwater squid jigs exclude juveniles and the larger jig selects larger squid', () => {
  const deepsea = { mode: 'lure', item: itemById.get('australian_squid_jig_deepsea_6_0') };
  const giantJig = { mode: 'lure', item: itemById.get('australian_squid_jig_giant_7_0') };
  const giant = fishById.get('giant_squid');
  const colossal = fishById.get('colossal_squid');

  assert.deepEqual(getSpeciesPresentationBounds(giant, deepsea), { min: 100, max: 220 });
  assert.deepEqual(getSpeciesPresentationBounds(colossal, deepsea), { min: 125, max: 250 });
  assert.deepEqual(getSpeciesPresentationBounds(giant, giantJig), { min: 150, max: 220 });
  assert.deepEqual(getSpeciesPresentationBounds(colossal, giantJig), { min: 175, max: 250 });

  assert.ok(generateFishLength(giant, giantJig, () => 0.75) > generateFishLength(giant, deepsea, () => 0.75));
  assert.ok(generateFishLength(colossal, giantJig, () => 0.75) > generateFishLength(colossal, deepsea, () => 0.75));
});

test('giant and colossal squid retain realistic normal maxima and Unique weights scale from length', () => {
  const giant = fishById.get('giant_squid');
  const colossal = fishById.get('colossal_squid');
  assert.equal(giant.lengthCm.max, 220);
  assert.equal(colossal.lengthCm.max, 250);
  assert.equal(estimateFishWeight(giant, 220), 220.41);
  assert.equal(estimateFishWeight(colossal, 250), 500);

  const giantUnique = rollUniqueLength(giant, () => 1);
  const colossalUnique = rollUniqueLength(colossal, () => 1);
  assert.equal(giantUnique.lengthCm, 253);
  assert.equal(colossalUnique.lengthCm, 287.5);
  assert.ok(estimateFishWeight(giant, giantUnique.lengthCm) > 335);
  assert.ok(estimateFishWeight(colossal, colossalUnique.lengthCm) > 760);
});

test('top fish fight strengths and deepwater gear unlocks align to 100/200/300 kg tiers', () => {
  const expectedLevels = [48, 56, 60];
  const expectedRatings = [100, 200, 300];
  const rods = require('../data/catalog/rods');
  const reels = require('../data/catalog/reels');
  const lines = require('../data/catalog/lines');

  for (let i = 0; i < expectedRatings.length; i += 1) {
    const rating = expectedRatings[i];
    const level = expectedLevels[i];
    const rod = rods.find((item) => item.id === `deepwater_research_${rating}kg_rod`);
    const reel = reels.find((item) => item.id === `deepwater_research_${rating}kg_reel`);
    const line = lines.find((item) => item.id === `mono_deepwater_${rating}kg_${rating === 300 ? '1200m' : '1000m'}`);
    assert.equal(rod?.levelReq, level);
    assert.equal(reel?.levelReq, level);
    assert.equal(line?.levelReq, level);
    assert.equal(rod?.maxLineKg, rating);
    assert.equal(reel?.maxDragKg, rating);
    assert.equal(line?.breakingStrainKg, rating);
  }

  assert.equal(fishById.get('giant_squid').fightStrengthKgAtMax, 130);
  assert.equal(fishById.get('swordfish').fightStrengthKgAtMax, 140);
  assert.equal(fishById.get('striped_marlin').fightStrengthKgAtMax, 125);
  assert.equal(fishById.get('black_marlin').fightStrengthKgAtMax, 190);
  assert.equal(fishById.get('colossal_squid').fightStrengthKgAtMax, 200);

  const tierCases = [
    { rating: 200, ids: ['giant_squid', 'swordfish', 'striped_marlin', 'bronze_whaler', 'sailfish'] },
    { rating: 300, ids: ['black_marlin', 'colossal_squid'] },
  ];
  for (const tier of tierCases) {
    const rod = rods.find((item) => item.id === `deepwater_research_${tier.rating}kg_rod`);
    const reel = reels.find((item) => item.id === `deepwater_research_${tier.rating}kg_reel`);
    const line = lines.find((item) => item.id === `mono_deepwater_${tier.rating}kg_${tier.rating === 300 ? '1200m' : '1000m'}`);
    for (const id of tier.ids) {
      const species = fishById.get(id);
      const result = calculateFight({
        species, lengthCm: species.lengthCm.max, rod, reel,
        line: { ...line, remainingM: 1000 }, random: () => 0.999,
      });
      assert.ok(result.fishLoadKg <= result.safeCapacityKg, `${id} should fit the ${tier.rating} kg normal-size outfit`);
    }
  }

  const blackMarlin = fishById.get('black_marlin');
  const topRod = rods.find((item) => item.id === 'deepwater_research_300kg_rod');
  const topReel = reels.find((item) => item.id === 'deepwater_research_300kg_reel');
  const topLine = lines.find((item) => item.id === 'mono_deepwater_300kg_1200m');
  const result = calculateFight({
    species: blackMarlin,
    lengthCm: blackMarlin.lengthCm.max,
    rod: topRod,
    reel: topReel,
    line: { ...topLine, remainingM: 1000 },
    random: () => 0.5,
  });
  assert.ok(result.safeCapacityKg >= 250);
  assert.ok(result.fishLoadKg < result.safeCapacityKg);
});


test('70+ cm live baits only qualify the largest tuna specimens', () => {
  const yellowfin = fishById.get('yellowfin_tuna');
  const bigeye = fishById.get('bigeye_tuna');
  const bluefin = fishById.get('southern_bluefin_tuna');
  const longtail = fishById.get('longtail_tuna');

  assert.deepEqual(getSpeciesPresentationBounds(yellowfin, liveBaitPresentation('yellowtail_kingfish', 70)), { min: 175, max: 200 });
  assert.deepEqual(getSpeciesPresentationBounds(yellowfin, liveBaitPresentation('yellowtail_kingfish', 75)), { min: 187.5, max: 200 });
  assert.equal(canSpeciesTakePresentation(yellowfin, liveBaitPresentation('yellowtail_kingfish', 76)), false);
  assert.ok(scoreSpecies(yellowfin, liveBaitPresentation('yellowtail_kingfish', 70)) > 0);

  assert.deepEqual(getSpeciesPresentationBounds(bigeye, liveBaitPresentation('spanish_mackerel', 70)), { min: 175, max: 200 });
  assert.deepEqual(getSpeciesPresentationBounds(bluefin, liveBaitPresentation('mulloway', 80)), { min: 200, max: 220 });
  assert.equal(canSpeciesTakePresentation(bluefin, liveBaitPresentation('mulloway', 86)), false);
  assert.deepEqual(getSpeciesPresentationBounds(longtail, liveBaitPresentation('yellowtail_kingfish', 60)), { min: 150, max: 160 });
  assert.equal(canSpeciesTakePresentation(longtail, liveBaitPresentation('yellowtail_kingfish', 61)), false);
});

test('100-150 cm live baits have large marlin, shark and oceanic squid targets', () => {
  const mulloway = fishById.get('mulloway');
  const kingfish = fishById.get('yellowtail_kingfish');
  assert.equal(mulloway.isLiveBaitFish, true);
  assert.equal(mulloway.liveBaitSizeCm.max, 150);
  assert.equal(kingfish.isLiveBaitFish, true);
  assert.equal(kingfish.liveBaitSizeCm.max, 150);

  const bait100 = liveBaitPresentation('mulloway', 100);
  const bait125 = liveBaitPresentation('yellowtail_kingfish', 125);
  const bait150 = liveBaitPresentation('mulloway', 150);

  assert.ok(scoreSpecies(fishById.get('striped_marlin'), bait100) > 0);
  assert.ok(scoreSpecies(fishById.get('black_marlin'), bait150) > 0);
  assert.deepEqual(getSpeciesPresentationBounds(fishById.get('black_marlin'), bait150), { min: 300, max: 450 });

  assert.ok(scoreSpecies(fishById.get('bronze_whaler'), bait150) > 0);
  assert.deepEqual(getSpeciesPresentationBounds(fishById.get('bronze_whaler'), bait150), { min: 255, max: 300 });
  assert.ok(scoreSpecies(fishById.get('australian_blacktip_shark'), bait125) > 0);
  assert.deepEqual(getSpeciesPresentationBounds(fishById.get('australian_blacktip_shark'), bait125), { min: 212.5, max: 220 });
  assert.equal(canSpeciesTakePresentation(fishById.get('australian_blacktip_shark'), bait150), false);

  assert.ok(scoreSpecies(fishById.get('giant_squid'), bait100) > 0);
  assert.deepEqual(getSpeciesPresentationBounds(fishById.get('giant_squid'), bait100), { min: 80, max: 220 });
  assert.deepEqual(getSpeciesPresentationBounds(fishById.get('giant_squid'), liveBaitPresentation('mulloway', 120)), { min: 96, max: 220 });
  assert.equal(canSpeciesTakePresentation(fishById.get('giant_squid'), liveBaitPresentation('mulloway', 121)), false);

  assert.ok(scoreSpecies(fishById.get('colossal_squid'), bait150) > 0);
  assert.deepEqual(getSpeciesPresentationBounds(fishById.get('colossal_squid'), bait150), { min: 97.5, max: 250 });
  assert.ok(liveBaitSizeMultiplier(fishById.get('colossal_squid'), bait150)
    > liveBaitSizeMultiplier(fishById.get('colossal_squid'), liveBaitPresentation('mulloway', 75)));
});

test('small predators cannot take the giant live-bait classes', () => {
  const giantBait = liveBaitPresentation('mulloway', 100);
  assert.equal(canSpeciesTakePresentation(fishById.get('gummy_shark'), giantBait), false);
  assert.equal(canSpeciesTakePresentation(fishById.get('dusky_flathead'), giantBait), false);
  assert.equal(scoreSpecies(fishById.get('gummy_shark'), giantBait), 0);
  assert.equal(scoreSpecies(fishById.get('dusky_flathead'), giantBait), 0);
});

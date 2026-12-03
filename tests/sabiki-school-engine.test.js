const test = require('node:test');
const assert = require('node:assert/strict');
const { byId: itemById } = require('../data/catalog');
const { saltwaterFish } = require('../data/fish');
const { runFishingSimulation, rollSabikiSchoolCount } = require('../src/engine/fishingEngine');

const rig = itemById.get('sabiki_baitcatcher_rig');
const eligibleFish = saltwaterFish.filter((fish) => fish.sabikiEligible && fish.sabikiSizeCm);

function makeSetup(random = () => 0.5) {
  return runFishingSimulation({
    player: { active_presentation: 'sabiki', active_item_id: rig.id },
    equipment: {
      rod: { item: itemById.get('handline') },
      line: { item: itemById.get('mono_4lb'), remainingM: 100 },
      rig: { item: rig },
      bucket: { item: itemById.get('small_live_bait_bucket') },
    },
    quantities: { __liveBaitCount: 0 },
    random,
    fishPool: eligibleFish,
  });
}

test('Sabiki school size is weighted and never exceeds the rig hook count', () => {
  assert.equal(rollSabikiSchoolCount(rig, () => 0), 1);
  assert.equal(rollSabikiSchoolCount(rig, () => 0.999999), 6);
  assert.equal(rollSabikiSchoolCount({ hookCount: 3, maxCatchCount: 3 }, () => 0.999999), 3);
});

test('a Sabiki cast can land a mixed school of distinct eligible baitfish', () => {
  const result = makeSetup(() => 0.5);
  assert.equal(result.type, 'catch');
  assert.equal(result.presentation.mode, 'sabiki');
  assert.equal(result.sabikiCatches.length, 2);
  assert.equal(new Set(result.sabikiCatches.map((entry) => entry.species.id)).size, 2);
  assert.ok(result.sabikiCatches.every((entry) => entry.species.sabikiEligible));
  assert.ok(result.sabikiCatches.every((entry) => entry.lengthCm >= entry.species.sabikiSizeCm.min
    && entry.lengthCm <= entry.species.sabikiSizeCm.max));
});

test('every extra hooked fish increases static rod load by its configured submerged-weight factor', () => {
  const result = makeSetup(() => 0.5);
  const expected = result.sabikiCatches.slice(1)
    .reduce((sum, entry) => sum + entry.weightKg, 0) * rig.sabikiLoadFactor;
  assert.ok(expected > 0);
  assert.equal(result.additionalRodLoadKg, expected);
  assert.equal(result.fight.staticRodLoadKg, expected);
  assert.ok(result.fight.rodTotalLoadKg > result.fight.fishLoadKg);
  assert.equal(result.combinedWeightKg, result.sabikiCatches.reduce((sum, entry) => sum + entry.weightKg, 0));
});

test('Sabiki XP and sale value are the sum of each individual fish in the school', () => {
  const result = makeSetup(() => 0.5);
  assert.equal(result.xp, result.sabikiCatches.reduce((sum, entry) => sum + entry.xp, 0));
  assert.equal(result.value, result.sabikiCatches.reduce((sum, entry) => sum + entry.value, 0));
});

test('extra Sabiki school weight can overload and break the rod even when the fish itself is small', () => {
  const { calculateFight } = require('../src/engine/fightEngine');
  const rolls = [0.5, 0, 0.5];
  const result = calculateFight({
    species: { id: 'test_fish', name: 'Test fish', lengthCm: { min: 1, max: 100 }, fightStrengthKgAtMax: 0.01, tags: [] },
    lengthCm: 1,
    rod: { id: 'light_rod', name: 'Very light rod', system: 'spinning', maxLineKg: 0.3 },
    reel: { name: 'Heavy reel', maxDragKg: 80 },
    line: { name: 'Heavy braid', breakingStrainKg: 100, lineType: 'braid', remainingM: 100 },
    additionalRodLoadKg: 0.5,
    random: () => rolls.shift() ?? 0.5,
  });
  assert.equal(result.lineSnapped, true);
  assert.equal(result.failurePart, 'rod');
  assert.ok(result.rodOverloadRatio > 1);
  assert.ok(result.rodTotalLoadKg > result.fishLoadKg);
});


test('one Sabiki fish can escape while the other hooked fish are still landed', () => {
  let seed = 4;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const result = runFishingSimulation({
    player: { active_presentation: 'sabiki', active_item_id: rig.id },
    equipment: {
      rod: { item: itemById.get('handline') },
      line: { item: itemById.get('mono_4lb'), remainingM: 100 },
      rig: { item: rig },
      bucket: { item: itemById.get('small_live_bait_bucket') },
    },
    quantities: { __liveBaitCount: 0 },
    random,
    fishPool: eligibleFish,
  });

  assert.equal(result.type, 'catch');
  assert.ok(result.escapedCount > 0);
  assert.ok(result.sabikiCatches.length > 0);
  assert.equal(result.sabikiCatches.length + result.escapedCount, result.totalSchoolCount);
});

test('medium and heavy Sabiki rigs enforce their tackle class and target size ceiling', () => {
  const { validateFishingSetup } = require('../src/engine/fishingEngine');
  const medium = itemById.get('sabiki_medium_baitcatcher_rig');
  const heavy = itemById.get('sabiki_heavy_baitcatcher_rig');
  const setup = (selectedRig, rodId, lineId, reelId) => validateFishingSetup({
    player: { active_presentation: 'sabiki', active_item_id: selectedRig.id },
    equipment: {
      rod: { item: itemById.get(rodId) },
      line: { item: itemById.get(lineId), remainingM: 1000 },
      reel: { item: itemById.get(reelId) },
      rig: { item: selectedRig },
      bucket: { item: itemById.get('commercial_live_bait_tank_100l') },
    },
    quantities: {},
  });

  assert.equal(setup(medium, 'daiwa_wilderness_644xhrs', 'braid_30lb', 'shimano_saragosa_swa_8000hg'), null);
  assert.match(setup(heavy, 'daiwa_wilderness_644xhrs', 'braid_30lb', 'shimano_saragosa_swa_8000hg').reason, /45.4 kg line/);
  assert.equal(setup(heavy, 'deepwater_research_100kg_rod', 'mono_deepwater_100kg_1000m', 'deepwater_research_100kg_reel'), null);

  const { generateFishLength } = require('../src/engine/sizeEngine');
  const kingThreadfin = saltwaterFish.find((fish) => fish.id === 'king_threadfin');
  const length = generateFishLength(kingThreadfin, { mode: 'sabiki', item: heavy }, () => 0.999999);
  assert.ok(length > 99 && length <= 100, `heavy Sabiki should be able to target a ${length} cm fish`);
});

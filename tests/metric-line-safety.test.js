const test = require('node:test');
const assert = require('node:assert/strict');
const { saltwaterFish } = require('../data/fish');
const { byId } = require('../data/catalog');
const { calculateFight } = require('../src/engine/fightEngine');
const { estimateFishWeight } = require('../src/engine/sizeEngine');
const { validateFishingSetup } = require('../src/engine/fishingEngine');

test('undersized starter outfit cannot land any catalogue fish estimated at 20 kg or more', () => {
  const rod = byId.get('jarvis_walker_small_fry_5ft_combo');
  const line = {
    name: '2.7 kg monofilament',
    breakingStrainKg: 2.722,
    lineType: 'mono',
    remainingM: 100,
  };
  const tested = [];

  for (const species of saltwaterFish) {
    const lengthCm = species.lengthCm.max;
    const estimatedWeightKg = estimateFishWeight(species, lengthCm);
    if (estimatedWeightKg < 20) continue;

    const result = calculateFight({
      species,
      lengthCm,
      rod,
      reel: null,
      line,
      random: () => 0.000001,
    });

    tested.push(species.name);
    assert.equal(result.landed, false, `${species.name} should not be landed on the Small Fry outfit`);
    assert.equal(result.forcedOverload, true, `${species.name} should trigger hard overload failure`);
    assert.ok(result.overloadRatio >= 3, `${species.name} overload ratio should be at least 3x`);
  }

  assert.ok(tested.length >= 10, `Expected a meaningful large-fish audit, only tested ${tested.length}`);
});

test('starter outfit can still land a small yellowtail scad on correctly rated line', () => {
  const species = saltwaterFish.find((fish) => fish.id === 'yellowtail_scad');
  const rod = byId.get('jarvis_walker_small_fry_5ft_combo');
  const result = calculateFight({
    species,
    lengthCm: 20,
    rod,
    reel: null,
    line: { name: '2.7 kg mono', breakingStrainKg: 2.722, lineType: 'mono', remainingM: 100 },
    random: () => 0.999999,
  });

  assert.equal(result.landed, true);
  assert.equal(result.forcedOverload, false);
});

test('fishing setup rejects a line without a valid metric breaking strain', () => {
  const rod = byId.get('handline');
  const result = validateFishingSetup({
    player: { active_presentation: 'bait', active_item_id: 'bread_bait' },
    equipment: {
      rod: { item: rod },
      line: { item: { id: 'broken-line-row', name: 'Unrated line' }, remainingM: 100 },
    },
    quantities: { bread_bait: 1 },
  });

  assert.equal(result.type, 'invalid_setup');
  assert.match(result.reason, /breaking-strain rating in kg/i);
});


test('fight engine fails closed rather than calculating with a missing mainline rating', () => {
  const species = saltwaterFish.find((fish) => fish.id === 'hapuku');
  const rod = byId.get('jarvis_walker_small_fry_5ft_combo');
  assert.throws(() => calculateFight({
    species,
    lengthCm: species.lengthCm.min,
    rod,
    reel: null,
    line: { name: 'Unrated line', lineType: 'mono', remainingM: 100 },
  }), /positive metric mainline breakingStrainKg/i);
});

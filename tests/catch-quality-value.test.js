const test = require('node:test');
const assert = require('node:assert/strict');
const { calculateFishValue, getCatchQuality } = require('../src/engine/valuationEngine');
const { rollUniqueLength, isTrophy } = require('../src/engine/sizeEngine');
const { calculateFishingXp } = require('../src/engine/valuationEngine');
const { rollUniqueCatch, finaliseLandedFish } = require('../src/engine/fishingEngine');

test('regular fish values receive a modest 10 percent market uplift', () => {
  const species = { pricePerKg: 10 };
  assert.equal(calculateFishValue(species, 10, false, false), 110);
});

test('trophy fish earn the same substantial 2.25x premium at any weight', () => {
  const species = { pricePerKg: 10 };
  const smallTrophy = calculateFishValue(species, 2, true, false);
  const largeTrophy = calculateFishValue(species, 20, true, false);
  assert.equal(smallTrophy, 50);
  assert.equal(largeTrophy, 495);
  assert.equal(smallTrophy / calculateFishValue(species, 2, false, false), 2.272727272727273);
  assert.equal(largeTrophy / calculateFishValue(species, 20, false, false), 2.25);
});

test('Unique fish have a stronger 4x premium, without stacking trophy multipliers', () => {
  const species = { pricePerKg: 10 };
  assert.equal(calculateFishValue(species, 10, false, true), 440);
  assert.equal(calculateFishValue(species, 10, true, true), 440);
  assert.equal(getCatchQuality({ isUnique: true, isTrophy: true, isOversized: true }), 'unique');
});

test('Unique sizes always exceed the species maximum and stay within the 15 percent cap', () => {
  const species = { id: 'test_species', rarity: 'common', lengthCm: { min: 10, max: 100 } };
  const smallest = rollUniqueLength(species, () => 0);
  const largest = rollUniqueLength(species, () => 0.999999);

  assert.equal(smallest.isOversized, true);
  assert.equal(largest.isOversized, true);
  assert.ok(smallest.lengthCm > species.lengthCm.max);
  assert.ok(largest.lengthCm > smallest.lengthCm);
  assert.ok(largest.lengthCm <= species.lengthCm.max * 1.15 + 0.1);
  assert.equal(isTrophy(species, species.lengthCm.max), true);
  assert.equal(isTrophy(species, smallest.lengthCm), false);
});

test('catch-quality labels distinguish Unique, Oversized, Trophy and standard catches', () => {
  assert.equal(getCatchQuality({}), 'standard');
  assert.equal(getCatchQuality({ isTrophy: true }), 'trophy');
  assert.equal(getCatchQuality({ isOversized: true }), 'oversized');
  assert.equal(getCatchQuality({ isUnique: true }), 'unique');
});


test('Unique rolls are rarity-scaled and award a separate XP premium', () => {
  assert.equal(rollUniqueCatch({ rarity: 'common' }, () => 0.0006), true);
  assert.equal(rollUniqueCatch({ rarity: 'common' }, () => 0.0008), false);
  assert.equal(rollUniqueCatch({ rarity: 'legendary' }, () => 0.0027), true);
  assert.equal(rollUniqueCatch({ rarity: 'legendary' }, () => 0.0029), false);
  const species = { rarity: 'common' };
  const regularXp = calculateFishingXp(species, 100, false, false);
  const uniqueXp = calculateFishingXp(species, 100, false, true);
  assert.equal(uniqueXp, Math.round(regularXp * 1.75));
});


test('a landed Unique is promoted above the species maximum and is not also a Trophy', () => {
  const species = {
    id: 'test_species',
    name: 'Test Species',
    rarity: 'common',
    lengthCm: { min: 10, max: 100 },
    weightCoefficient: 0.00001,
  };
  const caught = finaliseLandedFish({
    species,
    lengthCm: 100,
    weightKg: 10,
    trophy: true,
    isOversized: false,
  }, () => 0);

  assert.equal(caught.isUnique, true);
  assert.equal(caught.isOversized, true);
  assert.equal(caught.trophy, false);
  assert.equal(caught.catchQuality, 'unique');
  assert.ok(caught.lengthCm > species.lengthCm.max);
  assert.ok(caught.lengthCm <= species.lengthCm.max * 1.15 + 0.1);
  assert.ok(caught.weightKg > 10);
});

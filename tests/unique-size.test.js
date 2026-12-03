const test = require('node:test');
const assert = require('node:assert/strict');
const { rollUniqueLength, isTrophy, estimateFishWeight } = require('../src/engine/sizeEngine');
const { calculateFishingXp, calculateFishValue, getCatchQuality } = require('../src/engine/valuationEngine');

test('a Unique is always larger than the species maximum and cannot also be a Trophy', () => {
  const species = { id: 'test_species', rarity: 'common', lengthCm: { min: 10, max: 100 }, weightCoefficient: 0.00001, pricePerKg: 10 };
  const unique = rollUniqueLength(species, () => 0);

  assert.ok(unique.lengthCm > species.lengthCm.max);
  assert.equal(unique.isOversized, true);
  assert.equal(isTrophy(species, unique.lengthCm), false);
  assert.equal(isTrophy(species, species.lengthCm.max), true);
  assert.equal(getCatchQuality({ isUnique: true, isTrophy: true, isOversized: true }), 'unique');
});

test('Unique size controls its calculated weight and XP, while its payout stays on the Unique multiplier', () => {
  const species = { id: 'test_species', rarity: 'common', lengthCm: { min: 10, max: 100 }, weightCoefficient: 0.00001, pricePerKg: 10 };
  const unique = rollUniqueLength(species, () => 0.999999);
  const normalWeight = estimateFishWeight(species, species.lengthCm.max);
  const uniqueWeight = estimateFishWeight(species, unique.lengthCm);
  const normalXp = calculateFishingXp(species, species.lengthCm.max, true, false);
  const uniqueXp = calculateFishingXp(species, unique.lengthCm, false, true);

  assert.ok(uniqueWeight > normalWeight);
  assert.ok(uniqueXp > normalXp);
  assert.equal(
    calculateFishValue(species, uniqueWeight, false, true),
    Math.round(uniqueWeight * species.pricePerKg * 1.10 * 4),
  );
});

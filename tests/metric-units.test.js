const test = require('node:test');
const assert = require('node:assert/strict');
const { items, groups } = require('../data/catalog');
const { calculateFight } = require('../src/engine/fightEngine');

test('all fishing line and leader strengths are stored in kilograms', () => {
  for (const item of [...groups.line, ...groups.leader]) {
    assert.ok(Number.isFinite(item.breakingStrainKg) && item.breakingStrainKg > 0, `${item.id} must have kg breaking strain`);
    assert.equal('breakingStrainLb' in item, false, `${item.id} must not expose a lb field`);
  }
});

test('all rods expose metric line ratings only', () => {
  for (const rod of groups.rod) {
    assert.ok(Number.isFinite(rod.maxLineKg) && rod.maxLineKg >= 0, `${rod.id} must have maxLineKg`);
    assert.equal('maxLineLb' in rod, false, `${rod.id} must not expose a lb field`);
    assert.equal('minLineLb' in rod, false, `${rod.id} must not expose a lb field`);
  }
});

test('fight engine consumes kilogram strengths directly', () => {
  const species = { lengthCm: { min: 20, max: 100 }, fightStrengthKgAtMax: 5, tags: [] };
  const result = calculateFight({
    species, lengthCm: 100,
    rod: { maxLineKg: 10, system: 'spinning' },
    reel: { maxDragKg: 4 },
    line: { breakingStrainKg: 5, remainingM: 100, lineType: 'mono' },
    random: () => 0.5,
  });
  assert.ok(result.safeCapacityKg > 0 && result.safeCapacityKg < 4);
});

test('lure size and weight fields remain metric', () => {
  for (const lure of groups.lure) {
    if (lure.sizeMm != null) assert.ok(lure.sizeMm > 0, `${lure.id} sizeMm`);
    if (lure.weightG != null) assert.ok(lure.weightG > 0, `${lure.id} weightG`);
  }
});


test('player-facing tackle descriptions use metric measurements', () => {
  const visible = [...groups.rod, ...groups.line, ...groups.leader, ...groups.lure]
    .map((item) => [item.name, item.model, item.description, item.lineRatingText, item.lureRatingText]
      .filter(Boolean).join(' ')).join(' ');
  assert.doesNotMatch(visible, /\bPE\s*\d|\b\d+(?:\.\d+)?\s*(?:lb|lbs|ft|feet|inches|inch|oz|ounces)\b/i);
});

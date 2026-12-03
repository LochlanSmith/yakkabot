const test = require('node:test');
const assert = require('node:assert/strict');
const { groups } = require('../data/catalog');
const { getDerivedLevel, estimateLureWeightG } = require('../data/catalog/progressionLevels');

test('all measured tackle categories have valid normalized level requirements', () => {
  for (const category of ['rod', 'reel', 'line', 'leader', 'lure', 'bucket']) {
    for (const item of groups[category]) {
      assert.ok(Number.isInteger(item.levelReq) && item.levelReq >= 1 && item.levelReq <= 60,
        `${item.id} has invalid levelReq ${item.levelReq}`);
    }
  }
});

test('stronger line classes require the same or higher unlock levels', () => {
  const light = getDerivedLevel({ category: 'line', breakingStrainKg: 2.7 });
  const medium = getDerivedLevel({ category: 'line', breakingStrainKg: 13.6 });
  const heavy = getDerivedLevel({ category: 'line', breakingStrainKg: 60 });
  assert.ok(light < medium && medium < heavy);
});

test('higher reel drag and rod lure ratings increase or preserve unlock level', () => {
  assert.ok(getDerivedLevel({ category: 'reel', maxDragKg: 25 }) > getDerivedLevel({ category: 'reel', maxDragKg: 5 }));
  assert.ok(getDerivedLevel({ category: 'rod', maxLineKg: 20, maxLureWeightG: 300 })
    > getDerivedLevel({ category: 'rod', maxLineKg: 4, maxLureWeightG: 15 }));
});

test('lure unlocks use published weight first and estimated physical size when weight is absent', () => {
  assert.equal(estimateLureWeightG({ weightG: 100, sizeMm: 50 }), 100);
  assert.equal(estimateLureWeightG({ lureStyle: 'trolling_skirt', sizeMm: 400 }), 200);
  assert.ok(getDerivedLevel({ category: 'lure', lureStyle: 'trolling_skirt', sizeMm: 400 })
    > getDerivedLevel({ category: 'lure', weightG: 7 }));
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { charters } = require('../data/charters');
const { saltwaterFish } = require('../data/fish');
const { byId: itemById } = require('../data/catalog');
const { runFishingSimulation } = require('../src/engine/fishingEngine');

const fishIds = new Set(saltwaterFish.map((entry) => entry.id));

test('all seven charter presets reference existing fish and catalogue presentations', () => {
  assert.deepEqual(charters.map((entry) => entry.id), ['estuary', 'coastal', 'reef', 'kingfish', 'tuna', 'shark', 'billfish']);
  for (const charter of charters) {
    assert.ok(charter.iterations >= 16 && charter.iterations <= 20, `${charter.id} needs a worthwhile number of casts`);
    assert.ok(charter.hookChanceMultiplier > 1, `${charter.id} should improve hook reliability`);
    assert.ok(charter.xpMultiplier > 1, `${charter.id} should award bonus XP`);
    assert.equal(Object.prototype.hasOwnProperty.call(charter, 'catchValueMultiplier'), false, 'charters must not alter fish cash value');
    assert.equal(Object.prototype.hasOwnProperty.call(charter, 'levelReq'), false, 'charters must not be level-gated');
    assert.ok(Number.isSafeInteger(charter.fee) && charter.fee > 0);
    assert.ok(charter.fishPool.length > 0);
    assert.ok(charter.fishPool.every((species) => fishIds.has(species.id)), charter.id);
    assert.equal(itemById.get(charter.presentation.item.id), charter.presentation.item);
    assert.ok(charter.equipment.rod.item.id.startsWith('charter_'));
    assert.ok(charter.equipment.reel.item.id.startsWith('charter_'));
  }
});

test('shark charter uses only shark species already present in the fish catalogue', () => {
  const charter = charters.find((entry) => entry.id === 'shark');
  assert.deepEqual(charter.fishPool.map((entry) => entry.id).sort(), [
    'australian_blacktip_shark', 'bronze_whaler', 'gummy_shark', 'port_jackson_shark', 'spotted_wobbegong',
  ]);
});

test('charter engine runs with no regulation profile and never uses the player loadout', () => {
  const charter = charters.find((entry) => entry.id === 'shark');
  const result = runFishingSimulation({
    player: { active_item_id: charter.presentation.item.id, active_presentation: charter.presentation.mode },
    equipment: charter.equipment,
    quantities: { [charter.presentation.item.id]: 10 },
    regulationProfile: 'none',
    dailyRetainedCatches: [],
    fishPool: charter.fishPool,
    biteChanceMultiplier: charter.biteChanceMultiplier,
    random: () => 0.4,
  });
  assert.notEqual(result.type, 'invalid_setup');
  assert.notEqual(result.type, 'out_of_presentation');
});


test('heavy shark and billfish charter rental rods have complete metric line and reel ratings', () => {
  for (const id of ['shark', 'billfish']) {
    const charter = charters.find((entry) => entry.id === id);
    const rod = charter.equipment.rod.item;
    const line = charter.equipment.line.item;
    const reel = charter.equipment.reel.item;
    assert.equal(rod.system, 'overhead', `${id} should use a conventional overhead game rod`);
    assert.equal(reel.system, 'overhead', `${id} should have a matching overhead game reel`);
    assert.equal(line.lineType, 'mono', `${id} should use its specified monofilament class`);
    assert.ok(Number.isFinite(rod.minLineKg) && rod.minLineKg > 0, `${id} rod needs a minimum line rating`);
    assert.ok(Number.isFinite(rod.maxLineKg) && rod.maxLineKg >= rod.minLineKg, `${id} rod needs a maximum line rating`);
    assert.ok(Number.isFinite(line.breakingStrainKg) && line.breakingStrainKg > 0, `${id} line needs a metric breaking strain`);
    assert.ok(Number.isFinite(reel.maxDragKg) && reel.maxDragKg > 0, `${id} reel needs a drag rating`);
    assert.ok(Number.isFinite(reel.maxGameLineKg) && reel.maxGameLineKg >= line.breakingStrainKg, `${id} reel must support its supplied line`);

    const result = runFishingSimulation({
      player: { active_item_id: charter.presentation.item.id, active_presentation: charter.presentation.mode },
      equipment: charter.equipment,
      quantities: { [charter.presentation.item.id]: 10 },
      regulationProfile: 'none',
      dailyRetainedCatches: [],
      fishPool: charter.fishPool,
      biteChanceMultiplier: charter.biteChanceMultiplier,
      random: () => 0.4,
    });
    assert.notEqual(result.type, 'invalid_setup', `${id} charter should pass tackle validation: ${result.reason || ''}`);
    assert.notEqual(result.type, 'out_of_presentation', `${id} charter should have its supplied presentation`);
    if (id === 'billfish') {
      assert.equal(charter.presentation.item.lureStyle, 'trolling_skirt', 'billfish charter should use a suitable offshore trolling lure');
    }
  }
});

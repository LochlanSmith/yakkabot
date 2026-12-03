const test = require('node:test');
const assert = require('node:assert/strict');
const { byId: itemById, groups } = require('../data/catalog');
const { byId: fishById, saltwaterFish } = require('../data/fish');
const EquipmentService = require('../src/services/equipmentService');
const { buildPresentation, validateFishingSetup, runFishingSimulation } = require('../src/engine/fishingEngine');
const { scoreSpecies } = require('../src/engine/biteEngine');
const { generateFishLength } = require('../src/engine/sizeEngine');
const { getSpeciesPresentationBounds } = require('../src/engine/presentationSize');

function makeEquipmentDb({ activeMode = 'lure', activeItemId = 'halco_twisty_20g', bucket = null } = {}) {
  const state = {
    player: { fishing_xp: 100 },
    equipment: { rig: { itemId: 'surf_paternoster' }, ...(bucket ? { bucket: { itemId: bucket } } : {}) },
    active: null,
  };
  return {
    state,
    getPlayer: () => state.player,
    getEquipment: () => state.equipment,
    getItemQuantity: (_guild, _user, id) => ['light_float_rig', 'sabiki_baitcatcher_rig', 'bread_bait', 'halco_twisty_20g'].includes(id) ? 5 : 0,
    getInventory: () => [{ itemId: 'bread_bait', quantity: 5 }],
    swapEquipment: (_guild, _user, slot, itemId) => {
      const previousItemId = state.equipment[slot]?.itemId || null;
      state.equipment[slot] = { itemId };
      return { ok: true, previousItemId };
    },
    setActivePresentation: (_guild, _user, mode, itemId) => {
      state.active = { mode, itemId };
      state.player.active_presentation = mode;
      state.player.active_item_id = itemId;
    },
    getLiveBaitQuantity: () => 1,
    unequipEquipment: (_guild, _user, slot) => {
      const current = state.equipment[slot];
      if (!current) return null;
      state.returned = state.returned || [];
      state.returned.push({ itemId: current.itemId, quantity: 1 });
      delete state.equipment[slot];
      return current.itemId;
    },
  };
}

test('rig catalogue includes a reusable Sabiki baitcatcher', () => {
  const sabiki = groups.rig.find((item) => item.id === 'sabiki_baitcatcher_rig');
  assert.ok(sabiki);
  assert.equal(sabiki.rigType, 'sabiki');
  assert.equal(sabiki.presentation, 'sabiki');
  assert.equal(sabiki.reusable, true);
});


test('Sabiki is available to purchase from the shop rig category', () => {
  const ShopService = require('../src/services/shopService');
  const shop = new ShopService({ listCustomShopItems: () => [] });
  assert.ok(shop.list('guild', 'rig').some((item) => item.id === 'sabiki_baitcatcher_rig'));
});

test('equipping a normal bait rig replaces the active lure presentation with owned bait', () => {
  const db = makeEquipmentDb({ activeMode: 'lure' });
  db.state.player.active_presentation = 'lure';
  db.state.player.active_item_id = 'halco_twisty_20g';
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'rig', 'light_float_rig');

  assert.equal(result.ok, true);
  assert.deepEqual(db.state.active, { mode: 'bait', itemId: 'bread_bait' });
  assert.equal(result.activePresentation.item.id, 'bread_bait');
});


test('equipping a lure automatically unequips a bait rig and returns it to inventory', () => {
  const db = makeEquipmentDb();
  db.state.equipment.rig = { itemId: 'running_sinker_rig' };
  db.state.player.active_presentation = 'bait';
  db.state.player.active_item_id = 'bread_bait';
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'lure', 'halco_twisty_20g');

  assert.equal(result.ok, true);
  assert.equal(db.state.equipment.rig, undefined);
  assert.deepEqual(db.state.returned, [{ itemId: 'running_sinker_rig', quantity: 1 }]);
  assert.deepEqual(db.state.active, { mode: 'lure', itemId: 'halco_twisty_20g' });
});

test('selecting ordinary bait removes an incompatible Sabiki rig and returns it to inventory', () => {
  const db = makeEquipmentDb();
  db.state.equipment.rig = { itemId: 'sabiki_baitcatcher_rig' };
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'bait', 'bread_bait');

  assert.equal(result.ok, true);
  assert.equal(db.state.equipment.rig, undefined);
  assert.deepEqual(db.state.returned, [{ itemId: 'sabiki_baitcatcher_rig', quantity: 1 }]);
  assert.deepEqual(db.state.active, { mode: 'bait', itemId: 'bread_bait' });
});

test('equipping Sabiki switches to its dedicated reusable bait-catching presentation', () => {
  const db = makeEquipmentDb({ bucket: 'small_live_bait_bucket' });
  db.state.player.active_presentation = 'lure';
  db.state.player.active_item_id = 'halco_twisty_20g';
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'rig', 'sabiki_baitcatcher_rig');

  assert.equal(result.ok, true);
  assert.deepEqual(db.state.active, { mode: 'sabiki', itemId: 'sabiki_baitcatcher_rig' });
  assert.equal(result.activePresentation.mode, 'sabiki');
});

test('Sabiki cannot be equipped until a live-bait bucket is equipped', () => {
  const db = makeEquipmentDb();
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'rig', 'sabiki_baitcatcher_rig');
  assert.equal(result.ok, false);
  assert.match(result.reason, /bucket first/i);
});

test('Sabiki presentation resolves to the equipped Sabiki rig', () => {
  const presentation = buildPresentation({ active_presentation: 'sabiki', active_item_id: 'sabiki_baitcatcher_rig' });
  assert.equal(presentation.mode, 'sabiki');
  assert.equal(presentation.item.id, 'sabiki_baitcatcher_rig');
});

test('Sabiki attracts eligible live-bait fish and excludes predators', () => {
  const sabiki = { mode: 'sabiki', item: itemById.get('sabiki_baitcatcher_rig') };
  assert.ok(scoreSpecies(fishById.get('yellowtail_scad'), sabiki) > 0);
  assert.equal(scoreSpecies(fishById.get('dusky_flathead'), sabiki), 0);
});

test('Sabiki length rolls stay inside both species and rig size windows', () => {
  const sabikiRigs = groups.rig.filter((item) => item.rigType === 'sabiki');
  for (const fish of saltwaterFish.filter((entry) => entry.sabikiEligible && entry.sabikiSizeCm)) {
    for (const rig of sabikiRigs) {
      const presentation = { mode: 'sabiki', item: rig };
      const bounds = getSpeciesPresentationBounds(fish, presentation);
      if (!bounds) continue;
      for (const roll of [0, 0.1, 0.5, 0.9, 1]) {
        const length = generateFishLength(fish, presentation, () => roll);
        assert.ok(length >= bounds.min && length <= bounds.max, `${fish.id} on ${rig.id}: ${length} cm outside ${bounds.min}–${bounds.max} cm`);
        assert.ok(length >= fish.sabikiSizeCm.min && length <= fish.sabikiSizeCm.max, `${fish.id}: ${length} cm outside species Sabiki window`);
        assert.ok(length >= rig.sabikiSizeCm.min && length <= rig.sabikiSizeCm.max, `${fish.id}: ${length} cm outside rig size window`);
      }
    }
  }
});

test('Sabiki fishing remains available when the bucket is full so the player can keep the catch', () => {
  const rig = itemById.get('sabiki_baitcatcher_rig');
  const result = validateFishingSetup({
    player: { active_presentation: 'sabiki', active_item_id: rig.id },
    equipment: {
      rod: { item: itemById.get('handline') },
      line: { item: itemById.get('mono_4lb'), remainingM: 100 },
      rig: { item: rig },
      bucket: { item: itemById.get('small_live_bait_bucket') },
    },
    quantities: { __liveBaitCount: 6 },
  });
  assert.equal(result, null);
});

test('a Sabiki cast records an eligible baitfish as a normal catch and does not auto-transfer it', () => {
  const result = runFishingSimulation({
    player: { active_presentation: 'sabiki', active_item_id: 'sabiki_baitcatcher_rig' },
    equipment: {
      rod: { item: itemById.get('handline') },
      line: { item: itemById.get('mono_4lb'), remainingM: 100 },
      rig: { item: itemById.get('sabiki_baitcatcher_rig') },
      bucket: { item: itemById.get('small_live_bait_bucket') },
    },
    quantities: { __liveBaitCount: 0 },
    random: () => 0.5,
    fishPool: saltwaterFish.filter((fish) => fish.sabikiEligible && fish.sabikiSizeCm),
  });

  assert.equal(result.type, 'catch');
  assert.equal(result.presentation.mode, 'sabiki');
  assert.equal(result.liveBaitStored, undefined);
  assert.ok(result.species.sabikiEligible);
  assert.ok(result.lengthCm >= result.species.sabikiSizeCm.min);
  assert.ok(result.lengthCm <= result.species.sabikiSizeCm.max);
});

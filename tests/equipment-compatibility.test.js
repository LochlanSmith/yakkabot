const test = require('node:test');
const assert = require('node:assert/strict');
const EquipmentService = require('../src/services/equipmentService');
const { byId, groups } = require('../data/catalog');
const { validateFishingSetup } = require('../src/engine/fishingEngine');

class MemoryEquipmentDb {
  constructor(equipment = {}) {
    this.equipment = structuredClone(equipment);
    this.inventory = new Set(byId.keys());
    this.unequipCalls = [];
    this.swapCalls = [];
  }

  getPlayer() {
    return { fishing_xp: 1_000_000, active_presentation: 'bait', active_item_id: 'bread_bait' };
  }

  getEquipment() {
    return structuredClone(this.equipment);
  }

  getItemQuantity(_guildId, _userId, itemId) {
    return this.inventory.has(itemId) ? 1 : 0;
  }

  getInventory() {
    return [];
  }

  setActivePresentation() {}

  swapEquipment(_guildId, _userId, slot, itemId, remainingM = null) {
    this.swapCalls.push({ slot, itemId, remainingM });
    this.equipment[slot] = { itemId, remainingM };
    return { ok: true, previousItemId: null };
  }

  unequipEquipment(_guildId, _userId, slot) {
    this.unequipCalls.push(slot);
    const current = this.equipment[slot];
    if (!current) return null;
    delete this.equipment[slot];
    return current.itemId;
  }
}

const serviceFor = (equipment) => {
  const db = new MemoryEquipmentDb(equipment);
  return { db, service: new EquipmentService(db) };
};

test('rod and line can be equipped independently while the other slot is empty', () => {
  const { db, service } = serviceFor({});
  const rod = service.equip('guild', 'player', 'rod', 'daiwa_airdx_702lxs');
  assert.equal(rod.ok, true, rod.reason);
  assert.equal(db.equipment.rod.itemId, 'daiwa_airdx_702lxs');

  const lineOnly = serviceFor({});
  const line = lineOnly.service.equip('guild', 'player', 'line', 'braid_20lb');
  assert.equal(line.ok, true, line.reason);
  assert.equal(lineOnly.db.equipment.line.itemId, 'braid_20lb');
});

test('an incomplete outfit can be assembled, but cannot be used to fish yet', () => {
  const rod = byId.get('daiwa_airdx_702lxs');
  const line = byId.get('mono_6lb');
  const result = validateFishingSetup({
    player: { active_presentation: 'bait', active_item_id: 'bread_bait' },
    equipment: {
      rod: { item: rod },
      line: { item: line, remainingM: 150 },
      rig: { item: byId.get('running_sinker_rig') },
    },
    quantities: { bread_bait: 10 },
  });
  assert.equal(result.type, 'invalid_setup');
  assert.match(result.reason, /requires a reel/i);
});

test('a rod rejects mainline above its rated range without removing existing line', () => {
  const { db, service } = serviceFor({
    line: { itemId: 'braid_20lb', remainingM: 93 },
  });
  const result = service.equip('guild', 'player', 'rod', 'daiwa_airdx_702lxs');
  assert.equal(result.ok, false);
  assert.match(result.reason, /rated for/);
  assert.match(result.reason, /Unequip your current line first/);
  assert.equal(db.equipment.line.itemId, 'braid_20lb');
  assert.equal(db.unequipCalls.length, 0, 'mismatch must not silently return gear to inventory');
  assert.equal(db.swapCalls.length, 0, 'mismatched equipment must not be committed');
});

test('a rod rejects mainline below its rated range as well as line above it', () => {
  const { service } = serviceFor({
    rod: { itemId: 'shimano_tcurve_tiagra_game_15kg_standup' },
  });
  const result = service.equip('guild', 'player', 'line', 'mono_4lb');
  assert.equal(result.ok, false);
  assert.match(result.reason, /rated for 15/);
});

test('clearing a slot is explicit and returns the item; line keeps its remaining metres', () => {
  const { db, service } = serviceFor({
    line: { itemId: 'braid_20lb', remainingM: 47.5 },
  });
  const result = service.equip('guild', 'player', 'line', EquipmentService.UNEQUIP_ITEM_ID);
  assert.equal(result.ok, true);
  assert.equal(result.unequipped, true);
  assert.equal(result.remainingM, 47.5);
  assert.equal(result.item.id, 'braid_20lb');
  assert.equal(db.unequipCalls[0], 'line');
  assert.equal(db.equipment.line, undefined);
});

test('an incompatible reel does not automatically unequip the current rod', () => {
  const { db, service } = serviceFor({
    rod: { itemId: 'shimano_tcurve_tiagra_game_15kg_standup' },
  });
  const result = service.equip('guild', 'player', 'reel', 'shimano_sienna_2500');
  assert.equal(result.ok, false);
  assert.match(result.reason, /overhead lever-drag game reel/);
  assert.equal(db.equipment.rod.itemId, 'shimano_tcurve_tiagra_game_15kg_standup');
  assert.equal(db.unequipCalls.length, 0);
});

test('unequip is not offered as a replacement for consumable presentations', () => {
  assert.equal(EquipmentService.UNEQUIPABLE_SLOTS.has('bait'), false);
  assert.equal(EquipmentService.UNEQUIPABLE_SLOTS.has('lure'), false);
  assert.equal(EquipmentService.UNEQUIPABLE_SLOTS.has('livebait'), false);
});

test('every catalogue rod has a usable line and reel available by its unlock level', () => {
  for (const rod of groups.rod) {
    const min = Number(rod.minLineKg);
    const max = Number(rod.maxLineKg);
    assert.ok(Number.isFinite(min) && min > 0 && Number.isFinite(max) && max >= min,
      `${rod.id} needs a valid minimum and maximum line rating`);

    const usableLines = groups.line.filter((line) => Number(line.breakingStrainKg) >= min
      && Number(line.breakingStrainKg) <= max
      && (line.levelReq || 1) <= (rod.levelReq || 1));
    assert.ok(usableLines.length, `${rod.id} has no line that matches its rating at its unlock level`);

    if (rod.requiresReel) {
      const usableReels = groups.reel.filter((reel) => (reel.system || 'spinning') === (rod.system || 'spinning')
        && (reel.levelReq || 1) <= (rod.levelReq || 1)
        && (rod.system !== 'overhead'
          || (Number(reel.maxDragKg || 0) >= Number(rod.minReelDragKg || 0)
            && Number(reel.maxGameLineKg || 0) >= min)));
      assert.ok(usableReels.length, `${rod.id} has no compatible reel available at its unlock level`);
    }
  }
});

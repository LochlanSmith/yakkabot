const test = require('node:test');
const assert = require('node:assert/strict');
const EquipmentService = require('../src/services/equipmentService');

const HANDLINE_ID = 'handline';
const REEL_ID = 'shimano_sienna_2500';
const SPINNING_ROD_ID = 'daiwa_airdx_702lxs';

function makeDb({ equipment = {}, inventory = {} } = {}) {
  const state = {
    equipment: { ...equipment },
    inventory: { ...inventory },
  };

  return {
    state,
    getPlayer() {
      return { fishing_xp: 1_000_000, active_presentation: 'bait', active_item_id: 'bread_bait' };
    },
    getEquipment() {
      return Object.fromEntries(Object.entries(state.equipment).map(([slot, value]) => [slot, { ...value }]));
    },
    getItemQuantity(_guildId, _userId, itemId) {
      return state.inventory[itemId] || 0;
    },
    unequipEquipment(_guildId, _userId, slot) {
      const equipped = state.equipment[slot];
      if (!equipped) return null;
      delete state.equipment[slot];
      state.inventory[equipped.itemId] = (state.inventory[equipped.itemId] || 0) + 1;
      return equipped.itemId;
    },
    swapEquipment(_guildId, _userId, slot, itemId) {
      if ((state.inventory[itemId] || 0) < 1) return { ok: false, reason: 'You do not own that item.' };
      state.inventory[itemId] -= 1;
      if (state.inventory[itemId] <= 0) delete state.inventory[itemId];
      const previous = state.equipment[slot];
      if (previous) state.inventory[previous.itemId] = (state.inventory[previous.itemId] || 0) + 1;
      state.equipment[slot] = { itemId };
      return { ok: true, previousItemId: previous?.itemId || null };
    },
  };
}

test('equipping a spinning reel automatically returns an equipped handline to inventory', () => {
  const db = makeDb({
    equipment: { rod: { itemId: HANDLINE_ID } },
    inventory: { [REEL_ID]: 1 },
  });
  const service = new EquipmentService(db);

  const result = service.equip('guild', 'player', 'reel', REEL_ID);

  assert.equal(result.ok, true);
  assert.deepEqual(result.unequippedSlots, ['rod']);
  assert.equal(db.state.equipment.rod, undefined);
  assert.equal(db.state.equipment.reel.itemId, REEL_ID);
  assert.equal(db.state.inventory[HANDLINE_ID], 1);
  assert.equal(db.state.inventory[REEL_ID], undefined);
});

test('after the handline is returned, a compatible spinning rod can be equipped', () => {
  const db = makeDb({
    equipment: { rod: { itemId: HANDLINE_ID } },
    inventory: { [REEL_ID]: 1, [SPINNING_ROD_ID]: 1 },
  });
  const service = new EquipmentService(db);

  const reelResult = service.equip('guild', 'player', 'reel', REEL_ID);
  assert.equal(reelResult.ok, true);
  assert.equal(db.state.equipment.rod, undefined);

  const rodResult = service.equip('guild', 'player', 'rod', SPINNING_ROD_ID);
  assert.equal(rodResult.ok, true, rodResult.reason);
  assert.equal(db.state.equipment.rod.itemId, SPINNING_ROD_ID);
  assert.equal(db.state.equipment.reel.itemId, REEL_ID);
});

test('re-selecting an already equipped reel also clears a handline', () => {
  const db = makeDb({
    equipment: {
      rod: { itemId: HANDLINE_ID },
      reel: { itemId: REEL_ID },
    },
  });
  const service = new EquipmentService(db);

  const result = service.equip('guild', 'player', 'reel', REEL_ID);

  assert.equal(result.ok, true);
  assert.equal(result.unchanged, true);
  assert.deepEqual(result.unequippedSlots, ['rod']);
  assert.equal(db.state.equipment.rod, undefined);
  assert.equal(db.state.inventory[HANDLINE_ID], 1);
  assert.equal(db.state.equipment.reel.itemId, REEL_ID);
});

test('failed reel ownership check does not unequip the handline', () => {
  const db = makeDb({ equipment: { rod: { itemId: HANDLINE_ID } } });
  const service = new EquipmentService(db);

  const result = service.equip('guild', 'player', 'reel', REEL_ID);

  assert.equal(result.ok, false);
  assert.equal(db.state.equipment.rod.itemId, HANDLINE_ID);
  assert.equal(db.state.inventory[HANDLINE_ID] || 0, 0);
});

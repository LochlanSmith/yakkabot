const test = require('node:test');
const assert = require('node:assert/strict');
const equipCommand = require('../src/commands/equip');
const { groups } = require('../data/catalog');
const EquipmentService = require('../src/services/equipmentService');

test('/equip exposes a Leader slot and the leader catalogue is populated', () => {
  assert.ok(equipCommand.slots.some((slot) => slot.value === 'leader'));
  assert.ok(groups.leader.length > 0);
  assert.ok(groups.leader.every((leader) => leader.category === 'leader'));
});

test('equipment service accepts leader as an equipable equipment slot', () => {
  const source = EquipmentService.toString();
  assert.match(source, /'rod', 'reel', 'line', 'leader', 'rig', 'bucket'/);
  assert.match(source, /item\.category !== slot/);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const TradeService = require('../src/services/tradeService');
const { parseAssetReference, normalizeAsset } = require('../src/services/tradeService');

test('trade references support ordinary items, retained catches and live-bait specimens', () => {
  assert.deepEqual(parseAssetReference('item:halco_twisty_20g'), { type: 'item', id: 'halco_twisty_20g' });
  assert.deepEqual(parseAssetReference('catch:123'), { type: 'catch', id: 123 });
  assert.deepEqual(parseAssetReference('livebait:456'), { type: 'livebait', id: 456 });
  assert.equal(parseAssetReference('money:100'), null);
  assert.equal(parseAssetReference('catch:0'), null);
});

test('only ordinary inventory items can be traded in stack quantities', () => {
  assert.deepEqual(normalizeAsset({ type: 'item', id: 'running_sinker_rig' }, 3), {
    type: 'item', id: 'running_sinker_rig', quantity: 3,
  });
  assert.equal(normalizeAsset({ type: 'catch', id: 123 }, 2), null);
  assert.equal(normalizeAsset({ type: 'livebait', id: 456 }, 2), null);
  assert.equal(normalizeAsset({ type: 'item', id: 'lure' }, 101), null);
});

test('a player cannot offer the last copy of their currently selected bait or lure', () => {
  const db = {
    getPlayer: (_guild, userId) => ({
      is_busy: 0,
      active_item_id: 'prawn_bait',
      active_presentation: 'bait',
    }),
    getItemQuantity: () => 1,
  };
  const service = new TradeService(db);
  const result = service._validateAsset('guild', 'sender', {
    type: 'item', id: 'prawn_bait', quantity: 1,
  });
  assert.equal(result.ok, false);
  assert.match(result.reason, /last copy/i);
});

test('a spare copy of the active bait can be traded while one remains selected', () => {
  const db = {
    getPlayer: () => ({ active_item_id: 'prawn_bait', active_presentation: 'bait' }),
    getItemQuantity: () => 2,
  };
  const service = new TradeService(db);
  const result = service._validateAsset('guild', 'sender', {
    type: 'item', id: 'prawn_bait', quantity: 1,
  });
  assert.deepEqual(result, { ok: true });
});

test('trade asset lists allow multiple catches, live bait and tackle in one offer', () => {
  const { normalizeAssetList, MAX_ASSETS_PER_SIDE } = require('../src/services/tradeService');
  assert.equal(MAX_ASSETS_PER_SIDE, 8);
  assert.deepEqual(normalizeAssetList([
    'item:running_sinker_rig',
    'catch:123',
    'livebait:456',
    'catch:789',
  ]), [
    { type: 'item', id: 'running_sinker_rig', quantity: 1 },
    { type: 'catch', id: 123, quantity: 1 },
    { type: 'livebait', id: 456, quantity: 1 },
    { type: 'catch', id: 789, quantity: 1 },
  ]);
});

test('duplicate ordinary tackle selections are combined but duplicate individual fish are rejected', () => {
  const { normalizeAssetList } = require('../src/services/tradeService');
  assert.deepEqual(normalizeAssetList([
    'item:running_sinker_rig',
    'item:running_sinker_rig',
  ]), [{ type: 'item', id: 'running_sinker_rig', quantity: 2 }]);
  assert.equal(normalizeAssetList(['catch:123', 'catch:123']), null);
  assert.equal(normalizeAssetList(['livebait:456', 'livebait:456']), null);
});

test('trade asset lists reject more than eight assets and invalid references', () => {
  const { normalizeAssetList } = require('../src/services/tradeService');
  assert.equal(normalizeAssetList(Array.from({ length: 9 }, (_, index) => `catch:${index + 1}`)), null);
  assert.equal(normalizeAssetList(['catch:123', 'invalid:456']), null);
});

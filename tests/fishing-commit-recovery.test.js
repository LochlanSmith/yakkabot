const test = require('node:test');
const assert = require('node:assert/strict');
const FishingService = require('../src/services/fishingService');

const LIVE_BAIT_ROW = {
  id: 101,
  fish_id: 'australian_sardine',
  length_cm: 14.5,
  weight_kg: 0.03,
  caught_at: '2026-11-29T00:00:00.000Z',
};

function makeBaseDb({ mode = 'bait', liveBaitRows = [], quantity = 3, failFirstCommit = true } = {}) {
  let activePresentation = mode;
  let activeItemId = mode === 'livebait' ? 'livebait:auto' : 'bread_bait';
  let storedBait = [...liveBaitRows];
  let inventoryQuantity = quantity;
  let commitCalls = 0;
  const warnings = [];

  const db = {
    commitCalls: () => commitCalls,
    warnings,
    getPlayer() {
      return {
        active_presentation: activePresentation,
        active_item_id: activeItemId,
        fishing_xp: 0,
        last_cast_at: 0,
        balance: 0,
      };
    },
    isBusy: () => false,
    updateUsername() {},
    getEquipment() {
      const equipment = {
        rod: { itemId: 'handline', remainingM: null },
        line: { itemId: 'mono_4lb', remainingM: 100 },
        rig: { itemId: 'running_sinker_rig', remainingM: null },
      };
      if (mode === 'livebait') equipment.bucket = { itemId: 'large_aerated_live_bait_tank', remainingM: null };
      return equipment;
    },
    getInventory() {
      return mode === 'bait' && inventoryQuantity > 0
        ? [{ itemId: 'bread_bait', quantity: inventoryQuantity }]
        : [];
    },
    getLiveBait: () => storedBait.map((row) => ({ ...row })),
    getLiveBaitCount: () => storedBait.length,
    getItemQuantity: (_guildId, _userId, itemId) => itemId === 'bread_bait' ? inventoryQuantity : 0,
    deleteEmptyInventoryItem: () => { inventoryQuantity = 0; },
    getDailyRetainedCatches: () => [],
    getPersonalBest: () => null,
    getServerBest: () => null,
    setActivePresentation(_guildId, _userId, presentation, itemId) {
      activePresentation = presentation;
      activeItemId = itemId;
    },
    commitFishingCast() {
      commitCalls += 1;
      if (failFirstCommit && commitCalls === 1) {
        return { ok: false, reason: 'out_of_presentation', detail: 'simulated stale presentation snapshot' };
      }
      if (mode === 'livebait') storedBait = [];
      if (mode === 'bait') inventoryQuantity = Math.max(0, inventoryQuantity - 1);
      return { ok: true, catchId: null };
    },
  };

  return db;
}

test('a single live-bait cast re-resolves the FIFO specimen and retries if the snapshot is stale', () => {
  const db = makeBaseDb({ mode: 'livebait', liveBaitRows: [LIVE_BAIT_ROW] });
  const service = new FishingService(db);
  const result = service.cast('guild', 'angler', 'Angler', Date.now());

  assert.ok(['no_bite', 'missed_hook', 'line_snapped', 'fish_escaped', 'catch', 'released'].includes(result.type), result.reason || result.type);
  assert.equal(db.commitCalls(), 2, 'the stale first transaction should be retried once');
});

test('a stale bait inventory snapshot retries once instead of reporting another cast used it', () => {
  const db = makeBaseDb({ mode: 'bait', quantity: 3 });
  const service = new FishingService(db);
  const result = service.cast('guild', 'angler', 'Angler', Date.now());

  assert.ok(['no_bite', 'missed_hook', 'line_snapped', 'fish_escaped', 'catch', 'released'].includes(result.type), result.reason || result.type);
  assert.equal(db.commitCalls(), 2);
});

test('an actually depleted bait item produces an accurate out-of-bait message', () => {
  const db = makeBaseDb({ mode: 'bait', quantity: 0, failFirstCommit: false });
  const service = new FishingService(db);
  const result = service.cast('guild', 'angler', 'Angler', Date.now());

  assert.equal(result.type, 'out_of_presentation');
  assert.match(result.reason, /out of bait/i);
  assert.doesNotMatch(result.reason, /another cast/i);
});

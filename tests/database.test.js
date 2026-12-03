const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const FishingDatabase = require('../src/db');

function makeDatabase(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saltwater-bot-'));
  const filename = path.join(directory, 'test.sqlite');
  const db = new FishingDatabase(filename);
  t.after(() => {
    db.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  return db;
}

test('new accounts receive the handline starter setup exactly once', (t) => {
  const db = makeDatabase(t);
  assert.equal(db.createPlayer('guild', 'angler', 'Angler'), true);
  assert.equal(db.createPlayer('guild', 'angler', 'Angler'), false);
  assert.equal(db.getPlayer('guild', 'angler').balance, 0);
  assert.deepEqual(db.getEquipment('guild', 'angler'), {
    rod: { slot: 'rod', itemId: 'handline', remainingM: null },
    line: { slot: 'line', itemId: 'mono_4lb', remainingM: 100 },
    rig: { slot: 'rig', itemId: 'running_sinker_rig', remainingM: null },
  });
  assert.equal(db.getItemQuantity('guild', 'angler', 'bread_bait'), 20);
  assert.equal(db.getItemQuantity('guild', 'angler', 'running_sinker_rig'), 2);
});

test('conditional debits prevent two purchases from spending the same balance', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  db.creditBalance('guild', 'angler', 100, 'test_seed', 'Test balance');
  const first = db.tryDebitBalance('guild', 'angler', 80, 'test_spend', 'First spend');
  const second = db.tryDebitBalance('guild', 'angler', 80, 'test_spend', 'Second spend');
  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(db.getPlayer('guild', 'angler').balance, 20);
});

test('gambling stake and payout are accounted for by the guild treasury', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  db.creditBalance('guild', 'angler', 100, 'test_seed', 'Test balance');
  assert.deepEqual(db.beginGamblingSession('guild', 'angler', 50), { ok: true });
  assert.equal(db.getPlayer('guild', 'angler').balance, 50);
  assert.equal(db.getTreasuryBalance('guild'), 50);
  assert.equal(db.payPlayerFromTreasury('guild', 'angler', 75), true);
  assert.equal(db.getPlayer('guild', 'angler').balance, 125);
  assert.equal(db.getTreasuryBalance('guild'), -25);
  assert.equal(db.getPlayer('guild', 'angler').balance + db.getTreasuryBalance('guild'), 100);
});

test('a busy player cannot commit a fishing cast', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  db.setBusy('guild', 'angler', true, 'blackjack');
  const before = db.getItemQuantity('guild', 'angler', 'bread_bait');
  const result = db.commitFishingCast('guild', 'angler', {
    type: 'no_bite', presentation: { mode: 'bait', item: { id: 'bread_bait' } },
  }, 10000, 0);
  assert.deepEqual(result, { ok: false, reason: 'busy' });
  assert.equal(db.getItemQuantity('guild', 'angler', 'bread_bait'), before);
  assert.equal(db.getPlayer('guild', 'angler').total_casts, 0);
});

test('custom shop stock and purchase debit are committed atomically', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  db.creditBalance('guild', 'angler', 100, 'test_seed', 'Test balance');
  const item = db.addCustomShopItem('guild', 'admin', { name: 'Event Ticket', price: 20, stock: 1 });
  assert.equal(db.buyCustomShopItem('guild', 'angler', item.id, 1).ok, true);
  assert.equal(db.buyCustomShopItem('guild', 'angler', item.id, 1).ok, false);
  assert.equal(db.getItemQuantity('guild', 'angler', `custom_shop_${item.id}`), 1);
  assert.equal(db.getPlayer('guild', 'angler').balance, 80);
});


test('personal bests are ranked by length and survive selling or releasing the fish', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');

  db.saveCatch('guild', 'angler', {
    fishId: 'dusky_flathead', lengthCm: 48.5, weightKg: 1.2, value: 4, xp: 10,
    rarity: 'common', status: 'sold', presentationMode: 'bait',
    presentationItemId: 'prawn_bait', rodItemId: 'handline', reelItemId: null,
  });
  db.saveCatch('guild', 'angler', {
    fishId: 'dusky_flathead', lengthCm: 63.2, weightKg: 2.8, value: 8, xp: 15,
    rarity: 'common', status: 'released', presentationMode: 'lure',
    presentationItemId: 'soft_plastic_70mm', rodItemId: 'td_black_rod', reelItemId: 'stradic_fm_2500hg',
  });
  db.saveCatch('guild', 'angler', {
    fishId: 'yellowfin_bream', lengthCm: 42.0, weightKg: 1.1, value: 3, xp: 8,
    rarity: 'common', status: 'kept',
  });

  const flatheadPb = db.getPersonalBest('guild', 'angler', 'dusky_flathead');
  assert.equal(flatheadPb.length_cm, 63.2);
  assert.equal(flatheadPb.status, 'released');
  assert.equal(flatheadPb.presentation_mode, 'lure');
  assert.equal(flatheadPb.presentation_item_id, 'soft_plastic_70mm');
  assert.equal(flatheadPb.rod_item_id, 'td_black_rod');
  assert.equal(flatheadPb.reel_item_id, 'stradic_fm_2500hg');
  assert.equal(db.getPersonalBest('guild', 'angler').fish_id, 'dusky_flathead');
  assert.equal(db.getPersonalBest('guild', 'angler', 'mangrove_jack'), null);
});

test('charter booking atomically charges the fee, locks activity and records landed fish', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  db.creditBalance('guild', 'angler', 500, 'test_seed', 'Test balance');

  const booking = db.beginCharterSession('guild', 'angler', 150, 'Estuary Charter');
  assert.equal(booking.ok, true);
  assert.equal(db.getPlayer('guild', 'angler').balance, 350);
  assert.equal(db.getPlayer('guild', 'angler').is_busy, 1);
  assert.equal(db.getPlayer('guild', 'angler').busy_reason, 'charter');
  assert.equal(db.beginCharterSession('guild', 'angler', 150, 'Second Charter').reason, 'busy');

  const committed = db.commitCharterCast('guild', 'angler', {
    type: 'catch',
    species: { id: 'dusky_flathead', rarity: 'common' },
    lengthCm: 63.2,
    weightKg: 2.8,
    value: 180,
    xp: 70,
    trophy: true,
    presentation: { mode: 'bait', item: { id: 'prawn_bait' } },
    catchEquipment: { rodId: 'charter_estuary_rod', reelId: 'charter_estuary_reel' },
    caughtLocalDate: '2026-11-29',
  });
  assert.deepEqual(committed, { ok: true });
  const player = db.getPlayer('guild', 'angler');
  assert.equal(player.total_casts, 1);
  assert.equal(player.total_bites, 1);
  assert.equal(player.total_catches, 1);
  assert.equal(player.fishing_xp, 70);

  const pb = db.getPersonalBest('guild', 'angler', 'dusky_flathead');
  assert.equal(pb.length_cm, 63.2);
  assert.equal(pb.rod_item_id, 'charter_estuary_rod');
  assert.equal(pb.reel_item_id, 'charter_estuary_reel');
  assert.equal(db.getItemQuantity('guild', 'angler', 'prawn_bait'), 0);
  assert.equal(db.getKeptCatches('guild', 'angler').length, 1);

  assert.equal(db.finishCharterSession('guild', 'angler'), true);
  assert.equal(db.getPlayer('guild', 'angler').is_busy, 0);
  assert.equal(db.getPlayer('guild', 'angler').balance, 350);
  assert.equal(db.getTransactionHistory('guild', 'angler').some((entry) => entry.entry_type === 'charter_fee' && entry.amount === -150), true);
});

test('charter booking rejects insufficient funds without changing balance or busy state', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  const booking = db.beginCharterSession('guild', 'angler', 500, 'Tuna Charter');
  assert.equal(booking.ok, false);
  assert.equal(booking.reason, 'insufficient_funds');
  assert.equal(db.getPlayer('guild', 'angler').balance, 0);
  assert.equal(db.getPlayer('guild', 'angler').is_busy, 0);
});

test('Sabiki school casts save every fish as one group and can transfer the whole retained group to the bucket', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  db.addItem('guild', 'angler', 'small_live_bait_bucket', 1);
  assert.equal(db.swapEquipment('guild', 'angler', 'bucket', 'small_live_bait_bucket').ok, true);

  const committed = db.commitFishingCast('guild', 'angler', {
    type: 'catch',
    presentation: { mode: 'sabiki', item: { id: 'sabiki_baitcatcher_rig' } },
    caughtLocalDate: '2026-11-30',
    catchEquipment: { rodId: 'handline', rigId: 'sabiki_baitcatcher_rig' },
    xp: 44,
    sabikiCatches: [
      { species: { id: 'yellowtail_scad', rarity: 'common' }, lengthCm: 18, weightKg: 0.12, value: 8, xp: 20, trophy: false, status: 'kept' },
      { species: { id: 'blue_mackerel', rarity: 'common' }, lengthCm: 20, weightKg: 0.18, value: 12, xp: 24, trophy: false, status: 'kept' },
    ],
  }, Date.now(), 0);

  assert.equal(committed.ok, true);
  assert.equal(committed.allCatchIds.length, 2);
  assert.equal(committed.catchIds.length, 2);
  assert.ok(committed.catchGroupId > 0);
  assert.equal(db.getKeptCatchGroup('guild', 'angler', committed.catchGroupId).length, 2);
  assert.equal(db.getPlayer('guild', 'angler').fishing_xp, 44);

  const transferred = db.convertCatchGroupToLiveBait(
    'guild', 'angler', committed.catchGroupId, 'small_live_bait_bucket', 6, 25,
  );
  assert.equal(transferred.ok, true);
  assert.equal(transferred.count, 2);
  assert.equal(db.getLiveBait('guild', 'angler').length, 2);
  assert.equal(db.getKeptCatchGroup('guild', 'angler', committed.catchGroupId).length, 0);
});

test('Sabiki group-to-bucket transfer is all-or-nothing when one fish is too large', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');
  db.addItem('guild', 'angler', 'small_live_bait_bucket', 1);
  db.swapEquipment('guild', 'angler', 'bucket', 'small_live_bait_bucket');
  const committed = db.commitFishingCast('guild', 'angler', {
    type: 'catch',
    presentation: { mode: 'sabiki', item: { id: 'sabiki_baitcatcher_rig' } },
    xp: 30,
    sabikiCatches: [
      { species: { id: 'yellowtail_scad', rarity: 'common' }, lengthCm: 18, weightKg: 0.12, value: 8, xp: 15, status: 'kept' },
      { species: { id: 'blue_mackerel', rarity: 'common' }, lengthCm: 30, weightKg: 0.3, value: 15, xp: 15, status: 'kept' },
    ],
  }, Date.now(), 0);

  const transfer = db.convertCatchGroupToLiveBait(
    'guild', 'angler', committed.catchGroupId, 'small_live_bait_bucket', 6, 25,
  );
  assert.deepEqual(transfer, { ok: false, reason: 'specimen_too_large' });
  assert.equal(db.getLiveBait('guild', 'angler').length, 0);
  assert.equal(db.getKeptCatchGroup('guild', 'angler', committed.catchGroupId).length, 2);
});

test('trade acceptance atomically transfers tackle and retained catches between players', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');
  db.addItem('guild', 'sender', 'halco_twisty_20g', 2);
  const itemOffer = db.createTradeOffer('guild', 'sender', 'recipient', {
    type: 'item', id: 'halco_twisty_20g', quantity: 2,
  });
  assert.equal(db.completeTradeOffer('guild', itemOffer, 'recipient').ok, true);
  assert.equal(db.getItemQuantity('guild', 'sender', 'halco_twisty_20g'), 0);
  assert.equal(db.getItemQuantity('guild', 'recipient', 'halco_twisty_20g'), 2);

  const catchId = db.saveCatch('guild', 'sender', {
    fishId: 'dusky_flathead', lengthCm: 52, weightKg: 1.4, value: 24, xp: 30,
    rarity: 'common', status: 'kept',
  });
  const fishOffer = db.createTradeOffer('guild', 'sender', 'recipient', {
    type: 'catch', id: catchId, quantity: 1,
  });
  assert.equal(db.completeTradeOffer('guild', fishOffer, 'recipient').ok, true);
  assert.equal(db.getKeptCatchById('guild', 'sender', catchId), null);
  assert.equal(db.getKeptCatchById('guild', 'recipient', catchId).fish_id, 'dusky_flathead');
  assert.equal(db.getPersonalBest('guild', 'sender', 'dusky_flathead').id, catchId);
  assert.equal(db.getPersonalBest('guild', 'recipient', 'dusky_flathead'), null);
  assert.equal(db.getServerBest('guild', 'dusky_flathead').username, 'Sender');
});

test('live-bait trades require a suitable recipient tank and move the specimen into that tank', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');
  db.addLiveBait('guild', 'sender', 'yellowtail_scad', 18, 0.12);
  const specimen = db.getLiveBait('guild', 'sender')[0];
  const noTankOffer = db.createTradeOffer('guild', 'sender', 'recipient', {
    type: 'livebait', id: specimen.id, quantity: 1,
  });
  const noTank = db.completeTradeOffer('guild', noTankOffer, 'recipient');
  assert.equal(noTank.ok, false);
  assert.match(noTank.reason, /tank/i);
  assert.equal(db.getLiveBait('guild', 'sender').length, 1);

  db.addItem('guild', 'recipient', 'small_live_bait_bucket', 1);
  db.swapEquipment('guild', 'recipient', 'bucket', 'small_live_bait_bucket');
  const accepted = db.completeTradeOffer('guild', noTankOffer, 'recipient');
  assert.equal(accepted.ok, true);
  assert.equal(db.getLiveBait('guild', 'sender').length, 0);
  assert.equal(db.getLiveBait('guild', 'recipient').length, 1);
  assert.equal(db.getLiveBait('guild', 'recipient')[0].id, specimen.id);
});

test('live-bait trade cannot overfill the recipient tank or bypass the tank level', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');
  db.addLiveBait('guild', 'sender', 'yellowtail_scad', 18, 0.12);
  const specimen = db.getLiveBait('guild', 'sender')[0];

  // A level-1 recipient with a level-6 aerated tank cannot receive live bait.
  db.addItem('guild', 'recipient', 'aerated_live_bait_bucket', 1);
  db.swapEquipment('guild', 'recipient', 'bucket', 'aerated_live_bait_bucket');
  const offer = db.createTradeOffer('guild', 'sender', 'recipient', {
    type: 'livebait', id: specimen.id, quantity: 1,
  });
  const underLevel = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(underLevel.ok, false);
  assert.match(underLevel.reason, /Level 6/i);

  // Equip a valid small bucket, fill it, and ensure no additional specimen moves.
  db.unequipEquipment('guild', 'recipient', 'bucket');
  db.addItem('guild', 'recipient', 'small_live_bait_bucket', 1);
  db.swapEquipment('guild', 'recipient', 'bucket', 'small_live_bait_bucket');
  for (let index = 0; index < 6; index += 1) {
    db.addLiveBait('guild', 'recipient', 'australian_sardine', 15, 0.04);
  }
  const fullTank = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(fullTank.ok, false);
  assert.match(fullTank.reason, /over capacity/i);
  assert.equal(db.getLiveBait('guild', 'sender').length, 1);
  assert.equal(db.getLiveBait('guild', 'recipient').length, 6);
});

test('trade acceptance cannot remove the final copy of the sender active bait presentation', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');
  db.addItem('guild', 'sender', 'prawn_bait', 1);
  db.setActivePresentation('guild', 'sender', 'bait', 'prawn_bait');
  const offer = db.createTradeOffer('guild', 'sender', 'recipient', {
    type: 'item', id: 'prawn_bait', quantity: 1,
  });
  const result = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(result.ok, false);
  assert.match(result.reason, /currently selected/i);
  assert.equal(db.getItemQuantity('guild', 'sender', 'prawn_bait'), 1);
  assert.equal(db.getItemQuantity('guild', 'recipient', 'prawn_bait'), 0);
});

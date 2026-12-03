const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const FishingDatabase = require('../src/db');

function makeDatabase(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saltwater-trade-multi-'));
  const db = new FishingDatabase(path.join(directory, 'test.sqlite'));
  t.after(() => {
    db.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  return db;
}

test('multi-asset trade atomically exchanges tackle, retained catches and live bait into both tanks', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');

  db.addItem('guild', 'sender', 'halco_twisty_20g', 3);

  const senderCatchId = db.saveCatch('guild', 'sender', {
    fishId: 'mangrove_jack', lengthCm: 52, weightKg: 1.4, value: 24, xp: 30,
    rarity: 'common', status: 'kept',
  });
  const recipientCatchId = db.saveCatch('guild', 'recipient', {
    fishId: 'giant_trevally', lengthCm: 71, weightKg: 0.45, value: 14, xp: 20,
    rarity: 'common', status: 'kept',
  });

  db.addLiveBait('guild', 'sender', 'yellowtail_scad', 18, 0.12);
  db.addLiveBait('guild', 'recipient', 'blue_mackerel', 18, 0.15);
  const senderLiveBait = db.getLiveBait('guild', 'sender')[0];
  const recipientLiveBait = db.getLiveBait('guild', 'recipient')[0];
  db.sqlite.prepare(`UPDATE players SET active_presentation = 'livebait', active_item_id = ?
    WHERE guild_id = ? AND user_id = ?`).run(`livebait:${senderLiveBait.fish_id}:${senderLiveBait.id}`, 'guild', 'sender');
  db.sqlite.prepare(`UPDATE players SET active_presentation = 'livebait', active_item_id = ?
    WHERE guild_id = ? AND user_id = ?`).run(`livebait:${recipientLiveBait.fish_id}:${recipientLiveBait.id}`, 'guild', 'recipient');

  for (const userId of ['sender', 'recipient']) {
    db.addItem('guild', userId, 'small_live_bait_bucket', 1);
    db.swapEquipment('guild', userId, 'bucket', 'small_live_bait_bucket');
  }

  const offer = db.createTradeOffer('guild', 'sender', 'recipient', [
    { type: 'item', id: 'halco_twisty_20g', quantity: 2 },
    { type: 'item', id: 'running_sinker_rig', quantity: 1 },
    { type: 'catch', id: senderCatchId, quantity: 1 },
    { type: 'livebait', id: senderLiveBait.id, quantity: 1 },
  ], [
    { type: 'catch', id: recipientCatchId, quantity: 1 },
    { type: 'livebait', id: recipientLiveBait.id, quantity: 1 },
  ]);

  const completed = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(completed.ok, true, completed.reason);

  assert.equal(db.getItemQuantity('guild', 'sender', 'halco_twisty_20g'), 1);
  assert.equal(db.getItemQuantity('guild', 'recipient', 'halco_twisty_20g'), 2);
  assert.equal(db.getItemQuantity('guild', 'sender', 'running_sinker_rig'), 1);
  assert.equal(db.getItemQuantity('guild', 'recipient', 'running_sinker_rig'), 1);

  assert.equal(db.getKeptCatchById('guild', 'sender', senderCatchId), null);
  assert.equal(db.getKeptCatchById('guild', 'recipient', senderCatchId).fish_id, 'mangrove_jack');
  assert.equal(db.getKeptCatchById('guild', 'recipient', recipientCatchId), null);
  assert.equal(db.getKeptCatchById('guild', 'sender', recipientCatchId).fish_id, 'giant_trevally');

  assert.equal(db.getLiveBaitById('guild', 'sender', senderLiveBait.id), null);
  assert.equal(db.getLiveBaitById('guild', 'recipient', senderLiveBait.id).fish_id, 'yellowtail_scad');
  assert.equal(db.getLiveBaitById('guild', 'recipient', recipientLiveBait.id), null);
  assert.equal(db.getLiveBaitById('guild', 'sender', recipientLiveBait.id).fish_id, 'blue_mackerel');
  assert.equal(db.getLiveBait('guild', 'sender').length, 1);
  assert.equal(db.getLiveBait('guild', 'recipient').length, 1);
  assert.equal(db.getPlayer('guild', 'sender').active_item_id, 'livebait:auto');
  assert.equal(db.getPlayer('guild', 'recipient').active_item_id, 'livebait:auto');
});

test('a multi-livebait trade that exceeds recipient capacity moves none of its assets', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');
  db.addItem('guild', 'recipient', 'small_live_bait_bucket', 1);
  db.swapEquipment('guild', 'recipient', 'bucket', 'small_live_bait_bucket');

  db.addLiveBait('guild', 'sender', 'yellowtail_scad', 18, 0.12);
  db.addLiveBait('guild', 'sender', 'yellowtail_scad', 18, 0.12);
  for (let index = 0; index < 6; index += 1) {
    db.addLiveBait('guild', 'recipient', 'australian_sardine', 15, 0.04);
  }
  const [first, second] = db.getLiveBait('guild', 'sender');
  const offer = db.createTradeOffer('guild', 'sender', 'recipient', [
    { type: 'livebait', id: first.id, quantity: 1 },
    { type: 'livebait', id: second.id, quantity: 1 },
  ]);

  const result = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(result.ok, false);
  assert.match(result.reason, /over capacity/i);
  assert.equal(db.getLiveBait('guild', 'sender').length, 2);
  assert.equal(db.getLiveBait('guild', 'recipient').length, 6);
});


test('eligible retained baitfish traded from catch inventory is inserted into the recipient tank', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');
  db.addItem('guild', 'recipient', 'small_live_bait_bucket', 1);
  db.swapEquipment('guild', 'recipient', 'bucket', 'small_live_bait_bucket');

  const scadCatchId = db.saveCatch('guild', 'sender', {
    fishId: 'yellowtail_scad', lengthCm: 18, weightKg: 0.12, value: 5, xp: 10,
    rarity: 'common', status: 'kept',
  });
  const sardineCatchId = db.saveCatch('guild', 'sender', {
    fishId: 'australian_sardine', lengthCm: 15, weightKg: 0.04, value: 2, xp: 5,
    rarity: 'common', status: 'kept',
  });
  const offer = db.createTradeOffer('guild', 'sender', 'recipient', [
    { type: 'catch', id: scadCatchId, quantity: 1 },
    { type: 'catch', id: sardineCatchId, quantity: 1 },
  ]);

  const completed = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(completed.ok, true, completed.reason);
  for (const catchId of [scadCatchId, sardineCatchId]) {
    assert.equal(db.getKeptCatchById('guild', 'sender', catchId), null);
    assert.equal(db.getKeptCatchById('guild', 'recipient', catchId), null);
  }

  const tank = db.getLiveBait('guild', 'recipient');
  assert.equal(tank.length, 2);
  assert.deepEqual(tank.map((entry) => entry.fish_id), ['yellowtail_scad', 'australian_sardine']);
  assert.deepEqual(tank.map((entry) => Number(entry.length_cm)), [18, 15]);
  assert.equal(db.getLiveBait('guild', 'sender').length, 0);
  assert.equal(completed.liveBaitTransfers.length, 2);
  assert.deepEqual(completed.liveBaitTransfers.map((entry) => entry.userId), ['recipient', 'recipient']);
});

test('eligible retained baitfish cannot silently fall back to catch inventory when recipient has no tank', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');

  const catchId = db.saveCatch('guild', 'sender', {
    fishId: 'yellowtail_scad', lengthCm: 18, weightKg: 0.12, value: 5, xp: 10,
    rarity: 'common', status: 'kept',
  });
  const offer = db.createTradeOffer('guild', 'sender', 'recipient', {
    type: 'catch', id: catchId, quantity: 1,
  });

  const rejected = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(rejected.ok, false);
  assert.match(rejected.reason, /tank/i);
  assert.equal(db.getKeptCatchById('guild', 'sender', catchId).fish_id, 'yellowtail_scad');
  assert.equal(db.getLiveBait('guild', 'recipient').length, 0);
});


test('eligible retained baitfish trade respects recipient tank capacity and leaves all catches untouched on rejection', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'sender', 'Sender');
  db.createPlayer('guild', 'recipient', 'Recipient');
  db.addItem('guild', 'recipient', 'small_live_bait_bucket', 1);
  db.swapEquipment('guild', 'recipient', 'bucket', 'small_live_bait_bucket');
  for (let index = 0; index < 6; index += 1) {
    db.addLiveBait('guild', 'recipient', 'australian_sardine', 15, 0.04);
  }

  const catchId = db.saveCatch('guild', 'sender', {
    fishId: 'yellowtail_scad', lengthCm: 18, weightKg: 0.12, value: 5, xp: 10,
    rarity: 'common', status: 'kept',
  });
  const offer = db.createTradeOffer('guild', 'sender', 'recipient', {
    type: 'catch', id: catchId, quantity: 1,
  });

  const rejected = db.completeTradeOffer('guild', offer, 'recipient');
  assert.equal(rejected.ok, false);
  assert.match(rejected.reason, /over capacity/i);
  assert.equal(db.getKeptCatchById('guild', 'sender', catchId).fish_id, 'yellowtail_scad');
  assert.equal(db.getLiveBait('guild', 'recipient').length, 6);
});

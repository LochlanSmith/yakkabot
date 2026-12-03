const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const FishingDatabase = require('../src/db');

function makeDatabase(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'saltwater-charter-'));
  const db = new FishingDatabase(path.join(directory, 'test.sqlite'));
  t.after(() => {
    db.close();
    fs.rmSync(directory, { recursive: true, force: true });
  });
  return db;
}

test('charter database API books atomically, commits catches, and releases the session', (t) => {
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

  assert.equal(committed.ok, true);
  const player = db.getPlayer('guild', 'angler');
  assert.equal(player.total_casts, 1);
  assert.equal(player.total_bites, 1);
  assert.equal(player.total_catches, 1);
  assert.equal(player.fishing_xp, 70);

  const personalBest = db.getPersonalBest('guild', 'angler', 'dusky_flathead');
  assert.equal(personalBest.length_cm, 63.2);
  assert.equal(personalBest.rod_item_id, 'charter_estuary_rod');
  assert.equal(personalBest.reel_item_id, 'charter_estuary_reel');
  assert.equal(db.getKeptCatches('guild', 'angler').length, 1);

  assert.equal(db.finishCharterSession('guild', 'angler'), true);
  assert.equal(db.getPlayer('guild', 'angler').is_busy, 0);
  assert.equal(db.getPlayer('guild', 'angler').balance, 350);
  assert.equal(
    db.getTransactionHistory('guild', 'angler')
      .some((entry) => entry.entry_type === 'charter_fee' && entry.amount === -150),
    true,
  );
});

test('charter booking refuses insufficient funds without locking the player', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');

  const booking = db.beginCharterSession('guild', 'angler', 500, 'Tuna Charter');
  assert.equal(booking.ok, false);
  assert.equal(booking.reason, 'insufficient_funds');
  assert.equal(db.getPlayer('guild', 'angler').balance, 0);
  assert.equal(db.getPlayer('guild', 'angler').is_busy, 0);
});

test('charter database API rejects casts after the session has ended', (t) => {
  const db = makeDatabase(t);
  db.createPlayer('guild', 'angler', 'Angler');

  const result = db.commitCharterCast('guild', 'angler', { type: 'no_bite' });
  assert.deepEqual(result, { ok: false, reason: 'not_in_charter' });
  assert.equal(db.getPlayer('guild', 'angler').total_casts, 0);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const ShopService = require('../src/services/shopService');
const offers = require('../data/catalog/liveBaitForSale');
const { canStoreLiveBait } = require('../src/utils/liveBait');

const player = { fishing_xp: 999999, balance: 50000 };

function makeDb({ bucketId = 'commercial_live_bait_tank_100l', purchaseResult = { ok: true, fishCount: 1, usedUnits: 2, capacityUnits: 180, requiredUnits: 2 } } = {}) {
  const db = {
    listCustomShopItems: () => [],
    getPlayer: () => player,
    getEquipment: () => bucketId ? { bucket: { itemId: bucketId } } : {},
    purchaseLiveBaitSpecimen: (...args) => { db.lastPurchase = args; return purchaseResult; },
    lastPurchase: null,
  };
  return db;
}

test('shop exposes multiple species and individually sized live-bait specimens', () => {
  assert.ok(offers.items.length >= 18);
  const sardineSizes = offers.items.filter((item) => item.fishId === 'australian_sardine').map((item) => item.lengthCm);
  assert.deepEqual(sardineSizes, [15, 22, 27]);
  assert.ok(offers.items.every((item) => item.lengthCm <= 120 && item.price > 0));
});

test('live-bait size pricing matches the requested 20, 40 and 60 cm anchors', () => {
  assert.equal(offers.priceForLiveBaitSize(20), 200);
  assert.equal(offers.priceForLiveBaitSize(40), 800);
  assert.equal(offers.priceForLiveBaitSize(60), 1500);
  assert.equal(offers.priceForLiveBaitSize(95), 5000);

  for (const item of offers.items) {
    assert.equal(item.price, offers.priceForLiveBaitSize(item.lengthCm), `${item.name} price should follow its size`);
  }
});

test('shop includes available 60 cm live-bait specimens and scales larger sizes steeply', () => {
  const sixtyCm = offers.items.filter((item) => item.lengthCm === 60);
  assert.equal(sixtyCm.length, 3);
  assert.ok(sixtyCm.every((item) => item.price === 1500));
  const overSixty = offers.items.filter((item) => item.lengthCm > 60);
  assert.ok(overSixty.length > 0);
  assert.ok(overSixty.every((item) => item.price > 1500));
});

test('live-bait shop listing is available as its own category and in Everything', () => {
  const db = makeDb();
  const shop = new ShopService(db);
  assert.equal(shop.list('guild', 'livebait').length, offers.items.length);
  assert.ok(shop.list('guild', 'all').some((item) => item.category === 'livebait'));
});

test('live-bait purchase is routed to bucket storage and not ordinary tackle inventory', () => {
  const db = makeDb();
  const shop = new ShopService(db);
  const offer = offers.items.find((item) => item.fishId === 'australian_sardine' && item.lengthCm === 15);
  const result = shop.buy('guild', 'user', offer.id, 1);
  assert.equal(result.ok, true);
  assert.equal(result.liveBait.lengthCm, 15);
  assert.equal(db.lastPurchase[2].fishId, 'australian_sardine');
  assert.equal(db.lastPurchase[2].bucketId, 'commercial_live_bait_tank_100l');
});

test('live-bait purchase requires an equipped bucket', () => {
  const db = makeDb({ bucketId: null });
  const shop = new ShopService(db);
  const offer = offers.items[0];
  const result = shop.buy('guild', 'user', offer.id, 1);
  assert.equal(result.ok, false);
  assert.match(result.reason, /equip a live-bait bucket/i);
  assert.equal(db.lastPurchase, null);
});

test('live-bait purchase reports a full bucket without claiming the purchase succeeded', () => {
  const db = makeDb({ purchaseResult: { ok: false, reason: 'bucket_full', requiredUnits: 3, availableUnits: 1 } });
  const shop = new ShopService(db);
  const offer = offers.items.find((item) => item.fishId === 'australian_sardine' && item.lengthCm === 22);
  const result = shop.buy('guild', 'user', offer.id, 1);
  assert.equal(result.ok, false);
  assert.match(result.reason, /3 storage units; only 1 are available/i);
});

test('live-bait purchase blocks an oversized specimen before calling the database', () => {
  const db = makeDb({ bucketId: 'small_live_bait_bucket' });
  const shop = new ShopService(db);
  const offer = offers.items.find((item) => item.fishId === 'australian_sardine' && item.lengthCm === 27);
  const result = shop.buy('guild', 'user', offer.id, 1);
  assert.equal(result.ok, false);
  assert.match(result.reason, /only hold live bait up to 25 cm/i);
  assert.equal(db.lastPurchase, null);
});

test('bucket model rejects oversized specimens and full storage', () => {
  const smallBucket = { capacityUnits: 6, maxBaitLengthCm: 25 };
  assert.equal(canStoreLiveBait(smallBucket, 0, 27), false);
  assert.equal(canStoreLiveBait(smallBucket, 6, 15), false);
  assert.equal(canStoreLiveBait(smallBucket, 5, 15), true);
});

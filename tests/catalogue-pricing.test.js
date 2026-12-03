'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const catalogue = require('../data/catalog');
const {
  getProgressionPrice,
  applyProgressionPricing,
} = require('../data/catalog/progressionPricing');

test('starter equipment through level 4 keeps its existing price', () => {
  for (const level of [1, 2, 3, 4]) {
    assert.equal(getProgressionPrice(420, level), 420);
  }
  assert.equal(getProgressionPrice(0, 1), 0);
  assert.equal(getProgressionPrice(160, 1), 160);
});

test('level 5 to 9 tackle gets a modest increase and a $600 minimum', () => {
  assert.equal(getProgressionPrice(480, 5), 600);
  assert.equal(getProgressionPrice(760, 9), 950);
});

test('level 10 to 14 tackle moves into the intermediate price band', () => {
  assert.equal(getProgressionPrice(1050, 10), 2500);
  assert.equal(getProgressionPrice(3150, 14), 4750);
});

test('level 15 to 19 specialist tackle has a $5,000 minimum', () => {
  assert.equal(getProgressionPrice(1450, 15), 5000);
  assert.equal(getProgressionPrice(3650, 19), 7300);
});

test('level 20 to 24 high-end tackle has a $12,000 minimum', () => {
  assert.equal(getProgressionPrice(3100, 20), 8000);
  assert.equal(getProgressionPrice(6500, 24), 16250);
});

test('level 25 to 29 high-end tackle has a $12,000 minimum', () => {
  assert.equal(getProgressionPrice(5250, 25), 15750);
  assert.equal(getProgressionPrice(8200, 28), 24600);
});

test('endgame tackle prices rise sharply through level 60', () => {
  assert.equal(getProgressionPrice(10000, 30), 35000);
  assert.equal(getProgressionPrice(10000, 40), 40000);
  assert.equal(getProgressionPrice(10000, 45), 50000);
  assert.equal(getProgressionPrice(10000, 50), 90000);
  assert.equal(getProgressionPrice(10000, 55), 150000);
});

test('catalogue contains the expected rod and reel ranges with higher prices applied', () => {
  assert.equal(catalogue.groups.rod.length, 63);
  assert.equal(catalogue.groups.reel.length, 60);

  const kidsCombo = catalogue.byId.get('jarvis_walker_small_fry_5ft_combo');
  const handline = catalogue.byId.get('handline');
  const level28Rod = catalogue.byId.get('truth_oceansprinter_8110');
  const level28Reel = catalogue.byId.get('daiwa_25_saltiga_18000h');
  const endgameRod = catalogue.byId.get('deepwater_research_300kg_rod');

  assert.equal(kidsCombo.price, 160);
  assert.equal(handline.price, 0);
  assert.equal(level28Rod.price, 30000);
  assert.equal(level28Reel.price, 28700);
  assert.ok(endgameRod.levelReq >= 55);
  assert.ok(endgameRod.price >= 150000);
});

test('pricing can be applied to a fresh catalogue without altering other categories', () => {
  const groups = {
    rod: [{ id: 'rod', price: 1000, levelReq: 20 }],
    reel: [{ id: 'reel', price: 1000, levelReq: 25 }],
    bait: [{ id: 'bait', price: 100, levelReq: 25 }],
  };

  applyProgressionPricing(groups);
  assert.equal(groups.rod[0].price, 8000);
  assert.equal(groups.reel[0].price, 12000);
  assert.equal(groups.bait[0].price, 100);
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const liveBait = require('../src/utils/liveBait');

test('live-bait automatic selection helper is exported and callable', () => {
  assert.equal(typeof liveBait.isLiveBaitAutoSelection, 'function');
  assert.equal(liveBait.isLiveBaitAutoSelection('livebait:auto'), true);
  assert.equal(liveBait.isLiveBaitAutoSelection('livebait:garfish:42'), false);
  assert.equal(liveBait.isLivebaitAutoSelection('livebait:auto'), true);
});

test('live-bait FIFO selects the oldest stored specimen first', () => {
  const rows = [
    { id: 9, fish_id: 'mullet' },
    { id: 2, fish_id: 'garfish' },
    { id: 5, fish_id: 'yellowtail_scad' },
  ];
  assert.equal(liveBait.getOldestLiveBait(rows).id, 2);
});

test('live-bait explicit selection parses the optional stored specimen id', () => {
  assert.deepEqual(liveBait.parseLiveBaitSelection('livebait:garfish:42'), {
    fishId: 'garfish',
    recordId: 42,
  });
  assert.deepEqual(liveBait.parseLiveBaitSelection('livebait:mullet'), {
    fishId: 'mullet',
    recordId: null,
  });
  assert.equal(liveBait.parseLiveBaitSelection('livebait:auto'), null);
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildLiveBaitEquipChoices } = require('../src/utils/liveBaitEquipChoices');
const fishById = new Map([
  ['garfish', { id: 'garfish', name: 'Garfish' }],
  ['yellowtail_scad', { id: 'yellowtail_scad', name: 'Yellowtail Scad' }],
]);

const stored = [
  { id: 12, fish_id: 'yellowtail_scad', length_cm: 18, weight_kg: 0.08 },
  { id: 5, fish_id: 'garfish', length_cm: 32, weight_kg: 0.18 },
];

test('automatic oldest-first option is always first and uses the canonical ID', () => {
  const choices = buildLiveBaitEquipChoices(stored, fishById, '');
  assert.equal(choices[0].value, 'livebait:auto');
  assert.match(choices[0].name, /oldest stored fish first/i);
});

test('individual live-bait options are sorted oldest first and identify stored row IDs', () => {
  const choices = buildLiveBaitEquipChoices(stored, fishById, '');
  assert.equal(choices[1].value, 'livebait:garfish:5');
  assert.equal(choices[2].value, 'livebait:yellowtail_scad:12');
});

test('live-bait autocomplete stays within Discord choice limits and filters species', () => {
  const choices = buildLiveBaitEquipChoices(stored, fishById, 'garfish');
  assert.equal(choices.length, 2);
  assert.equal(choices[0].value, 'livebait:auto');
  assert.equal(choices[1].value, 'livebait:garfish:5');
  assert.ok(choices.every((choice) => choice.name.length <= 100));
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { byId: fishById, saltwaterFish } = require('../data/fish');
const { byId: itemById, groups: catalogueGroups } = require('../data/catalog');
const { scoreSpecies, calculateBiteChance } = require('../src/engine/biteEngine');
const { generateFishLength } = require('../src/engine/sizeEngine');
const { calculateFight } = require('../src/engine/fightEngine');

test('all configured live-bait prey are real catalogue species and explicitly catchable as baitfish', () => {
  for (const predator of saltwaterFish) {
    for (const preyId of Object.keys(predator.liveBaitPreferences || {})) {
      const prey = fishById.get(preyId);
      assert.ok(prey, `${predator.id} refers to missing live bait ${preyId}`);
      assert.equal(prey.isLiveBaitFish, true, `${preyId} must be eligible live bait`);
      assert.ok(prey.liveBaitSizeCm.max > prey.liveBaitSizeCm.min, preyId);
    }
  }
});

test('live-bait species preferences influence predator selection', () => {
  const kingfish = fishById.get('yellowtail_kingfish');
  const preferred = { mode: 'livebait', item: { liveBaitFish: fishById.get('yellowtail_scad') } };
  const nonPreferred = { mode: 'livebait', item: { liveBaitFish: fishById.get('eastern_sea_garfish') } };
  assert.ok(scoreSpecies(kingfish, preferred) > scoreSpecies(kingfish, nonPreferred));
});

test('rig preferences change species attraction for otherwise identical bait', () => {
  const bream = fishById.get('yellowfin_bream');
  const presentation = { mode: 'bait', item: itemById.get('bread_bait') };
  assert.ok(scoreSpecies(bream, presentation, itemById.get('light_float_rig'))
    > scoreSpecies(bream, presentation, itemById.get('surf_paternoster')));
});

test('small cut bait imposes a genuine maximum target length', () => {
  const flathead = fishById.get('dusky_flathead');
  const length = generateFishLength(flathead, { mode: 'bait', item: itemById.get('small_cut_bait') }, () => 1);
  assert.ok(length <= 48);
});

test('mono and braid have different bait bite behaviour', () => {
  const presentation = { mode: 'bait', item: itemById.get('bread_bait') };
  const rig = itemById.get('running_sinker_rig');
  const mono = calculateBiteChance({ presentation, rig, line: itemById.get('mono_10lb') });
  const braid = calculateBiteChance({ presentation, rig, line: itemById.get('braid_10lb') });
  assert.ok(mono > braid);
});

test('wire leader materially reduces tooth-cut risk compared with no leader', () => {
  const species = { lengthCm: { min: 20, max: 100 }, fightStrengthKgAtMax: 4, tags: ['toothy'] };
  const common = {
    species, lengthCm: 50, rod: { system: 'spinning', maxLineKg: 22.68 }, reel: { maxDragKg: 10 },
    line: { breakingStrainKg: 13.608, remainingM: 100, lineType: 'mono' }, random: () => 0.5,
  };
  const noLeader = calculateFight(common);
  const wireLeader = calculateFight({ ...common, leader: itemById.get('leader_wire_40lb') });
  assert.ok(wireLeader.breakChance < noLeader.breakChance);
});

test('Jarvis Walker Small Fry combo has an integrated size-200 reel and is an early unlock', () => {
  const combo = itemById.get('jarvis_walker_small_fry_5ft_combo');
  assert.ok(combo);
  assert.equal(combo.bundledReelSize, 200);
  assert.equal(combo.requiresReel, false);
  assert.equal(combo.levelReq, 2, 'derived unlock level follows its 2–4 kg line class');
  assert.equal(catalogueGroups.rod[1].id, 'jarvis_walker_small_fry_5ft_combo', 'kids combo should be the first rod progression after the handline');
});

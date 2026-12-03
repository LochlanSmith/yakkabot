const test = require('node:test');
const assert = require('node:assert/strict');

const { saltwaterFish } = require('../data/fish');
const { getLiveBaitEligibleRangeCm } = require('../src/utils/liveBait');
const { groups } = require('../data/catalog');
const tackledex = require('../src/commands/tackledex');

 test('/tackledex lists all catalogue baits, lures, rigs and live bait', () => {
  const all = tackledex.getItems('all');
  assert.equal(all.length, groups.bait.length + groups.lure.length + groups.rig.length + saltwaterFish.filter((fish) => getLiveBaitEligibleRangeCm(fish)).length);
  assert.ok(tackledex.buildDirectoryEmbed('all', 1).data.description.length > 0);
  assert.equal(tackledex.data.name, 'tackledex');
  assert.ok(tackledex.kindChoices.some((choice) => choice.value === 'rig'));
});

test('/tackledex ranks fish for an individual lure using fishing-engine scores', () => {
  const lure = groups.lure.find((item) => item.lureStyle === 'metal_slice');
  const targets = tackledex.getTargets('lure', lure, 12);
  assert.ok(targets.length > 0);
  for (let i = 1; i < targets.length; i += 1) {
    assert.ok(targets[i - 1].score >= targets[i].score);
  }
});

test('/tackledex squid-jig lookup only returns squid and respects jig size', () => {
  const tinyJig = groups.lure.find((item) => item.id === 'australian_squid_jig_micro_1_5');
  const giantJig = groups.lure.find((item) => item.id === 'australian_squid_jig_giant_7_0');
  assert.ok(tinyJig && giantJig);
  const tinyTargets = tackledex.getTargets('lure', tinyJig, 100);
  const giantTargets = tackledex.getTargets('lure', giantJig, 100);
  assert.ok(tinyTargets.length > 0);
  assert.ok(giantTargets.length > 0);
  assert.ok(tinyTargets.every(({ fish }) => fish.tags.includes('squid')));
  assert.ok(giantTargets.every(({ fish }) => fish.tags.includes('squid')));
  assert.ok(tinyTargets.some(({ fish }) => fish.id === 'luminous_bay_squid'));
  assert.ok(giantTargets.some(({ fish }) => fish.id === 'giant_squid'));
});

test('/tackledex inverse search returns eligible targets for bait and filters by type', () => {
  const bread = groups.bait.find((item) => item.baitType === 'bread');
  const targets = tackledex.getTargets('bait', bread, 10);
  assert.ok(targets.length > 0);
  assert.ok(targets.every(({ score }) => score > 0));
  assert.equal(tackledex.findItem(`bait:${bread.id}`).item.id, bread.id);
  assert.equal(tackledex.getItems('bait').every(({ kind }) => kind === 'bait'), true);
  assert.equal(tackledex.getItems('lure').every(({ kind }) => kind === 'lure'), true);
  assert.equal(tackledex.getItems('rig').every(({ kind }) => kind === 'rig'), true);
  assert.ok(tackledex.getItems('livebait').length >= 50);
  assert.equal(tackledex.getItems('livebait').every(({ kind }) => kind === 'livebait'), true);
});

 test('curated squid species are reachable by the reverse lure dex', () => {
  const squid = saltwaterFish.filter((fish) => fish.tags.includes('squid'));
  assert.equal(squid.length, 16);
  assert.ok(squid.some((fish) => fish.id === 'colossal_squid'));
  assert.ok(squid.some((fish) => fish.id === 'giant_squid'));
  assert.ok(squid.some((fish) => fish.id === 'southern_calamari'));
});

test('/tackledex ranks predators for live-bait fish and honours the selected size', () => {
  const seaMullet = saltwaterFish.find((fish) => fish.id === 'sea_mullet');
  assert.ok(seaMullet?.isLiveBaitFish);
  assert.equal(tackledex.findItem('livebait:sea_mullet').item.id, 'sea_mullet');

  const medium = tackledex.getTargets('livebait', seaMullet, 50, 35);
  const giant = tackledex.getTargets('livebait', seaMullet, 50, 60);
  assert.ok(medium.some(({ fish }) => fish.id === 'sailfish'));
  assert.ok(medium.some(({ fish }) => fish.id === 'yellowfin_tuna'));
  assert.ok(giant.some(({ fish }) => fish.id === 'bronze_whaler'));
  assert.ok(giant.some(({ fish }) => fish.id === 'black_marlin'));
  assert.equal(giant.some(({ fish }) => fish.id === 'sailfish'), false);
  assert.equal(giant.some(({ fish }) => fish.id === 'swordfish'), false);
});

test('/tackledex lists rigs and resolves them through item autocomplete values', () => {
  assert.ok(groups.rig.length >= 4);
  const rigs = tackledex.getItems('rig');
  assert.equal(rigs.length, groups.rig.length);
  assert.ok(rigs.every(({ kind }) => kind === 'rig'));
  const runningSinker = groups.rig.find((rig) => rig.rigType === 'running_sinker');
  assert.ok(runningSinker);
  assert.equal(tackledex.findItem(`rig:${runningSinker.id}`).item.id, runningSinker.id);
  assert.ok(tackledex.buildDirectoryEmbed('rig', 1).data.description.length > 0);
});

test('/tackledex ranks suitable fish for rigs using their configured rig preferences', () => {
  const floatRig = groups.rig.find((rig) => rig.rigType === 'float');
  const paternoster = groups.rig.find((rig) => rig.rigType === 'paternoster');
  assert.ok(floatRig && paternoster);

  const floatTargets = tackledex.getTargets('rig', floatRig, 100);
  const paternosterTargets = tackledex.getTargets('rig', paternoster, 100);
  assert.ok(floatTargets.length > 0);
  assert.ok(paternosterTargets.length > 0);
  assert.ok(floatTargets.some(({ fish }) => fish.rigPreferences?.float > 1.5));
  assert.ok(paternosterTargets.some(({ fish }) => fish.rigPreferences?.paternoster >= 1.5));

  for (const targets of [floatTargets, paternosterTargets]) {
    for (let i = 1; i < targets.length; i += 1) {
      assert.ok(targets[i - 1].score >= targets[i].score);
    }
  }
});

test('/tackledex Sabiki rig only lists eligible small baitfish', () => {
  const sabiki = groups.rig.find((rig) => rig.rigType === 'sabiki');
  if (!sabiki) return; // Older rig catalogues without Sabiki remain compatible.
  const targets = tackledex.getTargets('rig', sabiki, 100);
  assert.ok(targets.length > 0);
  assert.ok(targets.every(({ fish }) => fish.sabikiEligible === true));
});

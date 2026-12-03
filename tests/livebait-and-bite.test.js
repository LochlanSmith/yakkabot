const test = require('node:test');
const assert = require('node:assert/strict');
const { saltwaterFish, byId: fishById } = require('../data/fish');
const { byId: itemById } = require('../data/catalog');
const { liveBaitStorageUnits, canStoreLiveBait, isLiveBaitEligible } = require('../src/utils/liveBait');
const { scoreSpecies } = require('../src/engine/biteEngine');
const { scoreLurePreference } = require('../src/engine/lurePreferenceEngine');
const { runFishingSimulation } = require('../src/engine/fishingEngine');
const { calculateFight } = require('../src/engine/fightEngine');
const { getRecommendedLiveBaits, buildSpeciesEmbed } = require('../src/commands/fishdex');

test('larger live-bait fish consume more bucket storage and need a larger tank', () => {
  assert.equal(liveBaitStorageUnits(18), 1);
  assert.equal(liveBaitStorageUnits(30), 2);
  assert.equal(liveBaitStorageUnits(31), 2);
  assert.equal(liveBaitStorageUnits(50), 3);
  assert.equal(liveBaitStorageUnits(70), 5);
  assert.equal(liveBaitStorageUnits(90), 8);
  assert.equal(liveBaitStorageUnits(110), 12);
  assert.equal(liveBaitStorageUnits(130), Infinity);

  const smallBucket = itemById.get('small_live_bait_bucket');
  const offshoreTank = itemById.get('offshore_live_bait_tank_60l');
  const commercialTank = itemById.get('commercial_live_bait_tank_100l');
  assert.equal(canStoreLiveBait(smallBucket, 0, 24), true);
  assert.equal(canStoreLiveBait(smallBucket, 0, 30), false);
  assert.equal(canStoreLiveBait(offshoreTank, 0, 85), true);
  assert.equal(canStoreLiveBait(offshoreTank, 0, 95), false);
  assert.equal(canStoreLiveBait(commercialTank, 0, 110), true);
});

test('additional medium and large fish can be retained as live bait within size limits', () => {
  assert.equal(isLiveBaitEligible(fishById.get('yellowfin_bream'), 30), true);
  assert.equal(isLiveBaitEligible(fishById.get('luderick'), 40), true);
  assert.equal(isLiveBaitEligible(fishById.get('mulloway'), 80), true);
  assert.equal(isLiveBaitEligible(fishById.get('mulloway'), 110), true);
  assert.equal(isLiveBaitEligible(fishById.get('yellowfin_bream'), 50), true);
  assert.equal(isLiveBaitEligible(fishById.get('yellowfin_bream'), 56), false);
});

test('bronze whaler prefers appropriately large live bait over undersized bait', () => {
  const shark = fishById.get('bronze_whaler');
  const mullet = fishById.get('sea_mullet');
  const small = scoreSpecies(shark, {
    mode: 'livebait',
    item: { liveBaitFish: mullet, liveBaitSpecimen: { lengthCm: 25 } },
  });
  const large = scoreSpecies(shark, {
    mode: 'livebait',
    item: { liveBaitFish: mullet, liveBaitSpecimen: { lengthCm: 65 } },
  });
  assert.ok(large > small * 2, `expected large bait score ${large} to exceed small bait score ${small}`);
});

test('swordfish favours smaller live bait over oversized offerings', () => {
  const swordfish = fishById.get('swordfish');
  const bonito = fishById.get('australian_bonito');
  const smaller = scoreSpecies(swordfish, {
    mode: 'livebait',
    item: { liveBaitFish: bonito, liveBaitSpecimen: { lengthCm: 30 } },
  });
  const oversized = scoreSpecies(swordfish, {
    mode: 'livebait',
    item: { liveBaitFish: bonito, liveBaitSpecimen: { lengthCm: 65 } },
  });
  assert.ok(smaller > oversized * 2, `expected smaller bait score ${smaller} to exceed oversized bait score ${oversized}`);
});

test('Sabiki catches remain retained catches until the player chooses what to do', () => {
  const rolls = [0, 0, 0, 0.5, 0.5, 0.99, 0.99];
  const result = runFishingSimulation({
    player: { active_presentation: 'sabiki', active_item_id: 'sabiki_baitcatcher_rig' },
    equipment: {
      rod: { item: itemById.get('handline') },
      line: { item: itemById.get('mono_4lb'), remainingM: 100 },
      rig: { item: itemById.get('sabiki_baitcatcher_rig') },
      bucket: { item: itemById.get('small_live_bait_bucket') },
    },
    quantities: {},
    fishPool: [fishById.get('yellowtail_scad')],
    random: () => rolls.shift() ?? 0.99,
  });
  assert.equal(result.type, 'catch');
  assert.ok(result.lengthCm >= fishById.get('yellowtail_scad').sabikiSizeCm.min);
  assert.ok(result.lengthCm <= fishById.get('yellowtail_scad').sabikiSizeCm.max);
});

test('squid jigs strongly favour squid and never select finfish', () => {
  const jig = itemById.get('shimano_sephia_clinch_flash_boost_3_0');
  const calamari = fishById.get('southern_calamari');
  const bream = fishById.get('yellowfin_bream');
  assert.equal(scoreLurePreference(bream, jig), 0);
  assert.ok(scoreLurePreference(calamari, jig) > 1);
  assert.ok(scoreSpecies(calamari, { mode: 'lure', item: jig }) > 0);
  assert.equal(scoreSpecies(bream, { mode: 'lure', item: jig }), 0);
});

test('small baitfish no longer receive false tooth-cut risk or overload starter line', () => {
  const herring = fishById.get('australian_herring');
  const result = calculateFight({
    species: herring,
    lengthCm: 20,
    rod: itemById.get('handline'),
    reel: null,
    line: { ...itemById.get('mono_4lb'), remainingM: 100 },
    random: (() => { const values = [0.5, 0.99, 0.99]; return () => values.shift() ?? 0.99; })(),
  });
  assert.equal(herring.tags.includes('toothy'), false);
  assert.ok(result.overloadRatio < 1);
  assert.ok(result.breakChance < 0.01);
  assert.equal(result.landed, true);
});

test('large powerful fish can still overload an undersized starter outfit', () => {
  const giant = fishById.get('giant_trevally');
  const result = calculateFight({
    species: giant,
    lengthCm: giant.lengthCm.max,
    rod: itemById.get('handline'),
    reel: null,
    line: { ...itemById.get('mono_4lb'), remainingM: 100 },
    random: (() => { const values = [0.5, 0.5, 0.5]; return () => values.shift() ?? 0.5; })(),
  });
  assert.equal(result.lineSnapped, true);
  assert.equal(result.breakCause, 'overload');
});

test('every current fish and squid with a catch range overlapping the largest tank can be transferred', () => {
  const eligible = saltwaterFish.filter((fish) => isLiveBaitEligible(fish, Math.min(fish.lengthCm.max, 120)));
  assert.equal(eligible.length, saltwaterFish.length);
  for (const fish of eligible) {
    assert.ok(isLiveBaitEligible(fish, fish.lengthCm.min), fish.id);
    assert.ok(isLiveBaitEligible(fish, Math.min(fish.lengthCm.max, 120)), fish.id);
  }
});


test('Australian squid can take suitable small live bait and Fishdex lists their prey', () => {
  const squid = fishById.get('southern_calamari');
  const anchovy = fishById.get('australian_anchovy');
  const score = scoreSpecies(squid, {
    mode: 'livebait',
    item: { liveBaitFish: anchovy, liveBaitSpecimen: { lengthCm: 12, weightKg: 0.02 } },
  });
  assert.ok(score > 0, 'southern calamari should be able to take small live forage fish');
  const recommendations = getRecommendedLiveBaits(squid, 10);
  assert.ok(recommendations.some((line) => line.includes('Australian Anchovy')));
  const embed = buildSpeciesEmbed(squid);
  assert.match(embed.data.description, /Live-bait preferences \(predator\)/);
  assert.match(embed.data.description, /Australian Anchovy/);
});

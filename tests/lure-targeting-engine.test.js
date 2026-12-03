const test = require('node:test');
const assert = require('node:assert/strict');
const { saltwaterFish, byId: fishById } = require('../data/fish');
const { byId: itemById } = require('../data/catalog');
const {
  LURE_STYLE_TARGET_PROFILES,
  scoreLurePreference,
} = require('../src/engine/lurePreferenceEngine');
const { getTargetRarityMultiplier, rollBite, scoreSpecies } = require('../src/engine/biteEngine');
const { canSpeciesTakePresentation, getMinimumTargetLengthCm } = require('../src/engine/presentationSize');
const { validateFishingSetup } = require('../src/engine/fishingEngine');

test('every catalogue lure has an explicit, non-empty and bounded target pool', () => {
  const lures = require('../data/catalog/lures');
  const knownIds = new Set(saltwaterFish.map((species) => species.id));
  for (const lure of lures) {
    assert.ok(LURE_STYLE_TARGET_PROFILES[lure.lureStyle], `${lure.id} has no target profile for ${lure.lureStyle}`);
    assert.ok(Array.isArray(lure.targetSpeciesIds) && lure.targetSpeciesIds.length > 0, `${lure.id} needs explicit targets`);
    assert.ok(lure.targetSpeciesIds.length <= 32, `${lure.id} target list is too broad (${lure.targetSpeciesIds.length})`);
    assert.ok(lure.targetSpeciesIds.every((id) => knownIds.has(id)), `${lure.id} contains an unknown target species`);
    const eligible = saltwaterFish.filter((species) => scoreLurePreference(species, lure) > 0);
    assert.ok(eligible.length > 0, `${lure.id} should have at least one eligible target`);
    assert.ok(eligible.length <= 32, `${lure.id} has too many eligible targets (${eligible.length})`);
    assert.ok(eligible.every((species) => lure.targetSpeciesIds.includes(species.id)), `${lure.id} allowed a fish outside its target list`);
  }
});

test('large trolling lures exclude small fish instead of catching juvenile bycatch', () => {
  const lure = itemById.get('pakula_paua_warlord_jet');
  const presentation = { mode: 'lure', item: lure };
  const bream = fishById.get('yellowfin_bream');
  const anchovy = fishById.get('australian_anchovy');

  assert.ok(getMinimumTargetLengthCm(presentation) >= 169);
  assert.equal(canSpeciesTakePresentation(bream, presentation), false);
  assert.equal(canSpeciesTakePresentation(anchovy, presentation), false);
  assert.equal(scoreLurePreference(bream, lure), 0);
  assert.equal(scoreLurePreference(anchovy, lure), 0);
});

test('trolling skirts target game fish rather than every fish with a generic lure preference', () => {
  const lure = itemById.get('pakula_paua_warlord_jet');
  const targets = saltwaterFish.filter((species) => scoreLurePreference(species, lure) > 0);
  assert.ok(targets.length <= 12, `expected a specialist trolling pool, got ${targets.length}`);
  assert.ok(targets.some((species) => species.id === 'black_marlin'));
  assert.ok(targets.some((species) => species.id === 'swordfish'));
  assert.ok(targets.every((species) => ['tuna', 'marlin'].some((profile) => species.tags.includes(profile))));
});

test('deep-sea squid jig targets only Giant Squid and Colossal Squid, never finfish or smaller squid bycatch', () => {
  const lure = itemById.get('australian_squid_jig_deepsea_6_0');
  const targets = saltwaterFish.filter((species) => scoreSpecies(species, { mode: 'lure', item: lure }) > 0);
  assert.deepEqual(
    targets.map((species) => species.id).sort(),
    ['colossal_squid', 'giant_squid'],
  );
  assert.ok(targets.every((species) => species.tags.includes('squid')));
});

test('giant deepwater squid jigs target only Giant Squid and Colossal Squid', () => {
  const lure = itemById.get('australian_squid_jig_giant_7_0');
  const targets = saltwaterFish.filter((species) => scoreLurePreference(species, lure) > 0);
  assert.deepEqual(targets.map((species) => species.id).sort(), ['colossal_squid', 'giant_squid']);
  const colossal = fishById.get('colossal_squid');
  const giant = fishById.get('giant_squid');
  assert.ok(scoreLurePreference(colossal, lure) > 0);
  assert.ok(scoreLurePreference(giant, lure) > 0);
  assert.ok(scoreLurePreference(colossal, lure) > 0);
  assert.ok(
    scoreLurePreference(colossal, lure) < scoreLurePreference(giant, lure),
    'Colossal Squid should remain rarer than Giant Squid even on the specialist jig',
  );
});


test('deepwater squid jigs unlock with compatible specialist tackle', () => {
  const deepsea = itemById.get('australian_squid_jig_deepsea_6_0');
  const giant = itemById.get('australian_squid_jig_giant_7_0');
  const rods = require('../data/catalog/rods');
  const reels = require('../data/catalog/reels');
  const lines = require('../data/catalog/lines');
  const deepseaRod = rods.find((item) => item.id === 'deepwater_research_100kg_rod');
  const deepseaReel = reels.find((item) => item.id === 'deepwater_research_100kg_reel');
  const deepseaLine = lines.find((item) => item.id === 'mono_deepwater_100kg_1000m');
  const giantRod = rods.find((item) => item.id === 'deepwater_research_300kg_rod');
  const giantReel = reels.find((item) => item.id === 'deepwater_research_300kg_reel');
  const giantLine = lines.find((item) => item.id === 'mono_deepwater_300kg_1200m');

  assert.equal(deepsea.levelReq, 48);
  assert.equal(deepseaRod.levelReq, 48);
  assert.equal(deepseaReel.levelReq, 48);
  assert.equal(giant.levelReq, 60);
  assert.equal(giantRod.levelReq, 60);
  assert.equal(giantReel.levelReq, 60);
  assert.equal(validateFishingSetup({
    player: { active_presentation: 'lure', active_item_id: deepsea.id },
    equipment: { rod: { item: deepseaRod }, reel: { item: deepseaReel }, line: { item: deepseaLine, remainingM: 900 } },
    quantities: { [deepsea.id]: 1 },
  }), null);
  assert.equal(validateFishingSetup({
    player: { active_presentation: 'lure', active_item_id: giant.id },
    equipment: { rod: { item: giantRod }, reel: { item: giantReel }, line: { item: giantLine, remainingM: 1000 } },
    quantities: { [giant.id]: 1 },
  }), null);
});

test('rare specialist lures produce no-bites rather than unrelated small bycatch', () => {
  const lure = itemById.get('australian_squid_jig_giant_7_0');
  const presentation = { mode: 'lure', item: lure };
  const targets = saltwaterFish.filter((species) => scoreLurePreference(species, lure) > 0);
  const rarityMultiplier = getTargetRarityMultiplier(targets, presentation);
  const result = rollBite({
    fish: saltwaterFish,
    presentation,
    line: { lineType: 'braid' },
    random: () => 0.999,
  });

  assert.ok(rarityMultiplier <= 0.58);
  assert.equal(result.type, 'no_bite');
  assert.equal(result.targetCount, 2);
  assert.ok(result.biteChance < 0.3);
});

test('reef jigs and squid-profile vibes have curated catch lists', () => {
  const expectedMaximums = [
    ['halco_karcass_jig_20g', 20],
    ['halco_karcass_jig_40g', 35],
    ['nomad_squidtrex_95', 22],
    ['nomad_squidtrex_150', 22],
    ['major_craft_jigpara_micro_5g', 20],
  ];
  for (const [id, maximum] of expectedMaximums) {
    const lure = itemById.get(id);
    const targets = saltwaterFish.filter((species) => scoreSpecies(species, { mode: 'lure', item: lure }) > 0);
    assert.ok(targets.length > 0, `${id} should have intended targets`);
    assert.ok(targets.length <= maximum, `${id} target pool is too wide (${targets.length})`);
    assert.ok(targets.every((species) => lure.targetSpeciesIds.includes(species.id)));
  }
});

test('a suitable large twitchbait is a deliberate Giant Trevally target', () => {
  const lure = itemById.get('nomad_madscad_190');
  const giantTrevally = fishById.get('giant_trevally');
  assert.ok(scoreLurePreference(giantTrevally, lure) > 0);
});

test('every bait uses a curated species pool instead of a generic catch-all', () => {
  const baits = require('../data/catalog/baits');
  const knownIds = new Set(saltwaterFish.map((species) => species.id));
  for (const bait of baits) {
    assert.ok(Array.isArray(bait.targetSpeciesIds) && bait.targetSpeciesIds.length > 0, `${bait.id} needs explicit target species`);
    assert.ok(bait.targetSpeciesIds.every((id) => knownIds.has(id)), `${bait.id} contains an unknown fish id`);
    const targets = saltwaterFish.filter((species) => scoreSpecies(species, { mode: 'bait', item: bait }) > 0);
    assert.ok(targets.length > 0, `${bait.id} should have eligible species`);
    assert.ok(targets.length <= 40, `${bait.id} target pool is too broad (${targets.length})`);
    assert.ok(targets.every((species) => bait.targetSpeciesIds.includes(species.id)), `${bait.id} attracted a non-target species`);
  }
});

test('bait target pools are profile-specific and bread does not attract offshore predators', () => {
  const bread = itemById.get('bread_bait');
  const presentation = { mode: 'bait', item: bread };
  const bream = fishById.get('yellowfin_bream');
  const tuna = fishById.get('yellowfin_tuna');
  assert.ok(bread.targetProfiles.includes('bream'));
  assert.equal(require('../src/engine/biteEngine').scoreSpecies(bream, presentation), bream.encounterWeight * bream.baitPreferences.bread);
  assert.equal(require('../src/engine/biteEngine').scoreSpecies(tuna, presentation), 0);
  const breadTargets = saltwaterFish.filter((species) => require('../src/engine/biteEngine').scoreSpecies(species, presentation) > 0);
  assert.ok(breadTargets.length <= 14, `bread should have a small inshore target pool, got ${breadTargets.length}`);
  assert.ok(breadTargets.every((species) => ['bream', 'weed', 'garfish'].some((profile) => species.tags.includes(profile))));
});


test('Deep-Sea Squid Jig 6.0 excludes small squid and targets giant/colossal squid only', () => {
  const lure = itemById.get('australian_squid_jig_deepsea_6_0');
  assert.deepEqual(lure.targetSpeciesIds, ['giant_squid', 'colossal_squid']);
  for (const id of ['giant_squid', 'colossal_squid']) {
    assert.ok(scoreLurePreference(fishById.get(id), lure) > 0, `${id} must remain a target`);
  }
  for (const id of ['giant_warty_squid', 'dana_octopus_squid', 'sandal_eye_squid', 'glass_squid']) {
    assert.equal(scoreLurePreference(fishById.get(id), lure), 0, `${id} must not take this giant jig`);
  }
});

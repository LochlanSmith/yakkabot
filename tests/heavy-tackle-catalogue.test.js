const test = require('node:test');
const assert = require('node:assert/strict');

const { groups, byId } = require('../data/catalog');
const { byId: fishById } = require('../data/fish');
const { scoreSpecies } = require('../src/engine/biteEngine');
const { getLurePreferenceMatch } = require('../src/engine/lurePreferenceEngine');
const { validateFishingSetup } = require('../src/engine/fishingEngine');

const overheadRods = groups.rod.filter((item) => item.system === 'overhead');
const overheadReels = groups.reel.filter((item) => item.system === 'overhead');
const overheadLines = groups.line;

test('every overhead game rod has a compatible overhead reel and mainline class', () => {
  assert.ok(overheadRods.length >= 4);
  assert.ok(overheadReels.length >= 6);

  for (const rod of overheadRods) {
    const compatibleLine = overheadLines.find((line) =>
      line.breakingStrainKg >= rod.minLineKg && line.breakingStrainKg <= rod.maxLineKg
    );
    assert.ok(compatibleLine, `${rod.name} needs a matching mainline`);

    const compatibleReel = overheadReels.find((reel) =>
      reel.levelReq <= rod.levelReq + 2 && reel.maxDragKg >= rod.maxLineKg * 0.25
    );
    assert.ok(compatibleReel, `${rod.name} needs an overhead game reel`);
  }
});

test('game rods have sensible class-matched outfits available from the catalogue', () => {
  const matchedOutfits = [
    ['shimano_tcurve_tiagra_game_15kg_standup', 'shimano_tiagra_30wlrs_a', 'mono_game_15kg_600m'],
    ['shimano_tcurve_tiagra_game_24kg_standup', 'shimano_tiagra_50wlrs_a', 'mono_game_24kg_500m'],
    ['shimano_tcurve_tiagra_game_37kg_standup_bent_butt', 'shimano_talica_2speed_40', 'mono_game_37kg_480m'],
    ['shimano_tiagra_hyper_60kg_chair', 'shimano_tiagra_130a', 'mono_game_60kg_900m'],
  ];

  for (const [rodId, reelId, lineId] of matchedOutfits) {
    assert.ok(byId.get(rodId), `missing rod ${rodId}`);
    assert.ok(byId.get(reelId), `missing reel ${reelId}`);
    assert.ok(byId.get(lineId), `missing line ${lineId}`);
    assert.equal(byId.get(reelId).system, 'overhead');
    assert.equal(byId.get(rodId).system, 'overhead');
    assert.ok(byId.get(reelId).maxDragKg >= 16);
    assert.ok(byId.get(lineId).breakingStrainKg >= byId.get(rodId).minLineKg);
    assert.ok(byId.get(lineId).breakingStrainKg <= byId.get(rodId).maxLineKg);
  }
});

test('all spinning rods can find a line within their published game rating', () => {
  const unsupported = groups.rod.filter((rod) => rod.system !== 'handline' && rod.system !== 'overhead')
    .filter((rod) => !groups.line.some((line) =>
      line.breakingStrainKg >= (rod.minLineKg || 0) && line.breakingStrainKg <= (rod.maxLineKg || Infinity)
    ));
  assert.deepEqual(unsupported.map((rod) => rod.id), []);
});

test('overhead rod refuses a spinning reel and under-classed line', () => {
  const rod = byId.get('shimano_tcurve_tiagra_game_15kg_standup');
  const line = byId.get('mono_game_15kg_600m');
  const lure = byId.get('pakula_mini_sprocket');
  const player = { active_presentation: 'lure', active_item_id: lure.id };
  const quantities = { [lure.id]: 1 };

  const wrongReel = validateFishingSetup({
    player,
    equipment: {
      rod: { item: rod },
      reel: { item: byId.get('shimano_saragosa_swa_8000hg') },
      line: { item: line, remainingM: 500 },
    },
    quantities,
  });
  assert.equal(wrongReel.type, 'invalid_setup');
  assert.match(wrongReel.reason, /overhead game rod/i);

  const weakLine = validateFishingSetup({
    player,
    equipment: {
      rod: { item: rod },
      reel: { item: byId.get('shimano_tiagra_30wlrs_a') },
      line: { item: byId.get('braid_30lb'), remainingM: 150 },
    },
    quantities,
  });
  assert.equal(weakLine.type, 'invalid_setup');
  assert.match(weakLine.reason, /too light/i);
});

test('overhead game outfits accept matching large trolling lures and enforce lure line class', () => {
  const rod = byId.get('shimano_tcurve_tiagra_game_37kg_standup_bent_butt');
  const reel = byId.get('shimano_talica_2speed_40');
  const line = byId.get('mono_game_37kg_480m');
  const lure = byId.get('pakula_original_sprocket');
  const result = validateFishingSetup({
    player: { active_presentation: 'lure', active_item_id: lure.id },
    equipment: {
      rod: { item: rod },
      reel: { item: reel },
      line: { item: line, remainingM: line.spoolLengthM },
    },
    quantities: { [lure.id]: 1 },
  });
  assert.equal(result, null);

  const mediumRod = byId.get('shimano_tcurve_tiagra_game_24kg_standup');
  const mediumReel = byId.get('shimano_tiagra_50wlrs_a');
  const mediumLine = byId.get('mono_game_24kg_500m');
  const underClassed = validateFishingSetup({
    player: { active_presentation: 'lure', active_item_id: byId.get('pakula_paua_smoking_jo').id },
    equipment: {
      rod: { item: mediumRod },
      reel: { item: mediumReel },
      line: { item: mediumLine, remainingM: mediumLine.spoolLengthM },
    },
    quantities: { pakula_paua_smoking_jo: 1 },
  });
  assert.equal(underClassed.type, 'invalid_setup');
  assert.match(underClassed.reason, /requires at least 37 kg/i);
});

test('large game trolling lures have strong matching marlin and tuna preferences', () => {
  const skirt = byId.get('pakula_paua_smoking_jo');
  const madmacs = byId.get('nomad_madmacs_240');
  assert.ok(skirt && madmacs);

  const blackMarlin = fishById.get('black_marlin');
  const southernBluefin = fishById.get('southern_bluefin_tuna');
  assert.ok(scoreSpecies(blackMarlin, { mode: 'lure', item: skirt }) > 0);
  assert.ok(scoreSpecies(southernBluefin, { mode: 'lure', item: madmacs }) > 0);
  assert.ok(getLurePreferenceMatch(blackMarlin, skirt).score > 1.5);
  assert.ok(getLurePreferenceMatch(southernBluefin, madmacs).score > 1.5);
  assert.ok(blackMarlin.lurePreferences.some((entry) => entry.styles.includes('trolling_skirt')));
  assert.ok(southernBluefin.lurePreferences.some((entry) => entry.styles.includes('trolling_skirt')));
});

test('changing reel systems is rejected while an incompatible rod remains equipped', () => {
  const EquipmentService = require('../src/services/equipmentService');
  const equipmentState = {
    rod: { itemId: 'daiwa_sensor_wave_962m' },
    reel: { itemId: 'shimano_sienna_4000' },
  };
  const db = {
    getPlayer: () => ({ fishing_xp: 1e9, active_presentation: 'bait', active_item_id: 'bread_bait' }),
    getEquipment: () => equipmentState,
    getItemQuantity: () => 1,
    unequipEquipment: () => { throw new Error('mismatched gear must not be removed'); },
    swapEquipment: () => { throw new Error('mismatched reel must not be equipped'); },
  };
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'reel', 'shimano_tiagra_30wlrs_a');

  assert.equal(result.ok, false);
  assert.match(result.reason, /requires a spinning reel/i);
  assert.equal(equipmentState.rod.itemId, 'daiwa_sensor_wave_962m');
  assert.equal(equipmentState.reel.itemId, 'shimano_sienna_4000');
});

test('changing rod systems is rejected while an incompatible spinning reel remains equipped', () => {
  const EquipmentService = require('../src/services/equipmentService');
  const equipmentState = {
    rod: { itemId: 'daiwa_sensor_wave_962m' },
    reel: { itemId: 'shimano_sienna_4000' },
  };
  const db = {
    getPlayer: () => ({ fishing_xp: 1e9, active_presentation: 'bait', active_item_id: 'bread_bait' }),
    getEquipment: () => equipmentState,
    getItemQuantity: () => 1,
    unequipEquipment: () => { throw new Error('mismatched gear must not be removed'); },
    swapEquipment: () => { throw new Error('mismatched rod must not be equipped'); },
  };
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'rod', 'shimano_tcurve_tiagra_game_15kg_standup');

  assert.equal(result.ok, false);
  assert.match(result.reason, /overhead lever-drag game reel/i);
  assert.equal(equipmentState.rod.itemId, 'daiwa_sensor_wave_962m');
  assert.equal(equipmentState.reel.itemId, 'shimano_sienna_4000');
});

test('overhead game rods enforce reel drag and game-line class pairings', () => {
  const EquipmentService = require('../src/services/equipmentService');
  const rod37 = byId.get('shimano_tcurve_tiagra_game_37kg_standup_bent_butt');
  const reel50 = byId.get('shimano_tiagra_50wlrs_a');
  const talica40 = byId.get('shimano_talica_2speed_40');
  const rod60 = byId.get('shimano_tiagra_hyper_60kg_chair');
  const talica50 = byId.get('shimano_talica_2speed_50');
  const tiagra130 = byId.get('shimano_tiagra_130a');

  assert.match(EquipmentService.getRodReelMismatch(rod37, reel50), /at least 25 kg maximum drag/i);
  assert.equal(EquipmentService.getRodReelMismatch(rod37, talica40), null);
  assert.match(EquipmentService.getRodReelMismatch(rod60, talica50), /at least 35 kg maximum drag/i);
  assert.equal(EquipmentService.getRodReelMismatch(rod60, tiagra130), null);
});


test('fishing engine rejects a same-system game reel with insufficient drag', () => {
  const rod = byId.get('shimano_tcurve_tiagra_game_37kg_standup_bent_butt');
  const reel = byId.get('shimano_tiagra_50wlrs_a');
  const line = byId.get('mono_game_37kg_480m');
  const lure = byId.get('pakula_original_sprocket');
  const result = validateFishingSetup({
    player: { active_presentation: 'lure', active_item_id: lure.id },
    equipment: {
      rod: { item: rod },
      reel: { item: reel },
      line: { item: line, remainingM: line.spoolLengthM },
    },
    quantities: { [lure.id]: 1 },
  });
  assert.equal(result.type, 'invalid_setup');
  assert.match(result.reason, /at least 25 kg maximum drag/i);
});

test('fishing engine rejects game line heavier than the reel class', () => {
  const rod = byId.get('shimano_tcurve_tiagra_game_15kg_standup');
  const reel = byId.get('shimano_tiagra_30wlrs_a');
  const line = byId.get('mono_game_37kg_480m');
  const lure = byId.get('pakula_small_sprocket');
  const result = validateFishingSetup({
    player: { active_presentation: 'lure', active_item_id: lure.id },
    equipment: {
      rod: { item: rod },
      reel: { item: reel },
      line: { item: line, remainingM: line.spoolLengthM },
    },
    quantities: { [lure.id]: 1 },
  });
  assert.equal(result.type, 'invalid_setup');
  assert.match(result.reason, /above its rated class/i);
});

test('mainline must fit the rod line class for spinning and overhead rods', () => {
  const { getRodLineMismatch } = require('../src/services/equipmentService');
  const lightRod = byId.get('ugly_stik_gold_662ul');
  const rightLightLine = byId.get('mono_6lb');
  const tooHeavyLightLine = byId.get('mono_10lb');
  assert.equal(getRodLineMismatch(lightRod, rightLightLine, null), null);
  assert.match(getRodLineMismatch(lightRod, tooHeavyLightLine, null), /rated for .* kg line/i);

  const gameRod = byId.get('shimano_tcurve_tiagra_game_37kg_standup_bent_butt');
  assert.match(getRodLineMismatch(gameRod, byId.get('mono_game_24kg_500m'), byId.get('shimano_talica_2speed_40')), /rated for 37–37 kg/i);
  assert.equal(getRodLineMismatch(gameRod, byId.get('mono_game_37kg_480m'), byId.get('shimano_talica_2speed_40')), null);
});

test('fishing engine rejects a line outside a spinning rod rating', () => {
  const rod = byId.get('ugly_stik_gold_662ul');
  const reel = byId.get('shimano_sienna_4000');
  const line = byId.get('mono_10lb');
  const lure = byId.get('rapala_x_rap_saltwater_08');
  const result = validateFishingSetup({
    player: { active_presentation: 'lure', active_item_id: lure.id },
    equipment: {
      rod: { item: rod },
      reel: { item: reel },
      line: { item: line, remainingM: line.spoolLengthM },
    },
    quantities: { [lure.id]: 1 },
  });
  assert.equal(result.type, 'invalid_setup');
  assert.match(result.reason, /above its rated class/i);
});

test('equipping a rod with an incompatible existing line is rejected without changing gear', () => {
  const EquipmentService = require('../src/services/equipmentService');
  const equipmentState = {
    rod: { itemId: 'daiwa_airdx_702lxs' },
    reel: { itemId: 'shimano_sienna_4000' },
    line: { itemId: 'mono_10lb' },
  };
  const db = {
    getPlayer: () => ({ fishing_xp: 1e9, active_presentation: 'bait', active_item_id: 'bread_bait' }),
    getEquipment: () => equipmentState,
    getItemQuantity: () => 1,
    unequipEquipment: () => { throw new Error('mismatched line must not be removed'); },
    swapEquipment: () => { throw new Error('mismatched rod must not be equipped'); },
  };
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'rod', 'ugly_stik_gold_662ul');

  assert.equal(result.ok, false);
  assert.match(result.reason, /rated for .* kg line/i);
  assert.equal(equipmentState.rod.itemId, 'daiwa_airdx_702lxs');
  assert.equal(equipmentState.line.itemId, 'mono_10lb');
});

test('equipping an underpowered game reel is refused without unequipping the rod', () => {
  const EquipmentService = require('../src/services/equipmentService');
  const equipmentState = {
    rod: { itemId: 'shimano_tcurve_tiagra_game_37kg_standup_bent_butt' },
    reel: { itemId: 'shimano_talica_2speed_40' },
    line: { itemId: 'mono_game_37kg_480m' },
  };
  const db = {
    getPlayer: () => ({ fishing_xp: 1e9, active_presentation: 'bait', active_item_id: 'bread_bait' }),
    getEquipment: () => equipmentState,
    getItemQuantity: () => 1,
    unequipEquipment: () => null,
    swapEquipment: () => { throw new Error('should not replace the reel'); },
  };
  const service = new EquipmentService(db);
  const result = service.equip('guild', 'user', 'reel', 'shimano_tiagra_50wlrs_a');

  assert.equal(result.ok, false);
  assert.match(result.reason, /at least 25 kg maximum drag/i);
  assert.equal(equipmentState.rod.itemId, 'shimano_tcurve_tiagra_game_37kg_standup_bent_butt');
  assert.equal(equipmentState.reel.itemId, 'shimano_talica_2speed_40');
});

test('large tuna and marlin trolling lure range includes skirted game options', () => {
  const gameLures = [
    'bonze_rambo_250',
    'pakula_shell_medium_sprocket_35',
    'pakula_paua_medium_jet_sprocket',
    'pakula_paua_warlord_jet',
  ].map((id) => byId.get(id));
  assert.ok(gameLures.every(Boolean));
  assert.ok(gameLures.every((lure) => lure.lureStyle === 'trolling_skirt'));
  assert.ok(gameLures.every((lure) => lure.sizeMm >= 250));
  assert.ok(gameLures.every((lure) => lure.minLineClassKg >= 15));
  for (const id of ['yellowfin_tuna', 'southern_bluefin_tuna', 'striped_marlin', 'black_marlin']) {
    const fish = fishById.get(id);
    assert.ok(gameLures.some((lure) => getLurePreferenceMatch(fish, lure)?.score > 0.8), `${id} should have a good skirt-lure match`);
  }
});

const test = require('node:test');
const assert = require('node:assert/strict');
const { saltwaterFish, byId } = require('../data/fish');
const { byId: itemById } = require('../data/catalog');
const { generateFishLength, estimateFishWeight, isTrophy } = require('../src/engine/sizeEngine');
const { scoreSpecies } = require('../src/engine/biteEngine');
const { calculateFight } = require('../src/engine/fightEngine');
const { evaluateRetention } = require('../src/engine/regulationsEngine');

test('saltwater fish catalogue has unique IDs and valid size ranges', () => {
  const ids = saltwaterFish.map((fish) => fish.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const fish of saltwaterFish) {
    assert.ok(fish.lengthCm.min > 0);
    assert.ok(fish.lengthCm.max > fish.lengthCm.min);
    assert.ok(fish.encounterWeight > 0);
  }
});

test('tackle catalogue has unique IDs and includes the main lure styles used by fish', () => {
  const catalog = require('../data/catalog');
  assert.equal(new Set(catalog.items.map((item) => item.id)).size, catalog.items.length);
  const styles = new Set(catalog.groups.lure.map((item) => item.lureStyle));
  for (const style of ['metal_slice', 'surface', 'popper', 'jig', 'hardbody', 'soft_plastic', 'vibe']) {
    assert.ok(styles.has(style), `Missing purchasable lure style: ${style}`);
  }
});

test('fish length stays inside its configured range', () => {
  const fish = byId.get('dusky_flathead');
  for (const roll of [0, 0.01, 0.2, 0.5, 0.99, 1]) {
    const length = generateFishLength(fish, { mode: 'bait', item: itemById.get('bread_bait') }, () => roll);
    assert.ok(length >= fish.lengthCm.min && length <= fish.lengthCm.max);
  }
});

test('a larger compatible lure shifts the size roll toward larger specimens', () => {
  const fish = byId.get('dusky_flathead');
  const smallLure = itemById.get('daiwa_bait_junkie_25_minnow');
  const largeLure = itemById.get('daiwa_bait_junkie_32_minnow');
  const smallResult = generateFishLength(fish, { mode: 'lure', item: smallLure }, () => 0.5);
  const largeResult = generateFishLength(fish, { mode: 'lure', item: largeLure }, () => 0.5);
  assert.ok(largeResult > smallResult);
});

test('fish weight is positive and trophy classification uses the upper size tail', () => {
  const fish = byId.get('yellowfin_bream');
  const weight = estimateFishWeight(fish, 32);
  assert.ok(weight > 0);
  assert.equal(isTrophy(fish, fish.lengthCm.max), true);
  assert.equal(isTrophy(fish, fish.lengthCm.min), false);
});


test('published Australian length-weight models produce plausible reference weights', () => {
  const weightAt = (id, lengthCm) => estimateFishWeight(byId.get(id), lengthCm);
  assert.ok(Math.abs(weightAt('yellowfin_bream', 30) - 0.60) < 0.03);
  assert.ok(Math.abs(weightAt('black_bream', 35) - 0.77) < 0.02);
  assert.ok(Math.abs(weightAt('dusky_flathead', 50) - 0.8) < 0.05);
  assert.ok(Math.abs(weightAt('mulloway', 60) - 2.3) < 0.15);
  assert.ok(Math.abs(weightAt('snapper', 40) - 1.3) < 0.1);
  assert.ok(Math.abs(weightAt('yellowtail_kingfish', 100) - 12.8) < 0.2);
});

test('all fish have an explicit estimated or source-backed weight model', () => {
  for (const fish of saltwaterFish) {
    assert.ok(Number.isFinite(fish.weightCoefficient) && fish.weightCoefficient > 0, fish.id);
    assert.ok(Number.isFinite(fish.weightExponent) && fish.weightExponent > 0, fish.id);
    assert.ok(fish.weightLengthBasis, fish.id);
    assert.ok(fish.weightModelSource, fish.id);
  }
});

test('species attraction responds to bait preference', () => {
  const bream = byId.get('yellowfin_bream');
  const breadScore = scoreSpecies(bream, { mode: 'bait', item: itemById.get('bread_bait') });
  const squidScore = scoreSpecies(bream, { mode: 'bait', item: itemById.get('squid_bait') });
  assert.ok(breadScore > squidScore);
});

test('species with a matching lure preference outrank accidental lure matches', () => {
  const gt = byId.get('giant_trevally');
  const bream = byId.get('yellowfin_bream');
  const stickbait = itemById.get('halco_slidog_125');
  assert.ok(scoreSpecies(gt, { mode: 'lure', item: stickbait }) > scoreSpecies(bream, { mode: 'lure', item: stickbait }));
});

test('a severely underpowered outfit can snap its line and lose its lure', () => {
  const species = {
    lengthCm: { min: 30, max: 190 },
    fightStrengthKgAtMax: 40,
  };
  const result = calculateFight({
    species,
    lengthCm: 180,
    rod: itemById.get('handline'),
    reel: null,
    line: { breakingStrainKg: 1.814, remainingM: 100 },
    random: (() => { const values = [0.99, 0.01, 0.5]; return () => values.shift() ?? 0.5; })(),
  });
  assert.equal(result.lineSnapped, true);
  assert.equal(result.lureLost, true);
  assert.ok(result.remainingM < 100);
});

test('an equipped spinning reel does not improve the starter handline', () => {
  const species = { lengthCm: { min: 20, max: 80 }, fightStrengthKgAtMax: 4 };
  const line = { breakingStrainKg: 2.722, remainingM: 100 };
  const random = () => 0.5;
  const withoutReel = calculateFight({ species, lengthCm: 40, rod: itemById.get('handline'), reel: null, line, random });
  const withReel = calculateFight({ species, lengthCm: 40, rod: itemById.get('handline'), reel: itemById.get('daiwa_td_sol_mq_5000d_cxh'), line, random });
  assert.equal(withReel.safeCapacityKg, withoutReel.safeCapacityKg);
});

test('location-free mode does not pretend to apply a legal size limit', () => {
  const result = evaluateRetention({ species: byId.get('snapper'), lengthCm: 20, profileId: 'none' });
  assert.equal(result.canKeep, true);
  assert.equal(result.applied, false);
});

test('expanded saltwater catalogue includes more than 100 species with sale values', () => {
  assert.ok(saltwaterFish.length >= 100, `Expected at least 100 fish, got ${saltwaterFish.length}`);
  for (const fish of saltwaterFish) {
    assert.ok(fish.pricePerKg > 0, `${fish.id} must have a configured game sale value`);
  }
});

test('every fish lure preference maps to an available catalogue lure style', () => {
  const styles = new Set(require('../data/catalog').groups.lure.map((item) => item.lureStyle));
  for (const fish of saltwaterFish) {
    for (const preference of fish.lurePreferences) {
      for (const style of preference.styles) {
        assert.ok(styles.has(style), `${fish.id} references unavailable lure style ${style}`);
      }
    }
  }
});


test('expanded rod and reel catalogue contains the selected JDM makers and excludes Blue Runner models', () => {
  const catalog = require('../data/catalog');
  assert.ok(catalog.groups.rod.length >= 45);
  assert.ok(catalog.groups.reel.length >= 35);
  for (const brand of ['Yamaga Blanks', 'Major Craft', 'Tenryu', 'Zenaq', 'TRUTH JAPAN']) {
    assert.ok(catalog.groups.rod.some((item) => item.brand === brand), `Missing JDM rod maker: ${brand}`);
  }
  for (const name of ['Shimano 23 Vanquish C2500S', 'Shimano 24 Twin Power 4000XG', 'Shimano 22 Stella 4000XG', 'Daiwa 22 Exist LT2500S', 'Daiwa 24 Certate LT4000-CXH', 'Daiwa 23 Airity LT4000-XH']) {
    assert.ok(catalog.groups.reel.some((item) => item.name === name), `Missing JDM reel: ${name}`);
  }
  for (const item of [...catalog.groups.rod, ...catalog.groups.reel]) {
    assert.ok(item.price >= 0, `${item.id} has an invalid shop price`);
    assert.ok(Number.isFinite(item.levelReq) && item.levelReq >= 1, `${item.id} has an invalid level requirement`);
    assert.ok(!/blue runner/i.test(`${item.name} ${item.description || ''} ${item.marketLabel || ''}`), `${item.id} should not be a Blue Runner rod/model`);
  }
});

const nswProfile = require('../data/regulations').nsw;
const { filterCatchableFish } = require('../src/engine/regulationsEngine');

test('NSW profile enforces the dusky flathead slot limit', () => {
  const fish = byId.get('dusky_flathead');
  assert.equal(evaluateRetention({ species: fish, lengthCm: 35.9, profileId: 'nsw' }).canKeep, false);
  assert.equal(evaluateRetention({ species: fish, lengthCm: 36, profileId: 'nsw' }).canKeep, true);
  assert.equal(evaluateRetention({ species: fish, lengthCm: 70, profileId: 'nsw' }).canKeep, true);
  assert.equal(evaluateRetention({ species: fish, lengthCm: 70.1, profileId: 'nsw' }).canKeep, false);
});

test('NSW bream and tarwhine combined bag limit counts across species', () => {
  const prior = [
    ...Array.from({ length: 7 }, () => ({ fishId: 'yellowfin_bream', lengthCm: 30 })),
    ...Array.from({ length: 3 }, () => ({ fishId: 'tarwhine', lengthCm: 25 })),
  ];
  const result = evaluateRetention({
    species: byId.get('black_bream'), lengthCm: 30, profileId: 'nsw', dailyRetainedCatches: prior,
  });
  assert.equal(result.canKeep, false);
  assert.match(result.reason, /Bream and Tarwhine/);
});

test('NSW bag limits count fish already sold earlier that day', () => {
  const prior = Array.from({ length: 5 }, () => ({ fishId: 'dusky_flathead', lengthCm: 50 }));
  const result = evaluateRetention({
    species: byId.get('dusky_flathead'), lengthCm: 55, profileId: 'nsw', dailyRetainedCatches: prior,
  });
  assert.equal(result.canKeep, false);
  assert.match(result.reason, /bag limit.*5/i);
});

test('NSW one-over-110cm Mahi Mahi restriction is enforced separately', () => {
  const prior = [{ fishId: 'mahi_mahi', lengthCm: 112 }];
  const result = evaluateRetention({
    species: byId.get('mahi_mahi'), lengthCm: 115, profileId: 'nsw', dailyRetainedCatches: prior,
  });
  assert.equal(result.canKeep, false);
  assert.match(result.reason, /over 110 cm/);
});

test('NSW release-only and line-prohibited species are handled', () => {
  const wobbegong = evaluateRetention({
    species: byId.get('spotted_wobbegong'), lengthCm: 100, profileId: 'nsw',
  });
  assert.equal(wobbegong.canKeep, false);
  const eligible = filterCatchableFish(saltwaterFish, 'nsw', new Date('2026-11-29T01:00:00+11:00'));
  assert.equal(eligible.some((fish) => fish.id === 'eastern_blue_groper'), false);
  const afterCurrentProhibition = filterCatchableFish(saltwaterFish, 'nsw', new Date('2028-03-01T12:00:00+11:00'));
  assert.equal(afterCurrentProhibition.some((fish) => fish.id === 'eastern_blue_groper'), true);
});

test('NSW catch-all default bag limit is 20 for unlisted catalogue species', () => {
  const fish = byId.get('estuary_cobbler');
  const prior = Array.from({ length: 20 }, () => ({ fishId: fish.id, lengthCm: 30 }));
  const result = evaluateRetention({ species: fish, lengthCm: 40, profileId: 'nsw', dailyRetainedCatches: prior });
  assert.equal(result.canKeep, false);
  assert.match(result.reason, /20/);
});

test('Sydney day key respects the NSW time zone', () => {
  const { getDateKeyInTimeZone } = require('../src/utils/dates');
  assert.equal(getDateKeyInTimeZone(new Date('2026-11-28T13:30:00.000Z'), 'Australia/Sydney'), '2026-11-29');
  assert.equal(getDateKeyInTimeZone(new Date('2026-06-30T13:30:00.000Z'), 'Australia/Sydney'), '2026-06-30');
});

test('NSW profile documents its source metadata', () => {
  assert.equal(nswProfile.id, 'nsw');
  assert.equal(nswProfile.defaultBagLimit, 20);
  assert.equal(nswProfile.timezone, 'Australia/Sydney');
  assert.ok(nswProfile.sources.length >= 4);
});

test('NSW legal size checks convert fork length where a species-specific relationship exists', () => {
  const bream = byId.get('yellowfin_bream');
  assert.equal(evaluateRetention({ species: bream, lengthCm: 22.0, profileId: 'nsw' }).canKeep, false);
  assert.equal(evaluateRetention({ species: bream, lengthCm: 22.2, profileId: 'nsw' }).canKeep, true);

  const snapper = byId.get('snapper');
  assert.equal(evaluateRetention({ species: snapper, lengthCm: 25.3, profileId: 'nsw' }).canKeep, false);
  assert.equal(evaluateRetention({ species: snapper, lengthCm: 25.6, profileId: 'nsw' }).canKeep, true);

  const tailor = byId.get('tailor');
  assert.equal(evaluateRetention({ species: tailor, lengthCm: 26.7, profileId: 'nsw' }).canKeep, false);
  assert.equal(evaluateRetention({ species: tailor, lengthCm: 26.9, profileId: 'nsw' }).canKeep, true);

  const kingfish = byId.get('yellowtail_kingfish');
  assert.equal(evaluateRetention({ species: kingfish, lengthCm: 57.0, profileId: 'nsw' }).canKeep, false);
  assert.equal(evaluateRetention({ species: kingfish, lengthCm: 57.2, profileId: 'nsw' }).canKeep, true);
});

test('NSW Sand Whiting uses the published 25cm FL equivalent of its 27cm TL minimum', () => {
  const fish = byId.get('sand_whiting');
  assert.equal(evaluateRetention({ species: fish, lengthCm: 24.9, profileId: 'nsw' }).canKeep, false);
  assert.equal(evaluateRetention({ species: fish, lengthCm: 25.0, profileId: 'nsw' }).canKeep, true);
});

test('NSW Albacore is conservatively counted in the 90cm-and-over tuna bag category', () => {
  const prior = [
    { fishId: 'albacore', lengthCm: 45 },
    { fishId: 'albacore', lengthCm: 55 },
  ];
  const result = evaluateRetention({
    species: byId.get('bigeye_tuna'), lengthCm: 110, profileId: 'nsw', dailyRetainedCatches: prior,
  });
  assert.equal(result.canKeep, false);
  assert.match(result.reason, /90 cm or longer/);
});

test('NSW Jackass Morwong FL size check is conservative without a confirmed conversion', () => {
  const fish = byId.get('jackass_morwong');
  assert.equal(evaluateRetention({ species: fish, lengthCm: 29.9, profileId: 'nsw' }).canKeep, false);
  assert.equal(evaluateRetention({ species: fish, lengthCm: 30.0, profileId: 'nsw' }).canKeep, true);
});

test('NSW trevally bag limit is combined across listed trevally species', () => {
  const prior = [
    ...Array.from({ length: 6 }, () => ({ fishId: 'giant_trevally', lengthCm: 55 })),
    ...Array.from({ length: 4 }, () => ({ fishId: 'silver_trevally', lengthCm: 35 })),
  ];
  const result = evaluateRetention({
    species: byId.get('brassy_trevally'), lengthCm: 40, profileId: 'nsw', dailyRetainedCatches: prior,
  });
  assert.equal(result.canKeep, false);
  assert.match(result.reason, /Trevallies/);
});

test('NSW mapped sharks have a combined five-fish limit and a one-whaler/blue-shark cap', () => {
  const prior = [
    { fishId: 'gummy_shark', lengthCm: 80 },
    { fishId: 'port_jackson_shark', lengthCm: 80 },
    { fishId: 'gummy_shark', lengthCm: 80 },
    { fishId: 'port_jackson_shark', lengthCm: 80 },
    { fishId: 'gummy_shark', lengthCm: 80 },
  ];
  const totalLimit = evaluateRetention({
    species: byId.get('port_jackson_shark'), lengthCm: 90, profileId: 'nsw', dailyRetainedCatches: prior,
  });
  assert.equal(totalLimit.canKeep, false);
  assert.match(totalLimit.reason, /Sharks and rays/);

  const whalerLimit = evaluateRetention({
    species: byId.get('australian_blacktip_shark'), lengthCm: 100, profileId: 'nsw',
    dailyRetainedCatches: [{ fishId: 'bronze_whaler', lengthCm: 110 }],
  });
  assert.equal(whalerLimit.canKeep, false);
  assert.match(whalerLimit.reason, /Whaler and blue sharks/);
});

test('finfish game lengths retain explicit TL or FL labels independent of weight metadata', () => {
  assert.equal(byId.get('yellowfin_bream').gameLengthBasis, 'FL');
  assert.equal(byId.get('dusky_flathead').gameLengthBasis, 'TL');
  const { formatLength } = require('../src/utils/formatLength');
  assert.match(formatLength(30, byId.get('yellowfin_bream')), /FL$/);
  assert.match(formatLength(30, byId.get('dusky_flathead')), /TL$/);
});


test('all catalogue squid are catchable on a compatible squid jig and use mantle-length labels', () => {
  const catalog = require('../data/catalog');
  const squid = saltwaterFish.filter((fish) => fish.tags.includes('squid'));
  const squidJigs = catalog.groups.lure.filter((item) => item.lureStyle === 'squid_jig');
  assert.equal(squid.length, 16);
  assert.ok(squidJigs.length >= 11);
  for (const fish of squid) {
    assert.equal(fish.gameLengthBasis, 'ML', `${fish.id} should use mantle length`);
    assert.equal(fish.emoji, '🦑');
    const compatibleJig = squidJigs.find((jig) =>
      fish.lurePreferences.some((preference) =>
        preference.styles.includes('squid_jig') &&
        jig.sizeMm >= preference.minMm && jig.sizeMm <= preference.maxMm
      )
    );
    assert.ok(compatibleJig, `${fish.id} has no compatible squid jig`);
    const score = scoreSpecies(fish, { mode: 'lure', item: compatibleJig });
    assert.ok(score > 0, `${fish.id} should respond to ${compatibleJig.name}`);
    const length = generateFishLength(fish, { mode: 'lure', item: compatibleJig }, () => 0.5);
    assert.ok(length >= fish.lengthCm.min && length <= fish.lengthCm.max);
  }
  const { formatLength } = require('../src/utils/formatLength');
  assert.match(formatLength(20, byId.get('southern_calamari')), /cm ML$/);
});

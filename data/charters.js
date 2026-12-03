const { groups, byId: fishById } = require('./fish');
const { byId: itemById } = require('./catalog');

const fish = (...ids) => ids.map((id) => {
  const species = fishById.get(id);
  if (!species) throw new Error(`Charter references unknown fish species: ${id}`);
  return species;
});

function rentalRod(id, name, maxLineKg, maxLureWeightG = 0, maxJigWeightG = null, options = {}) {
  return {
    id: `charter_${id}_rod`,
    name,
    category: 'rod',
    system: options.system || 'spinning',
    requiresReel: true,
    minLineKg: Number(options.minLineKg),
    maxLineKg: Number(maxLineKg),
    minReelDragKg: options.minReelDragKg ?? null,
    maxLureWeightG,
    maxJigWeightG,
    maxTrollWeightG: options.maxTrollWeightG ?? null,
    strengthFactor: 1.8,
  };
}

function rentalReel(id, name, maxDragKg, options = {}) {
  return {
    id: `charter_${id}_reel`,
    name,
    category: 'reel',
    system: options.system || 'spinning',
    maxDragKg,
    maxGameLineKg: options.maxGameLineKg ?? null,
    monoCapacityKg: options.monoCapacityKg ?? null,
  };
}

function rentalLine(id, name, breakingStrainKg, spoolLengthM = 500) {
  return { id: `charter_${id}_line`, name, category: 'line', lineType: 'mono', breakingStrainKg, spoolLengthM };
}

function catalogItem(id) {
  const item = itemById.get(id);
  if (!item) throw new Error(`Charter references unknown catalogue item: ${id}`);
  return item;
}

function makeCharter({
  id, name, emoji, description, fee, species, rod, reel, lineKg, iterations = 16,
  presentationId, presentationMode, rigId = null, biteChanceMultiplier = 1.3, hookChanceMultiplier = 1.06,
  xpMultiplier = 1.2, gearDescription,
}) {
  const presentation = catalogItem(presentationId);
  if (presentation.category !== presentationMode) {
    throw new Error(`${id} charter presentation ${presentationId} is not a ${presentationMode}.`);
  }
  const rig = rigId ? catalogItem(rigId) : null;
  const rodItem = rod.catalogId
    ? { ...catalogItem(rod.catalogId), id: `charter_${id}_rod` }
    : rentalRod(id, rod.name, rod.maxLineKg, rod.maxLureWeightG, rod.maxJigWeightG, rod);
  const reelItem = reel.catalogId
    ? { ...catalogItem(reel.catalogId), id: `charter_${id}_reel` }
    : rentalReel(id, reel.name, reel.maxDragKg, reel);

  const charter = {
    id, name, emoji, description, fee,
    fishPool: species,
    iterations,
    biteChanceMultiplier,
    hookChanceMultiplier,
    xpMultiplier,
    gearDescription,
    presentation: { mode: presentationMode, item: presentation },
    equipment: {
      rod: { item: rodItem },
      reel: { item: reelItem },
      line: { item: rentalLine(id, `${Number(lineKg).toFixed(1)} kg charter line`, lineKg), remainingM: 500 },
      rig: rig ? { item: rig } : null,
    },
    gearRecord: { rodId: rodItem.id, reelId: reelItem.id, rigId: rig?.id || null },
  };
  return Object.freeze(charter);
}

const charters = [
  makeCharter({
    id: 'estuary', name: 'Estuary Charter', emoji: '🛶', fee: 125, iterations: 16, biteChanceMultiplier: 1.30, hookChanceMultiplier: 1.06,
    description: 'Bream, flathead, whiting, garfish, luderick and estuary predators.',
    species: groups.estuary,
    rod: { catalogId: 'daiwa_airdx_702mfs' },
    reel: { catalogId: 'shimano_sienna_4000' },
    lineKg: 6.8, xpMultiplier: 1.25, presentationId: 'prawn_bait', presentationMode: 'bait', rigId: 'paternoster_rig',
    gearDescription: 'Daiwa Aird X medium spin rod · Shimano Sienna 4000 · 6.8 kg line · paternoster rig · prawn bait',
  }),
  makeCharter({
    id: 'coastal', name: 'Coastal Charter', emoji: '🌊', fee: 325, iterations: 16, biteChanceMultiplier: 1.32, hookChanceMultiplier: 1.06,
    description: 'Salmon, tailor, bonito, mackerel, snapper and coastal species.',
    species: groups.coastal,
    rod: { catalogId: 'daiwa_wilderness_644xhrs' },
    reel: { catalogId: 'shimano_saragosa_swa_6000hg' },
    lineKg: 13.6, xpMultiplier: 1.40, presentationId: 'pilchard_bait', presentationMode: 'bait', rigId: 'surf_paternoster',
    gearDescription: 'Daiwa Wilderness extra-heavy spin rod · Shimano Saragosa 6000 · 13.6 kg line · surf paternoster · pilchard bait',
  }),
  makeCharter({
    id: 'reef', name: 'Reef Charter', emoji: '🪸', fee: 800, iterations: 18, biteChanceMultiplier: 1.65, hookChanceMultiplier: 1.06,
    description: 'Coral trout, emperors, snapper, cod and reef predators.',
    species: groups.reef,
    rod: { catalogId: 'daiwa_wilderness_644xhrs' },
    reel: { catalogId: 'shimano_saragosa_swa_8000hg' },
    lineKg: 18.1, xpMultiplier: 1.65, presentationId: 'halco_karcass_jig_60g', presentationMode: 'lure',
    gearDescription: 'Daiwa Wilderness extra-heavy spin rod · Shimano Saragosa 8000 · 18.1 kg line · 60 g metal jig',
  }),
  makeCharter({
    id: 'kingfish', name: 'Kingfish Charter', emoji: '🎣', fee: 750, iterations: 18, biteChanceMultiplier: 1.65, hookChanceMultiplier: 1.06,
    description: 'Yellowtail kingfish, samsonfish, giant trevally and powerful pelagics.',
    species: fish('yellowtail_kingfish', 'samsonfish', 'giant_trevally', 'spanish_mackerel', 'mahi_mahi', 'cobia', 'queenfish', 'rainbow_runner'),
    rod: { catalogId: 'truth_oceansprinter_8110' },
    reel: { catalogId: 'daiwa_25_saltiga_18000h' },
    lineKg: 36.3, xpMultiplier: 1.90, presentationId: 'halco_slidog_125', presentationMode: 'lure',
    gearDescription: 'TRUTH JAPAN OceanSprinter 8110 · Daiwa Saltiga 18000 · 36.3 kg line · 125 mm stickbait',
  }),
  makeCharter({
    id: 'tuna', name: 'Tuna Charter', emoji: '🐟', fee: 700, iterations: 18, biteChanceMultiplier: 1.65, hookChanceMultiplier: 1.06,
    description: 'Longtail, yellowfin, bigeye and southern bluefin tuna, plus offshore bycatch.',
    species: fish('longtail_tuna', 'yellowfin_tuna', 'bigeye_tuna', 'albacore', 'southern_bluefin_tuna', 'wahoo', 'mahi_mahi'),
    rod: { catalogId: 'truth_whiteinsight_8010' },
    reel: { catalogId: 'daiwa_25_saltiga_18000h' },
    lineKg: 45.4, xpMultiplier: 2.10, presentationId: 'halco_slidog_125', presentationMode: 'lure',
    gearDescription: 'TRUTH JAPAN WhiteInsight 8010 · Daiwa Saltiga 18000 · 45.4 kg line · 125 mm stickbait',
  }),
  makeCharter({
    id: 'shark', name: 'Shark Charter', emoji: '🦈', fee: 750, iterations: 20, biteChanceMultiplier: 1.32, hookChanceMultiplier: 1.06,
    description: 'Existing catalogue sharks only: bronze whaler, blacktip, gummy shark, wobbegong and Port Jackson shark.',
    species: fish('bronze_whaler', 'australian_blacktip_shark', 'gummy_shark', 'spotted_wobbegong', 'port_jackson_shark'),
    rod: {
      name: 'Heavy Shark Charter Rod',
      system: 'overhead',
      minLineKg: 45.4,
      maxLineKg: 113.4,
      minReelDragKg: 35,
      maxLureWeightG: 0,
    },
    reel: {
      name: '65 kg Lever-drag Charter Reel',
      maxDragKg: 65,
      system: 'overhead',
      maxGameLineKg: 90,
      monoCapacityKg: 68.0,
    },
    lineKg: 68.0, xpMultiplier: 2.40, presentationId: 'squid_bait', presentationMode: 'bait', rigId: 'surf_paternoster',
    gearDescription: 'Heavy shark charter rod · 65 kg lever-drag reel · 68.0 kg monofilament · surf paternoster · squid bait',
  }),
  makeCharter({
    id: 'billfish', name: 'Billfish Charter', emoji: '🐬', fee: 2050, iterations: 20, biteChanceMultiplier: 1.65, hookChanceMultiplier: 1.08,
    description: 'Black marlin, striped marlin, sailfish and swordfish. Big-game encounters are rare and difficult.',
    species: fish('black_marlin', 'striped_marlin', 'sailfish', 'swordfish'),
    rod: {
      name: '136 kg Stand-up Big-game Charter Rod',
      system: 'overhead',
      minLineKg: 68.0,
      maxLineKg: 136.1,
      minReelDragKg: 50,
      maxLureWeightG: 500,
      maxTrollWeightG: 500,
    },
    reel: {
      name: '80 kg Lever-drag Big-game Reel',
      maxDragKg: 80,
      system: 'overhead',
      maxGameLineKg: 110,
      monoCapacityKg: 90.7,
    },
    lineKg: 90.7, xpMultiplier: 3.00, presentationId: 'pakula_paua_warlord_jet', presentationMode: 'lure',
    gearDescription: '136 kg stand-up big-game rod · 80 kg overhead lever-drag reel · 90.7 kg monofilament · 423 mm skirted trolling lure',
  }),
];

// Fees are tuned to approximately 20% of the normal-sale value expected from
// an equivalent 16–20 cast trip, based on the current catch pools and pricing. Charters now award XP and records only, so the
// fee remains a meaningful currency sink without charging the full catch value.
// Validate every supplied charter outfit at module load. This catches catalogue
// changes before a player books a trip instead of failing halfway through it.
function validateCharterEquipment(charter) {
  const rod = charter.equipment?.rod?.item;
  const reel = charter.equipment?.reel?.item;
  const line = charter.equipment?.line?.item;
  if (!rod || !reel || !line) {
    throw new Error(`${charter.name} must supply a rod, reel and mainline.`);
  }

  const minLineKg = Number(rod.minLineKg);
  const maxLineKg = Number(rod.maxLineKg);
  const breakingStrainKg = Number(line.breakingStrainKg);
  if (!Number.isFinite(minLineKg) || minLineKg <= 0
    || !Number.isFinite(maxLineKg) || maxLineKg < minLineKg) {
    throw new Error(`${charter.name}: ${rod.name} has an incomplete metric line rating.`);
  }
  if (!Number.isFinite(breakingStrainKg) || breakingStrainKg <= 0) {
    throw new Error(`${charter.name}: supplied mainline has no valid metric breaking strain.`);
  }
  if (breakingStrainKg < minLineKg || breakingStrainKg > maxLineKg) {
    throw new Error(
      `${charter.name}: ${breakingStrainKg.toFixed(1)} kg supplied line is outside `
      + `${rod.name}'s ${minLineKg.toFixed(1)}–${maxLineKg.toFixed(1)} kg rating.`,
    );
  }

  const rodSystem = rod.system || 'spinning';
  const reelSystem = reel.system || 'spinning';
  if (rod.requiresReel && rodSystem !== reelSystem) {
    throw new Error(`${charter.name}: ${rod.name} and ${reel.name} use incompatible reel systems.`);
  }

  if (rodSystem === 'overhead') {
    const minReelDragKg = Number(rod.minReelDragKg) || 0;
    const maxDragKg = Number(reel.maxDragKg);
    const maxGameLineKg = Number(reel.maxGameLineKg);
    const monoCapacityKg = Number(reel.monoCapacityKg);
    if (!Number.isFinite(maxDragKg) || maxDragKg < minReelDragKg) {
      throw new Error(`${charter.name}: ${reel.name} does not meet ${rod.name}'s minimum reel drag.`);
    }
    if (!Number.isFinite(maxGameLineKg) || maxGameLineKg < breakingStrainKg) {
      throw new Error(`${charter.name}: ${reel.name} is not rated for its supplied ${breakingStrainKg.toFixed(1)} kg game line.`);
    }
    if (line.lineType === 'mono' && (!Number.isFinite(monoCapacityKg) || monoCapacityKg < breakingStrainKg)) {
      throw new Error(`${charter.name}: ${reel.name} does not have enough monofilament capacity for its supplied line.`);
    }
  }

  const lure = charter.presentation?.mode === 'lure' ? charter.presentation.item : null;
  if (lure) {
    const lureWeightG = Number(lure.weightG);
    const isTrollingStyle = ['trolling_minnow', 'trolling_skirt', 'trolling_swimbait'].includes(lure.lureStyle);
    if (rodSystem === 'overhead' && !isTrollingStyle) {
      throw new Error(`${charter.name}: overhead game rods require a trolling lure.`);
    }
    if (Number.isFinite(lureWeightG) && lureWeightG > 0) {
      const maxWeightG = rodSystem === 'overhead'
        ? Number(rod.maxTrollWeightG)
        : ['jig', 'squid_jig', 'slow_pitch_jig', 'micro_jig'].includes(lure.lureStyle)
          ? Number(rod.maxJigWeightG || rod.maxLureWeightG)
          : Number(rod.maxLureWeightG);
      if (!Number.isFinite(maxWeightG) || maxWeightG <= 0 || lureWeightG > maxWeightG) {
        throw new Error(`${charter.name}: ${lure.name} exceeds ${rod.name}'s lure-weight rating.`);
      }
    }
  }

  return true;
}

for (const charter of charters) validateCharterEquipment(charter);

const byId = new Map(charters.map((charter) => [charter.id, charter]));
const gearLabels = new Map();
for (const charter of charters) {
  gearLabels.set(charter.gearRecord.rodId, charter.equipment.rod.item.name);
  gearLabels.set(charter.gearRecord.reelId, charter.equipment.reel.item.name);
}

module.exports = { charters, byId, gearLabels, validateCharterEquipment };
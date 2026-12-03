const weightModels = require('../weightModels');

const liveBaitSpecs = {
  // Small baitfish, suitable for Sabiki collection and light live-bait outfits.
  yellowtail_scad: [12, 25], common_jack_mackerel: [12, 28], blue_mackerel: [12, 30],
  australian_herring: [12, 24], australian_sardine: [8, 18], australian_anchovy: [7, 15],
  eastern_sea_garfish: [15, 28], southern_garfish: [15, 27], yelloweye_mullet: [12, 28],
  redbait: [15, 30],
  // Medium and large live baits. These are generally caught on ordinary tackle, not Sabiki.
  yellowfin_bream: [18, 42], black_bream: [18, 40], western_yellowfin_bream: [18, 40],
  tarwhine: [18, 38], luderick: [20, 45],
  sea_mullet: [25, 70], tailor: [20, 70], eastern_australian_salmon: [20, 65], western_australian_salmon: [20, 60],
  australian_bonito: [25, 70], silver_trevally: [20, 60], yellowtail_pike: [20, 50], barracouta: [35, 110],
  snapper: [25, 70], dusky_flathead: [25, 65], bluespotted_flathead: [20, 55], mulloway: [40, 150],
  yellowtail_kingfish: [30, 150], spanish_mackerel: [35, 145], school_mackerel: [25, 65], spotted_mackerel: [25, 70],
  queenfish: [30, 80], brassy_trevally: [25, 65], bigeye_trevally: [25, 70], giant_trevally: [40, 135],
  snook: [30, 90], barramundi: [35, 85], blue_threadfin: [35, 90], king_threadfin: [40, 110],
  samsonfish: [40, 120], cobia: [40, 130], blue_warehou: [30, 75], silver_warehou: [30, 70],
  // More whole-catch transfer choices. These are stored at their actual caught size.
  southern_sand_flathead: [20, 55], tiger_flathead: [20, 58], rock_blackfish: [25, 55],
  john_dory: [25, 60], teraglin: [30, 80], ocean_jacket: [25, 55],
  banded_morwong: [30, 60], grey_morwong: [30, 60], blue_morwong: [35, 75],
  pearl_perch: [30, 60], redfish: [25, 45], bight_redfish: [25, 50],
  coral_trout: [30, 70], baldchin_groper: [30, 65], bluespotted_emperor: [25, 55],
  spangled_emperor: [30, 65], redthroat_emperor: [28, 60], redspot_emperor: [25, 55],
  painted_sweetlips: [30, 60], goldband_snapper: [30, 60], golden_snapper: [30, 65],
  crimson_snapper: [25, 55], saddletail_snapper: [30, 65], stripey_snapper: [20, 45],
  brownstripe_snapper: [20, 45], moses_perch: [20, 48], longnose_emperor: [28, 65],
  blackspot_tuskfish: [28, 60], venus_tuskfish: [25, 55], blue_eye_trevalla: [35, 75],
  gemfish: [35, 80], pink_ling: [35, 90], deepwater_flathead: [25, 65],
  blue_grenadier: [35, 75], rankin_cod: [35, 80], red_emperor: [35, 80],
  bar_cod: [40, 90], mahi_mahi: [35, 80], rainbow_runner: [35, 75],
  // Squid are also viable live baits for larger pelagics and predatory fish.
  southern_calamari: [12, 38], goulds_squid: [12, 35], bigfin_reef_squid: [12, 32],
  broad_squid: [8, 25], pencil_squid: [10, 25], diamondback_squid: [20, 45],
};

// Species in these feeding groups can be transferred to live-bait storage
// when their caught size is suitable. Explicit liveBaitSpecs always take priority.
const autoLiveBaitProfiles = new Set([
  'bream', 'whiting', 'flathead', 'weed', 'garfish', 'jack', 'tailor',
  'pelagic', 'mackerel', 'snapper', 'reef', 'wrasse', 'threadfin',
]);

const noAutoLiveBaitSpecies = new Set([
  // Apex/large predators are targets for live bait rather than general baitfish.
  'longtail_tuna', 'yellowfin_tuna', 'bigeye_tuna', 'albacore', 'southern_bluefin_tuna',
  'striped_marlin', 'black_marlin', 'swordfish', 'sailfish', 'wahoo',
  'bronze_whaler', 'australian_blacktip_shark', 'gummy_shark', 'spotted_wobbegong', 'port_jackson_shark',
  'great_barracuda',
]);

function resolveLiveBaitSpec(id, profile, minLengthCm, maxLengthCm) {
  if (liveBaitSpecs[id]) return liveBaitSpecs[id];
  if (!autoLiveBaitProfiles.has(profile) || noAutoLiveBaitSpecies.has(id)) return null;

  const min = Math.max(10, Number(minLengthCm));
  const max = Math.min(55, Number(maxLengthCm));
  return Number.isFinite(min) && Number.isFinite(max) && max - min >= 8
    ? [Math.round(min), Math.round(max)]
    : null;
}

const sabikiSpecs = {
  // Light rigs: traditional small baitfish sizes.
  yellowtail_scad: [12, 24], common_jack_mackerel: [12, 24], blue_mackerel: [12, 24],
  australian_herring: [12, 23], australian_sardine: [8, 18], australian_anchovy: [7, 15],
  eastern_sea_garfish: [15, 25], southern_garfish: [15, 25], yelloweye_mullet: [12, 23], redbait: [15, 25],
  // Medium/heavy rigs: larger forage fish. The Sabiki rig's own size bracket
  // determines which part of these species ranges can actually be selected.
  sea_mullet: [25, 70], tailor: [20, 70], eastern_australian_salmon: [20, 65],
  western_australian_salmon: [20, 60], australian_bonito: [25, 70], silver_trevally: [20, 60],
  barracouta: [35, 85], snapper: [25, 70], mulloway: [40, 100],
  yellowtail_kingfish: [30, 90], spanish_mackerel: [35, 90], queenfish: [30, 80],
  giant_trevally: [40, 100], barramundi: [35, 85], blue_threadfin: [35, 90],
  king_threadfin: [40, 100], samsonfish: [40, 100], cobia: [40, 100], snook: [30, 90],
};

const speciesLiveBaitPreferences = {
  yellowtail_kingfish: { yellowtail_scad: 1.7, blue_mackerel: 1.8, common_jack_mackerel: 1.6, australian_bonito: 1.45, sea_mullet: 1.1 },
  spanish_mackerel: { blue_mackerel: 1.9, yellowtail_scad: 1.7, common_jack_mackerel: 1.6, australian_bonito: 1.7, eastern_australian_salmon: 1.3 },
  school_mackerel: { blue_mackerel: 1.8, yellowtail_scad: 1.6, australian_herring: 1.4 },
  spotted_mackerel: { blue_mackerel: 1.9, yellowtail_scad: 1.7, australian_bonito: 1.6 },
  giant_trevally: { australian_bonito: 1.7, blue_mackerel: 1.5, yellowtail_scad: 1.45, sea_mullet: 1.55, tailor: 1.35, southern_calamari: 1.2, goulds_squid: 1.1 },
  mulloway: { sea_mullet: 1.9, yelloweye_mullet: 1.6, yellowtail_scad: 1.45, australian_herring: 1.25, australian_bonito: 1.2, southern_calamari: 1.2, goulds_squid: 1.05 },
  cobia: { sea_mullet: 1.7, australian_bonito: 1.65, yellowtail_scad: 1.55, blue_mackerel: 1.5, yellowtail_kingfish: 1.35, southern_calamari: 1.2 },
  mahi_mahi: { australian_bonito: 1.5, blue_mackerel: 1.55, yellowtail_scad: 1.4, australian_herring: 1.25, southern_calamari: 1.25, goulds_squid: 1.1 },
  barramundi: { sea_mullet: 1.7, yelloweye_mullet: 1.5, eastern_sea_garfish: 1.35, yellowtail_scad: 1.3, australian_herring: 1.2, southern_calamari: 1.05 },
  mangrove_jack: { yellowtail_scad: 1.55, yelloweye_mullet: 1.4, australian_herring: 1.25, southern_calamari: 1.1 },
  dusky_flathead: { yellowtail_scad: 1.45, yelloweye_mullet: 1.35, australian_herring: 1.25, southern_calamari: 1.1 },
  coral_trout: { yellowtail_scad: 1.5, blue_mackerel: 1.35, australian_herring: 1.2, southern_calamari: 1.3, goulds_squid: 1.15 },
  john_dory: { australian_herring: 1.45, yellowtail_scad: 1.4, australian_sardine: 1.3, southern_calamari: 1.25 },
  longtail_tuna: { blue_mackerel: 1.9, yellowtail_scad: 1.8, common_jack_mackerel: 1.7, australian_bonito: 1.7, eastern_australian_salmon: 1.55, sea_mullet: 1.45, tailor: 1.35, yellowtail_kingfish: 1.3, spanish_mackerel: 1.25, southern_calamari: 1.2, goulds_squid: 1.05 },
  yellowfin_tuna: { blue_mackerel: 1.9, common_jack_mackerel: 1.8, australian_bonito: 1.8, yellowtail_scad: 1.7, eastern_australian_salmon: 1.5, sea_mullet: 1.55, tailor: 1.45, yellowtail_kingfish: 1.65, spanish_mackerel: 1.55, giant_trevally: 1.4, cobia: 1.35, barracouta: 1.3, southern_calamari: 1.35, goulds_squid: 1.25, diamondback_squid: 1.15 },
  bigeye_tuna: { blue_mackerel: 1.9, common_jack_mackerel: 1.8, australian_bonito: 1.8, sea_mullet: 1.55, tailor: 1.4, yellowtail_kingfish: 1.6, spanish_mackerel: 1.5, giant_trevally: 1.35, cobia: 1.3, barracouta: 1.3, southern_calamari: 1.3, goulds_squid: 1.2 },
  albacore: { blue_mackerel: 1.8, yellowtail_scad: 1.6, australian_herring: 1.5, australian_bonito: 1.4, southern_calamari: 1.1 },
  southern_bluefin_tuna: { blue_mackerel: 2.0, australian_bonito: 1.9, common_jack_mackerel: 1.8, sea_mullet: 1.7, eastern_australian_salmon: 1.6, tailor: 1.45, yellowtail_kingfish: 1.7, spanish_mackerel: 1.6, giant_trevally: 1.45, cobia: 1.4, barracouta: 1.35, southern_calamari: 1.35, goulds_squid: 1.25 },
  swordfish: { blue_mackerel: 1.9, yellowtail_scad: 1.8, common_jack_mackerel: 1.7, australian_herring: 1.55, australian_sardine: 1.5, australian_anchovy: 1.35, australian_bonito: 1.25, yellowtail_kingfish: 1.2, spanish_mackerel: 1.15, southern_calamari: 1.45, goulds_squid: 1.3, barracouta: 0.8, sea_mullet: 0.35 },
  striped_marlin: { australian_bonito: 1.9, blue_mackerel: 1.8, sea_mullet: 1.65, eastern_australian_salmon: 1.6, barracouta: 1.6, yellowtail_kingfish: 1.75, spanish_mackerel: 1.65, giant_trevally: 1.55, cobia: 1.5, mulloway: 1.35, southern_calamari: 1.4, goulds_squid: 1.25, diamondback_squid: 1.2 },
  black_marlin: { australian_bonito: 2.0, sea_mullet: 1.9, blue_mackerel: 1.8, barracouta: 1.8, eastern_australian_salmon: 1.7, yellowtail_kingfish: 1.9, spanish_mackerel: 1.8, giant_trevally: 1.75, cobia: 1.7, mulloway: 1.6, samsonfish: 1.55, southern_calamari: 1.45, goulds_squid: 1.35, diamondback_squid: 1.25 },
  sailfish: { blue_mackerel: 1.8, australian_bonito: 1.75, yellowtail_scad: 1.6, sea_mullet: 1.55, eastern_australian_salmon: 1.5, yellowtail_kingfish: 1.35, australian_herring: 1.25, southern_calamari: 1.25, goulds_squid: 1.15 },
  wahoo: { blue_mackerel: 1.9, australian_bonito: 1.85, yellowtail_scad: 1.6, barracouta: 1.4 },
  // Shark encounter weights are deliberately unchanged. Their large-prey profile
  // affects prey choice only after a shark has already been selected as a bite.
  bronze_whaler: { mulloway: 2.0, giant_trevally: 2.0, yellowtail_kingfish: 2.0, sea_mullet: 2.0, snapper: 1.75, samsonfish: 1.9, cobia: 1.95, spanish_mackerel: 1.85, king_threadfin: 1.8, blue_threadfin: 1.6, australian_bonito: 1.65, eastern_australian_salmon: 1.6, barracouta: 1.85, silver_trevally: 1.5, blue_mackerel: 1.2, southern_calamari: 1.45, goulds_squid: 1.4, diamondback_squid: 1.35 },
  australian_blacktip_shark: { mulloway: 1.9, sea_mullet: 1.95, giant_trevally: 1.9, yellowtail_kingfish: 1.9, snapper: 1.7, samsonfish: 1.8, cobia: 1.85, spanish_mackerel: 1.75, king_threadfin: 1.7, australian_bonito: 1.6, tailor: 1.55, blue_mackerel: 1.3, yellowtail_scad: 1.0, southern_calamari: 1.4, goulds_squid: 1.35, diamondback_squid: 1.3 },
  gummy_shark: { yelloweye_mullet: 1.6, australian_herring: 1.5, blue_mackerel: 1.45, sea_mullet: 1.4, tailor: 1.2 },
  spotted_wobbegong: { dusky_flathead: 1.8, snapper: 1.75, sea_mullet: 1.6, mulloway: 1.55, yelloweye_mullet: 1.5, blue_mackerel: 1.4, australian_herring: 1.3, bluespotted_flathead: 1.25 },
  port_jackson_shark: { australian_herring: 1.35, yelloweye_mullet: 1.3, australian_sardine: 1.25, yellowfin_bream: 1.2, black_bream: 1.15 },
  // Large oceanic squid are predators of substantial fish, not just small baitfish.
  giant_squid: { yellowtail_kingfish: 1.35, spanish_mackerel: 1.3, giant_trevally: 1.3, cobia: 1.25, mulloway: 1.15, samsonfish: 1.1, king_threadfin: 1.05, barracouta: 1.0, australian_bonito: 1.0 },
  colossal_squid: { yellowtail_kingfish: 1.5, spanish_mackerel: 1.4, giant_trevally: 1.45, cobia: 1.4, mulloway: 1.3, samsonfish: 1.2, king_threadfin: 1.15, barracouta: 1.1, australian_bonito: 1.05 },
};

const speciesLiveBaitSizePreferenceCm = {
  yellowtail_kingfish: [25, 50], spanish_mackerel: [25, 45], school_mackerel: [18, 35], spotted_mackerel: [20, 40],
  longtail_tuna: [25, 60], yellowfin_tuna: [40, 75], bigeye_tuna: [40, 75], albacore: [20, 35], southern_bluefin_tuna: [45, 85],
  swordfish: [30, 150], striped_marlin: [45, 150], black_marlin: [50, 150], sailfish: [25, 100], wahoo: [25, 45],
  bronze_whaler: [55, 150], australian_blacktip_shark: [45, 125], gummy_shark: [25, 55], spotted_wobbegong: [30, 70], port_jackson_shark: [10, 30],
  dusky_flathead: [12, 28], mangrove_jack: [15, 35], barramundi: [20, 40], mulloway: [35, 65], snapper: [18, 40],
  southern_calamari: [5, 15], goulds_squid: [5, 18], bigfin_reef_squid: [5, 15],
  giant_squid: [45, 120], colossal_squid: [55, 150], dana_octopus_squid: [15, 40], giant_warty_squid: [12, 35],
};

// Minimum predator length as a multiple of the actual live-bait length.
// Fish predators generally require a fish at least 2.5x the prey length.
// Giant/colossal squid use mantle-length ratios instead, since mantle length
// is not directly comparable to the total length of a whole live fish.
const liveBaitMinPredatorLengthRatios = {
  yellowtail_kingfish: 2.5,
  spanish_mackerel: 2.5,
  school_mackerel: 2.6,
  spotted_mackerel: 2.6,
  longtail_tuna: 2.5,
  yellowfin_tuna: 2.5,
  bigeye_tuna: 2.5,
  albacore: 2.7,
  southern_bluefin_tuna: 2.5,
  swordfish: 2.5,
  striped_marlin: 2.0,
  black_marlin: 2.0,
  sailfish: 2.6,
  wahoo: 2.6,
  bronze_whaler: 1.7,
  australian_blacktip_shark: 1.7,
  giant_squid: 0.8,
  colossal_squid: 0.65,
  gummy_shark: 2.5,
  spotted_wobbegong: 2.5,
  port_jackson_shark: 2.6,
};

// Wire/abrasion protection is reserved for species that can genuinely cut or
// abrade ordinary line; small scads, herring and bait mackerel are not treated
// as toothy predators simply because they share a broad fish profile.
const liveBaitMaxPreyLengthCm = {
  // Medium predators: whole live baits are limited to plausible prey sizes.
  yellowtail_kingfish: 50, spanish_mackerel: 45, school_mackerel: 35, spotted_mackerel: 40,
  longtail_tuna: 60, albacore: 35, swordfish: 150, sailfish: 100, wahoo: 45,
  giant_trevally: 45, cobia: 50, mulloway: 45, samsonfish: 45,
  great_barracuda: 45, barramundi: 40, king_threadfin: 45, blue_threadfin: 40,
  mahi_mahi: 40, queenfish: 40, rainbow_runner: 40, coral_trout: 35, john_dory: 30,
  dusky_flathead: 28, bluespotted_flathead: 25, southern_sand_flathead: 25, tiger_flathead: 25,
  snapper: 35, black_jewfish: 45,

  // These genuinely large predators can accept large whole fish. They are not
  // made more common: their species encounter weights remain untouched.
  bronze_whaler: 150, australian_blacktip_shark: 125,
  yellowfin_tuna: 75, bigeye_tuna: 75, southern_bluefin_tuna: 85,
  striped_marlin: 150, black_marlin: 150,
  giant_squid: 120, colossal_squid: 150,

  // Smaller sharks are intentionally capped much lower than large whalers.
  gummy_shark: 35, spotted_wobbegong: 40, port_jackson_shark: 22,

  // Most squid take modest prey; the two giant oceanic species have their own larger-prey ceilings.
  southern_calamari: 15, goulds_squid: 18, bigfin_reef_squid: 15, broad_squid: 12,
  pencil_squid: 14, luminous_bay_squid: 10, northwest_pink_squid: 16, singhalese_squid: 16,
  southern_ocean_arrow_squid: 22, neon_flying_squid: 25, diamondback_squid: 30,
  giant_warty_squid: 35, giant_squid: 120, colossal_squid: 150, dana_octopus_squid: 45, spear_squid: 18,
};

const toothySpeciesIds = new Set([
  'tailor', 'snook', 'yellowtail_pike', 'barracouta', 'spanish_mackerel',
  'school_mackerel', 'spotted_mackerel', 'grey_mackerel', 'wahoo',
  'great_barracuda', 'bronze_whaler', 'australian_blacktip_shark',
  'spotted_wobbegong',
]);

const liveBaitProfiles = {
  bream: { yellowtail_scad: 0.8, australian_herring: 0.9, australian_sardine: 0.7, yelloweye_mullet: 0.8 },
  whiting: { australian_herring: 0.5, australian_sardine: 0.45 },
  flathead: { yellowtail_scad: 1.25, australian_herring: 1.1, yelloweye_mullet: 1.15, australian_sardine: 0.9, southern_calamari: 0.95, goulds_squid: 0.85 },
  weed: { yelloweye_mullet: 0.7 },
  garfish: { australian_sardine: 0.6 },
  jack: { yellowtail_scad: 1.65, common_jack_mackerel: 1.2, blue_mackerel: 1.25, yelloweye_mullet: 1.35, eastern_sea_garfish: 1.1, southern_calamari: 1.15 },
  tailor: { australian_herring: 1.35, australian_sardine: 1.4, yellowtail_scad: 1.2, eastern_sea_garfish: 0.9 },
  pelagic: { yellowtail_scad: 1.5, blue_mackerel: 1.45, australian_herring: 1.3, australian_sardine: 1.25, australian_anchovy: 1.1, southern_calamari: 1.05, goulds_squid: 0.95 },
  mackerel: { yellowtail_scad: 1.5, blue_mackerel: 1.55, common_jack_mackerel: 1.35, australian_herring: 1.15 },
  snapper: { yellowtail_scad: 1.35, blue_mackerel: 1.2, yelloweye_mullet: 1.2, australian_herring: 1.0, southern_calamari: 1.25, goulds_squid: 1.1 },
  reef: { yellowtail_scad: 1.35, blue_mackerel: 1.25, australian_herring: 0.9, australian_sardine: 1.0, southern_calamari: 1.25, goulds_squid: 1.1 },
  bottom: { yellowtail_scad: 0.9, yelloweye_mullet: 0.9, australian_herring: 0.75, australian_sardine: 0.8, southern_calamari: 1.1, goulds_squid: 1.0 },
  tuna: { yellowtail_scad: 1.5, blue_mackerel: 1.55, australian_sardine: 1.4, australian_anchovy: 1.15, australian_bonito: 1.55, sea_mullet: 1.25, southern_calamari: 1.25, goulds_squid: 1.15 },
  marlin: { yellowtail_scad: 1.2, blue_mackerel: 1.4, australian_sardine: 1.25, australian_bonito: 1.7, sea_mullet: 1.45, barracouta: 1.45, southern_calamari: 1.3, goulds_squid: 1.2 },
  wrasse: { yelloweye_mullet: 0.5 },
  threadfin: { yelloweye_mullet: 1.4, yellowtail_scad: 1.1, australian_herring: 0.9, southern_calamari: 0.9 },
  // Squid actively hunt small fish; preference scores stay moderate and do not
  // alter how often squid are encountered in the catch pool.
  squid: { australian_anchovy: 1.15, australian_sardine: 1.1, australian_herring: 1.05, yellowtail_scad: 0.95, common_jack_mackerel: 0.8, blue_mackerel: 0.7 },
};

const rigProfiles = {
  bream: { float: 1.35, running_sinker: 1.3, paternoster: 0.9, surf_paternoster: 0.65 },
  whiting: { running_sinker: 1.45, paternoster: 1.25, surf_paternoster: 1.25, float: 0.8 },
  flathead: { running_sinker: 1.5, paternoster: 1.25, surf_paternoster: 1.05, float: 0.8 },
  weed: { float: 1.7, running_sinker: 0.75, paternoster: 0.65 },
  garfish: { float: 1.8, running_sinker: 0.75, paternoster: 0.7 },
  jack: { running_sinker: 1.3, paternoster: 1.15, float: 0.8 },
  tailor: { paternoster: 1.3, surf_paternoster: 1.25, running_sinker: 1.1, float: 0.65 },
  pelagic: { running_sinker: 1.25, paternoster: 1.0, surf_paternoster: 0.95 },
  mackerel: { running_sinker: 1.25, paternoster: 1.05 },
  snapper: { paternoster: 1.45, running_sinker: 1.3, surf_paternoster: 0.85 },
  reef: { paternoster: 1.55, running_sinker: 1.2 },
  bottom: { paternoster: 1.6, running_sinker: 1.3, surf_paternoster: 1.0 },
  tuna: { running_sinker: 1.1, paternoster: 0.85 },
  marlin: { running_sinker: 1.0 },
  wrasse: { running_sinker: 1.25, float: 0.9, paternoster: 0.8 },
  threadfin: { running_sinker: 1.35, paternoster: 1.2, float: 0.8 },
  squid: {},
};

const baitProfiles = {
  bream: { bread: 1.7, prawn: 1.5, worm: 1.35, yabbies: 1.25, pilchard: 0.8 },
  whiting: { worm: 1.9, yabbies: 1.5, prawn: 1.35, bread: 0.65, squid: 0.4 },
  flathead: { prawn: 1.45, pilchard: 1.3, squid: 1.2, whitebait: 1.15, worm: 0.75 },
  weed: { green_weed: 2.0, bread: 1.0, prawn: 0.35 },
  garfish: { bread: 1.9, pilchard: 1.1, whitebait: 0.9, worm: 0.6 },
  jack: { prawn: 1.55, pilchard: 1.4, squid: 1.25, whitebait: 1.1, yabbies: 0.9 },
  tailor: { pilchard: 1.7, whitebait: 1.5, squid: 1.0, prawn: 0.6 },
  pelagic: { pilchard: 1.55, whitebait: 1.5, squid: 0.8, prawn: 0.4 },
  mackerel: { pilchard: 1.65, whitebait: 1.5, squid: 0.8 },
  snapper: { pilchard: 1.55, squid: 1.5, prawn: 1.3, whitebait: 1.0, worm: 0.45 },
  reef: { pilchard: 1.5, squid: 1.65, prawn: 1.2, whitebait: 0.9, yabbies: 0.7 },
  bottom: { squid: 1.75, pilchard: 1.4, prawn: 1.15, whitebait: 0.9 },
  tuna: { pilchard: 1.7, whitebait: 1.6, squid: 0.7 },
  marlin: { pilchard: 1.4, squid: 1.25, whitebait: 1.0 },
  wrasse: { prawn: 1.5, squid: 1.25, yabbies: 1.2, worm: 0.9 },
  threadfin: { prawn: 1.5, pilchard: 1.35, whitebait: 1.25, squid: 0.8 },
  squid: { prawn: 0.65, pilchard: 0.55, whitebait: 0.45 },
};

const lureProfiles = {
  forage: [
    { styles: ['micro_jig', 'metal_slice'], minMm: 20, maxMm: 55, attraction: 0.78, sizeBiasFactor: 0.95 },
    { styles: ['grub', 'soft_plastic'], minMm: 20, maxMm: 45, attraction: 0.62, sizeBiasFactor: 0.97 },
  ],
  bream: [
    { styles: ['crankbait', 'hardbody'], minMm: 25, maxMm: 55, attraction: 1.65, sizeBiasFactor: 0.94 },
    { styles: ['soft_plastic', 'grub'], minMm: 25, maxMm: 65, attraction: 1.48, sizeBiasFactor: 0.93 },
    { styles: ['surface', 'walking_bait', 'popper'], minMm: 35, maxMm: 70, attraction: 1.28, sizeBiasFactor: 0.95 },
    { styles: ['lipless_crank', 'vibe', 'blade'], minMm: 30, maxMm: 60, attraction: 1.18, sizeBiasFactor: 0.96 },
  ],
  whiting: [
    { styles: ['walking_bait', 'surface', 'popper'], minMm: 25, maxMm: 65, attraction: 1.55, sizeBiasFactor: 0.91 },
    { styles: ['soft_plastic', 'grub'], minMm: 25, maxMm: 50, attraction: 1.12, sizeBiasFactor: 0.96 },
  ],
  flathead: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 45, maxMm: 115, attraction: 1.9, sizeBiasFactor: 0.75 },
    { styles: ['jerk_shad', 'jerkbait', 'minnow'], minMm: 50, maxMm: 120, attraction: 1.55, sizeBiasFactor: 0.82 },
    { styles: ['vibe', 'squid_vibe', 'lipless_crank'], minMm: 45, maxMm: 110, attraction: 1.38, sizeBiasFactor: 0.85 },
  ],
  weed: [], garfish: [],
  jack: [
    { styles: ['jerkbait', 'minnow', 'hardbody'], minMm: 65, maxMm: 130, attraction: 1.78, sizeBiasFactor: 0.78 },
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 65, maxMm: 140, attraction: 1.65, sizeBiasFactor: 0.77 },
    { styles: ['popper', 'walking_bait'], minMm: 60, maxMm: 110, attraction: 1.3, sizeBiasFactor: 0.86 },
    { styles: ['vibe', 'lipless_crank'], minMm: 45, maxMm: 100, attraction: 1.22, sizeBiasFactor: 0.88 },
  ],
  tailor: [
    { styles: ['metal_slice'], minMm: 35, maxMm: 110, attraction: 1.9, sizeBiasFactor: 0.77 },
    { styles: ['minnow', 'jerkbait', 'twitchbait', 'hardbody'], minMm: 60, maxMm: 135, attraction: 1.62, sizeBiasFactor: 0.82 },
    { styles: ['stickbait', 'popper', 'walking_bait'], minMm: 55, maxMm: 135, attraction: 1.5, sizeBiasFactor: 0.84 },
  ],
  pelagic: [
    { styles: ['metal_slice', 'micro_jig', 'jig'], minMm: 45, maxMm: 150, attraction: 1.78, sizeBiasFactor: 0.74 },
    { styles: ['stickbait', 'twitchbait', 'minnow', 'jerkbait'], minMm: 70, maxMm: 180, attraction: 1.62, sizeBiasFactor: 0.77 },
    { styles: ['popper', 'walking_bait'], minMm: 70, maxMm: 170, attraction: 1.38, sizeBiasFactor: 0.82 },
  ],
  mackerel: [
    { styles: ['metal_slice', 'micro_jig', 'jig'], minMm: 50, maxMm: 150, attraction: 1.88, sizeBiasFactor: 0.71 },
    { styles: ['trolling_minnow', 'minnow', 'jerkbait', 'hardbody'], minMm: 90, maxMm: 190, attraction: 1.72, sizeBiasFactor: 0.75 },
    { styles: ['stickbait', 'twitchbait'], minMm: 75, maxMm: 180, attraction: 1.58, sizeBiasFactor: 0.76 },
  ],
  snapper: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 60, maxMm: 155, attraction: 1.7, sizeBiasFactor: 0.76 },
    { styles: ['slow_pitch_jig', 'jig', 'micro_jig'], minMm: 45, maxMm: 150, attraction: 1.58, sizeBiasFactor: 0.8 },
    { styles: ['squid_vibe', 'vibe', 'lipless_crank'], minMm: 55, maxMm: 130, attraction: 1.38, sizeBiasFactor: 0.85 },
    { styles: ['jerk_shad'], minMm: 65, maxMm: 140, attraction: 1.3, sizeBiasFactor: 0.84 },
  ],
  reef: [
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 60, maxMm: 150, attraction: 1.72, sizeBiasFactor: 0.77 },
    { styles: ['slow_pitch_jig', 'jig', 'micro_jig'], minMm: 45, maxMm: 160, attraction: 1.62, sizeBiasFactor: 0.77 },
    { styles: ['squid_vibe', 'vibe', 'lipless_crank'], minMm: 60, maxMm: 140, attraction: 1.35, sizeBiasFactor: 0.85 },
    { styles: ['minnow', 'jerkbait'], minMm: 65, maxMm: 125, attraction: 1.15, sizeBiasFactor: 0.88 },
  ],
  bottom: [
    { styles: ['slow_pitch_jig', 'jig'], minMm: 50, maxMm: 170, attraction: 1.72, sizeBiasFactor: 0.76 },
    { styles: ['squid_vibe', 'vibe'], minMm: 60, maxMm: 150, attraction: 1.4, sizeBiasFactor: 0.84 },
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 70, maxMm: 145, attraction: 1.28, sizeBiasFactor: 0.86 },
  ],
  tuna: [
    { styles: ['metal_slice', 'jig', 'slow_pitch_jig'], minMm: 65, maxMm: 190, attraction: 1.9, sizeBiasFactor: 0.68 },
    { styles: ['stickbait', 'twitchbait', 'minnow', 'jerkbait'], minMm: 85, maxMm: 200, attraction: 1.72, sizeBiasFactor: 0.72 },
    { styles: ['trolling_minnow'], minMm: 110, maxMm: 200, attraction: 1.65, sizeBiasFactor: 0.7 },
    { styles: ['popper'], minMm: 100, maxMm: 190, attraction: 1.4, sizeBiasFactor: 0.74 },
  ],
  marlin: [
    { styles: ['trolling_minnow'], minMm: 110, maxMm: 210, attraction: 1.85, sizeBiasFactor: 0.65 },
    { styles: ['stickbait', 'popper'], minMm: 110, maxMm: 200, attraction: 1.48, sizeBiasFactor: 0.68 },
    { styles: ['metal_slice', 'jig'], minMm: 100, maxMm: 180, attraction: 1.08, sizeBiasFactor: 0.74 },
  ],
  wrasse: [
    { styles: ['grub', 'creature_bait', 'soft_plastic'], minMm: 35, maxMm: 100, attraction: 1.48, sizeBiasFactor: 0.88 },
    { styles: ['crankbait', 'jerkbait', 'hardbody'], minMm: 35, maxMm: 90, attraction: 1.25, sizeBiasFactor: 0.9 },
    { styles: ['slow_pitch_jig', 'micro_jig', 'jig'], minMm: 30, maxMm: 90, attraction: 1.12, sizeBiasFactor: 0.9 },
  ],
  threadfin: [
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 55, maxMm: 130, attraction: 1.62, sizeBiasFactor: 0.81 },
    { styles: ['vibe', 'squid_vibe', 'lipless_crank'], minMm: 55, maxMm: 120, attraction: 1.48, sizeBiasFactor: 0.83 },
    { styles: ['minnow', 'jerkbait', 'twitchbait'], minMm: 65, maxMm: 140, attraction: 1.3, sizeBiasFactor: 0.85 },
  ],
};

// Species-level overrides make lure choice more meaningful than the old shared
// family-only profiles. The remaining species inherit a sensible family profile.

function buildProfilePreferences(profile, sizeScale = 1, attractionScale = 1) {
  return (lureProfiles[profile] || []).map((entry) => ({
    ...entry,
    styles: [...entry.styles],
    minMm: Math.max(18, Math.round(entry.minMm * sizeScale)),
    maxMm: Math.max(Math.round(entry.minMm * sizeScale) + 8, Math.round(entry.maxMm * sizeScale)),
    attraction: Number((entry.attraction * attractionScale).toFixed(2)),
  }));
}

const speciesLurePreferences = {
  yellowfin_bream: [
    { styles: ['crankbait'], minMm: 25, maxMm: 45, attraction: 1.85, sizeBiasFactor: 0.95 },
    { styles: ['grub', 'soft_plastic'], minMm: 30, maxMm: 60, attraction: 1.55, sizeBiasFactor: 0.93 },
    { styles: ['walking_bait', 'surface'], minMm: 35, maxMm: 60, attraction: 1.45, sizeBiasFactor: 0.95 },
    { styles: ['lipless_crank', 'blade'], minMm: 35, maxMm: 60, attraction: 1.2, sizeBiasFactor: 0.96 },
  ],
  black_bream: [
    { styles: ['crankbait'], minMm: 25, maxMm: 45, attraction: 1.9, sizeBiasFactor: 0.95 },
    { styles: ['grub', 'soft_plastic'], minMm: 28, maxMm: 55, attraction: 1.6, sizeBiasFactor: 0.94 },
    { styles: ['walking_bait', 'surface'], minMm: 35, maxMm: 60, attraction: 1.4, sizeBiasFactor: 0.95 },
  ],
  western_yellowfin_bream: [
    { styles: ['crankbait', 'jerkbait'], minMm: 28, maxMm: 55, attraction: 1.72, sizeBiasFactor: 0.94 },
    { styles: ['grub', 'soft_plastic'], minMm: 30, maxMm: 60, attraction: 1.5, sizeBiasFactor: 0.94 },
  ],
  tarwhine: [
    { styles: ['crankbait'], minMm: 30, maxMm: 50, attraction: 1.62, sizeBiasFactor: 0.95 },
    { styles: ['grub', 'soft_plastic'], minMm: 30, maxMm: 60, attraction: 1.42, sizeBiasFactor: 0.94 },
  ],
  dusky_flathead: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 65, maxMm: 120, attraction: 1.95, sizeBiasFactor: 0.72 },
    { styles: ['jerk_shad'], minMm: 70, maxMm: 130, attraction: 1.75, sizeBiasFactor: 0.77 },
    { styles: ['squid_vibe', 'vibe', 'lipless_crank'], minMm: 50, maxMm: 100, attraction: 1.5, sizeBiasFactor: 0.83 },
    { styles: ['minnow', 'jerkbait'], minMm: 60, maxMm: 110, attraction: 1.32, sizeBiasFactor: 0.84 },
  ],
  bluespotted_flathead: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 50, maxMm: 100, attraction: 1.88, sizeBiasFactor: 0.78 },
    { styles: ['jerk_shad', 'grub'], minMm: 45, maxMm: 90, attraction: 1.65, sizeBiasFactor: 0.84 },
    { styles: ['vibe', 'lipless_crank'], minMm: 40, maxMm: 85, attraction: 1.3, sizeBiasFactor: 0.88 },
  ],
  southern_sand_flathead: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 45, maxMm: 95, attraction: 1.88, sizeBiasFactor: 0.8 },
    { styles: ['jerk_shad', 'grub'], minMm: 40, maxMm: 85, attraction: 1.58, sizeBiasFactor: 0.86 },
    { styles: ['vibe'], minMm: 35, maxMm: 75, attraction: 1.28, sizeBiasFactor: 0.9 },
  ],
  tiger_flathead: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 50, maxMm: 105, attraction: 1.85, sizeBiasFactor: 0.79 },
    { styles: ['jerk_shad'], minMm: 50, maxMm: 100, attraction: 1.62, sizeBiasFactor: 0.84 },
    { styles: ['vibe', 'lipless_crank'], minMm: 45, maxMm: 90, attraction: 1.38, sizeBiasFactor: 0.87 },
  ],
  deepwater_flathead: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 75, maxMm: 125, attraction: 1.85, sizeBiasFactor: 0.78 },
    { styles: ['slow_pitch_jig', 'jig'], minMm: 50, maxMm: 130, attraction: 1.65, sizeBiasFactor: 0.8 },
    { styles: ['squid_vibe', 'vibe'], minMm: 60, maxMm: 120, attraction: 1.35, sizeBiasFactor: 0.85 },
  ],
  sand_whiting: [
    { styles: ['walking_bait', 'surface'], minMm: 30, maxMm: 65, attraction: 1.72, sizeBiasFactor: 0.91 },
    { styles: ['grub'], minMm: 28, maxMm: 50, attraction: 1.18, sizeBiasFactor: 0.96 },
  ],
  yellowfin_whiting: [
    { styles: ['walking_bait', 'surface'], minMm: 30, maxMm: 65, attraction: 1.76, sizeBiasFactor: 0.9 },
    { styles: ['grub'], minMm: 25, maxMm: 48, attraction: 1.15, sizeBiasFactor: 0.96 },
  ],
  eastern_school_whiting: [
    { styles: ['walking_bait', 'surface'], minMm: 25, maxMm: 55, attraction: 1.52, sizeBiasFactor: 0.93 },
  ],
  stout_whiting: [
    { styles: ['walking_bait', 'surface'], minMm: 25, maxMm: 55, attraction: 1.48, sizeBiasFactor: 0.93 },
  ],
  trumpeter_whiting: [
    { styles: ['walking_bait', 'surface'], minMm: 25, maxMm: 55, attraction: 1.5, sizeBiasFactor: 0.93 },
  ],
  mangrove_jack: [
    { styles: ['jerkbait', 'minnow'], minMm: 70, maxMm: 130, attraction: 1.9, sizeBiasFactor: 0.76 },
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 75, maxMm: 140, attraction: 1.72, sizeBiasFactor: 0.78 },
    { styles: ['popper', 'walking_bait'], minMm: 60, maxMm: 110, attraction: 1.55, sizeBiasFactor: 0.82 },
    { styles: ['lipless_crank', 'vibe'], minMm: 50, maxMm: 100, attraction: 1.3, sizeBiasFactor: 0.87 },
  ],
  barramundi: [
    { styles: ['jerkbait', 'minnow', 'twitchbait'], minMm: 90, maxMm: 150, attraction: 1.92, sizeBiasFactor: 0.74 },
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 90, maxMm: 160, attraction: 1.78, sizeBiasFactor: 0.76 },
    { styles: ['lipless_crank', 'vibe'], minMm: 55, maxMm: 110, attraction: 1.5, sizeBiasFactor: 0.82 },
    { styles: ['popper', 'walking_bait'], minMm: 75, maxMm: 130, attraction: 1.32, sizeBiasFactor: 0.85 },
  ],
  blue_threadfin: [
    { styles: ['squid_vibe', 'vibe'], minMm: 60, maxMm: 120, attraction: 1.7, sizeBiasFactor: 0.81 },
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 65, maxMm: 125, attraction: 1.6, sizeBiasFactor: 0.82 },
    { styles: ['minnow', 'jerkbait'], minMm: 75, maxMm: 130, attraction: 1.3, sizeBiasFactor: 0.86 },
  ],
  king_threadfin: [
    { styles: ['squid_vibe', 'vibe'], minMm: 70, maxMm: 130, attraction: 1.72, sizeBiasFactor: 0.79 },
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 80, maxMm: 140, attraction: 1.65, sizeBiasFactor: 0.8 },
    { styles: ['minnow', 'jerkbait'], minMm: 85, maxMm: 145, attraction: 1.35, sizeBiasFactor: 0.84 },
  ],
  tailor: [
    { styles: ['metal_slice'], minMm: 45, maxMm: 110, attraction: 1.98, sizeBiasFactor: 0.75 },
    { styles: ['minnow', 'jerkbait'], minMm: 70, maxMm: 130, attraction: 1.68, sizeBiasFactor: 0.81 },
    { styles: ['stickbait', 'popper'], minMm: 65, maxMm: 130, attraction: 1.55, sizeBiasFactor: 0.83 },
  ],
  eastern_australian_salmon: [
    { styles: ['metal_slice'], minMm: 50, maxMm: 110, attraction: 1.96, sizeBiasFactor: 0.75 },
    { styles: ['twitchbait', 'minnow', 'jerkbait'], minMm: 80, maxMm: 140, attraction: 1.62, sizeBiasFactor: 0.8 },
    { styles: ['stickbait'], minMm: 75, maxMm: 130, attraction: 1.5, sizeBiasFactor: 0.82 },
  ],
  western_australian_salmon: [
    { styles: ['metal_slice'], minMm: 50, maxMm: 110, attraction: 1.94, sizeBiasFactor: 0.76 },
    { styles: ['twitchbait', 'minnow', 'jerkbait'], minMm: 75, maxMm: 135, attraction: 1.6, sizeBiasFactor: 0.81 },
  ],
  australian_bonito: [
    { styles: ['metal_slice', 'micro_jig'], minMm: 45, maxMm: 90, attraction: 1.92, sizeBiasFactor: 0.73 },
    { styles: ['stickbait', 'twitchbait'], minMm: 65, maxMm: 120, attraction: 1.72, sizeBiasFactor: 0.77 },
  ],
  mulloway: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 90, maxMm: 160, attraction: 1.95, sizeBiasFactor: 0.72 },
    { styles: ['squid_vibe', 'vibe', 'lipless_crank'], minMm: 60, maxMm: 125, attraction: 1.72, sizeBiasFactor: 0.79 },
    { styles: ['jerk_shad'], minMm: 85, maxMm: 150, attraction: 1.68, sizeBiasFactor: 0.76 },
    { styles: ['minnow', 'jerkbait'], minMm: 90, maxMm: 150, attraction: 1.38, sizeBiasFactor: 0.81 },
    { styles: ['slow_pitch_jig'], minMm: 60, maxMm: 120, attraction: 1.22, sizeBiasFactor: 0.84 },
  ],
  snapper: [
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 75, maxMm: 145, attraction: 1.82, sizeBiasFactor: 0.76 },
    { styles: ['slow_pitch_jig'], minMm: 60, maxMm: 140, attraction: 1.7, sizeBiasFactor: 0.78 },
    { styles: ['squid_vibe', 'vibe'], minMm: 60, maxMm: 120, attraction: 1.48, sizeBiasFactor: 0.84 },
    { styles: ['jerk_shad'], minMm: 70, maxMm: 135, attraction: 1.4, sizeBiasFactor: 0.84 },
  ],
  john_dory: [
    { styles: ['jerk_shad', 'paddle_tail', 'soft_plastic'], minMm: 50, maxMm: 100, attraction: 1.65, sizeBiasFactor: 0.84 },
    { styles: ['slow_pitch_jig', 'micro_jig'], minMm: 35, maxMm: 90, attraction: 1.48, sizeBiasFactor: 0.87 },
    { styles: ['minnow', 'jerkbait'], minMm: 50, maxMm: 95, attraction: 1.18, sizeBiasFactor: 0.9 },
  ],
  samsonfish: [
    { styles: ['slow_pitch_jig', 'jig'], minMm: 80, maxMm: 170, attraction: 1.95, sizeBiasFactor: 0.71 },
    { styles: ['stickbait', 'popper'], minMm: 100, maxMm: 180, attraction: 1.62, sizeBiasFactor: 0.74 },
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 90, maxMm: 150, attraction: 1.38, sizeBiasFactor: 0.8 },
  ],
  giant_trevally: [
    { styles: ['stickbait'], minMm: 100, maxMm: 190, attraction: 1.98, sizeBiasFactor: 0.68 },
    { styles: ['twitchbait'], minMm: 100, maxMm: 200, attraction: 1.45, sizeBiasFactor: 0.72 },
    { styles: ['popper'], minMm: 100, maxMm: 190, attraction: 1.9, sizeBiasFactor: 0.69 },
    { styles: ['slow_pitch_jig', 'jig'], minMm: 75, maxMm: 160, attraction: 1.58, sizeBiasFactor: 0.75 },
  ],
  silver_trevally: [
    { styles: ['micro_jig', 'metal_slice'], minMm: 30, maxMm: 80, attraction: 1.72, sizeBiasFactor: 0.82 },
    { styles: ['grub', 'soft_plastic'], minMm: 35, maxMm: 75, attraction: 1.48, sizeBiasFactor: 0.86 },
    { styles: ['minnow', 'jerkbait'], minMm: 40, maxMm: 85, attraction: 1.28, sizeBiasFactor: 0.88 },
  ],
  yellowtail_kingfish: [
    { styles: ['stickbait'], minMm: 100, maxMm: 190, attraction: 1.98, sizeBiasFactor: 0.69 },
    { styles: ['slow_pitch_jig', 'jig'], minMm: 80, maxMm: 170, attraction: 1.82, sizeBiasFactor: 0.72 },
    { styles: ['metal_slice'], minMm: 70, maxMm: 150, attraction: 1.68, sizeBiasFactor: 0.74 },
    { styles: ['twitchbait', 'minnow'], minMm: 100, maxMm: 180, attraction: 1.45, sizeBiasFactor: 0.77 },
    { styles: ['popper'], minMm: 100, maxMm: 180, attraction: 1.42, sizeBiasFactor: 0.78 },
  ],
  spanish_mackerel: [
    { styles: ['trolling_minnow'], minMm: 120, maxMm: 200, attraction: 1.98, sizeBiasFactor: 0.69 },
    { styles: ['metal_slice'], minMm: 70, maxMm: 150, attraction: 1.82, sizeBiasFactor: 0.72 },
    { styles: ['twitchbait', 'stickbait'], minMm: 90, maxMm: 180, attraction: 1.62, sizeBiasFactor: 0.75 },
  ],
  school_mackerel: [
    { styles: ['metal_slice', 'micro_jig'], minMm: 40, maxMm: 95, attraction: 1.86, sizeBiasFactor: 0.76 },
    { styles: ['minnow', 'jerkbait'], minMm: 60, maxMm: 120, attraction: 1.62, sizeBiasFactor: 0.8 },
  ],
  spotted_mackerel: [
    { styles: ['metal_slice'], minMm: 50, maxMm: 110, attraction: 1.92, sizeBiasFactor: 0.74 },
    { styles: ['trolling_minnow', 'stickbait'], minMm: 80, maxMm: 150, attraction: 1.68, sizeBiasFactor: 0.77 },
  ],
  wahoo: [
    { styles: ['trolling_minnow'], minMm: 120, maxMm: 200, attraction: 1.98, sizeBiasFactor: 0.67 },
    { styles: ['stickbait', 'twitchbait'], minMm: 100, maxMm: 190, attraction: 1.74, sizeBiasFactor: 0.71 },
    { styles: ['metal_slice'], minMm: 90, maxMm: 180, attraction: 1.52, sizeBiasFactor: 0.74 },
  ],
  mahi_mahi: [
    { styles: ['stickbait', 'popper'], minMm: 80, maxMm: 160, attraction: 1.85, sizeBiasFactor: 0.74 },
    { styles: ['twitchbait', 'minnow', 'jerkbait'], minMm: 80, maxMm: 150, attraction: 1.72, sizeBiasFactor: 0.76 },
    { styles: ['metal_slice', 'micro_jig'], minMm: 50, maxMm: 120, attraction: 1.42, sizeBiasFactor: 0.81 },
  ],
  longtail_tuna: [
    { styles: ['metal_slice'], minMm: 70, maxMm: 160, attraction: 1.98, sizeBiasFactor: 0.69 },
    { styles: ['stickbait', 'twitchbait'], minMm: 90, maxMm: 180, attraction: 1.8, sizeBiasFactor: 0.71 },
    { styles: ['trolling_minnow'], minMm: 110, maxMm: 180, attraction: 1.62, sizeBiasFactor: 0.73 },
  ],
  yellowfin_tuna: [
    { styles: ['stickbait'], minMm: 110, maxMm: 200, attraction: 1.95, sizeBiasFactor: 0.67 },
    { styles: ['metal_slice', 'jig'], minMm: 90, maxMm: 180, attraction: 1.88, sizeBiasFactor: 0.68 },
    { styles: ['trolling_minnow'], minMm: 130, maxMm: 210, attraction: 1.76, sizeBiasFactor: 0.69 },
    { styles: ['popper'], minMm: 110, maxMm: 190, attraction: 1.58, sizeBiasFactor: 0.72 },
  ],
  bigeye_tuna: [
    { styles: ['trolling_minnow'], minMm: 120, maxMm: 210, attraction: 1.9, sizeBiasFactor: 0.68 },
    { styles: ['stickbait', 'metal_slice'], minMm: 100, maxMm: 200, attraction: 1.82, sizeBiasFactor: 0.69 },
    { styles: ['jig'], minMm: 90, maxMm: 180, attraction: 1.55, sizeBiasFactor: 0.73 },
  ],
  southern_bluefin_tuna: [
    { styles: ['trolling_minnow'], minMm: 130, maxMm: 210, attraction: 1.98, sizeBiasFactor: 0.66 },
    { styles: ['stickbait'], minMm: 110, maxMm: 200, attraction: 1.9, sizeBiasFactor: 0.67 },
    { styles: ['metal_slice', 'jig'], minMm: 100, maxMm: 190, attraction: 1.78, sizeBiasFactor: 0.7 },
  ],
  striped_marlin: [
    { styles: ['trolling_minnow'], minMm: 140, maxMm: 210, attraction: 1.98, sizeBiasFactor: 0.65 },
    { styles: ['stickbait', 'popper'], minMm: 130, maxMm: 210, attraction: 1.55, sizeBiasFactor: 0.67 },
  ],
  black_marlin: [
    { styles: ['trolling_minnow'], minMm: 150, maxMm: 220, attraction: 1.98, sizeBiasFactor: 0.63 },
    { styles: ['stickbait', 'popper'], minMm: 140, maxMm: 220, attraction: 1.52, sizeBiasFactor: 0.66 },
  ],
  sailfish: [
    { styles: ['stickbait', 'popper'], minMm: 110, maxMm: 190, attraction: 1.88, sizeBiasFactor: 0.67 },
    { styles: ['trolling_minnow'], minMm: 120, maxMm: 200, attraction: 1.82, sizeBiasFactor: 0.66 },
  ],
  swordfish: [
    { styles: ['trolling_minnow'], minMm: 140, maxMm: 220, attraction: 1.88, sizeBiasFactor: 0.64 },
    { styles: ['slow_pitch_jig', 'jig'], minMm: 100, maxMm: 190, attraction: 1.48, sizeBiasFactor: 0.7 },
  ],
  coral_trout: [
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 70, maxMm: 130, attraction: 1.88, sizeBiasFactor: 0.76 },
    { styles: ['slow_pitch_jig', 'jig'], minMm: 50, maxMm: 130, attraction: 1.82, sizeBiasFactor: 0.76 },
    { styles: ['squid_vibe'], minMm: 70, maxMm: 130, attraction: 1.5, sizeBiasFactor: 0.82 },
  ],
  spangled_emperor: [
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 65, maxMm: 120, attraction: 1.72, sizeBiasFactor: 0.79 },
    { styles: ['slow_pitch_jig', 'micro_jig'], minMm: 45, maxMm: 110, attraction: 1.62, sizeBiasFactor: 0.81 },
    { styles: ['grub', 'creature_bait'], minMm: 45, maxMm: 100, attraction: 1.32, sizeBiasFactor: 0.86 },
  ],
  red_emperor: [
    { styles: ['slow_pitch_jig', 'jig'], minMm: 70, maxMm: 150, attraction: 1.9, sizeBiasFactor: 0.75 },
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 85, maxMm: 150, attraction: 1.78, sizeBiasFactor: 0.75 },
    { styles: ['squid_vibe'], minMm: 80, maxMm: 140, attraction: 1.55, sizeBiasFactor: 0.8 },
  ],
  black_jewfish: [
    { styles: ['squid_vibe', 'vibe'], minMm: 80, maxMm: 150, attraction: 1.92, sizeBiasFactor: 0.73 },
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 100, maxMm: 180, attraction: 1.88, sizeBiasFactor: 0.71 },
    { styles: ['slow_pitch_jig', 'jig'], minMm: 80, maxMm: 160, attraction: 1.78, sizeBiasFactor: 0.74 },
    { styles: ['jerk_shad'], minMm: 100, maxMm: 170, attraction: 1.62, sizeBiasFactor: 0.75 },
  ],
  rankin_cod: [
    { styles: ['slow_pitch_jig', 'jig'], minMm: 70, maxMm: 150, attraction: 1.88, sizeBiasFactor: 0.75 },
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 80, maxMm: 140, attraction: 1.62, sizeBiasFactor: 0.79 },
    { styles: ['squid_vibe'], minMm: 75, maxMm: 140, attraction: 1.48, sizeBiasFactor: 0.82 },
  ],
  bar_cod: [
    { styles: ['slow_pitch_jig', 'jig'], minMm: 90, maxMm: 180, attraction: 1.9, sizeBiasFactor: 0.73 },
    { styles: ['squid_vibe'], minMm: 90, maxMm: 160, attraction: 1.7, sizeBiasFactor: 0.77 },
    { styles: ['paddle_tail', 'soft_plastic'], minMm: 100, maxMm: 170, attraction: 1.48, sizeBiasFactor: 0.8 },
  ],
  blackspot_tuskfish: [
    { styles: ['creature_bait', 'grub'], minMm: 50, maxMm: 100, attraction: 1.6, sizeBiasFactor: 0.84 },
    { styles: ['slow_pitch_jig', 'micro_jig'], minMm: 40, maxMm: 90, attraction: 1.38, sizeBiasFactor: 0.87 },
  ],
  cobia: [
    { styles: ['paddle_tail', 'jerk_shad', 'soft_plastic'], minMm: 90, maxMm: 170, attraction: 1.78, sizeBiasFactor: 0.74 },
    { styles: ['squid_vibe', 'jig'], minMm: 80, maxMm: 160, attraction: 1.68, sizeBiasFactor: 0.77 },
    { styles: ['stickbait', 'popper'], minMm: 100, maxMm: 180, attraction: 1.42, sizeBiasFactor: 0.79 },
  ],
  southern_calamari: [
    { styles: ['squid_jig'], minMm: 75, maxMm: 105, attraction: 4.2, sizeBiasFactor: 0.78 },
  ],
  goulds_squid: [
    { styles: ['squid_jig'], minMm: 75, maxMm: 120, attraction: 3.9, sizeBiasFactor: 0.80 },
  ],
  bigfin_reef_squid: [
    { styles: ['squid_jig'], minMm: 75, maxMm: 120, attraction: 4.0, sizeBiasFactor: 0.80 },
  ],
  broad_squid: [
    { styles: ['squid_jig'], minMm: 65, maxMm: 105, attraction: 3.5, sizeBiasFactor: 0.82 },
  ],
  luminous_bay_squid: [
    { styles: ['squid_jig'], minMm: 45, maxMm: 80, attraction: 3.0, sizeBiasFactor: 0.88 },
  ],
  pencil_squid: [
    { styles: ['squid_jig'], minMm: 60, maxMm: 105, attraction: 3.4, sizeBiasFactor: 0.83 },
  ],
  northwest_pink_squid: [
    { styles: ['squid_jig'], minMm: 70, maxMm: 115, attraction: 3.45, sizeBiasFactor: 0.82 },
  ],
  duvauceli_squid: [
    { styles: ['squid_jig'], minMm: 65, maxMm: 110, attraction: 3.3, sizeBiasFactor: 0.83 },
  ],
  hawaiian_arrow_squid: [
    { styles: ['squid_jig'], minMm: 80, maxMm: 130, attraction: 3.7, sizeBiasFactor: 0.79 },
  ],
  new_zealand_arrow_squid: [
    { styles: ['squid_jig'], minMm: 80, maxMm: 135, attraction: 3.55, sizeBiasFactor: 0.80 },
  ],
  lesser_flying_squid: [
    { styles: ['squid_jig'], minMm: 55, maxMm: 100, attraction: 2.95, sizeBiasFactor: 0.85 },
  ],
  luminous_flying_squid: [
    { styles: ['squid_jig'], minMm: 50, maxMm: 95, attraction: 2.65, sizeBiasFactor: 0.87 },
  ],
  southern_ocean_arrow_squid: [
    { styles: ['squid_jig'], minMm: 90, maxMm: 155, attraction: 3.45, sizeBiasFactor: 0.79 },
  ],
  neon_flying_squid: [
    { styles: ['squid_jig'], minMm: 105, maxMm: 175, attraction: 2.8, sizeBiasFactor: 0.76 },
  ],
  sevenstar_flying_squid: [
    { styles: ['squid_jig'], minMm: 90, maxMm: 155, attraction: 2.85, sizeBiasFactor: 0.78 },
  ],
  yellowback_flying_squid: [
    { styles: ['squid_jig'], minMm: 85, maxMm: 145, attraction: 3.05, sizeBiasFactor: 0.79 },
  ],
  longtailed_flying_squid: [
    { styles: ['squid_jig'], minMm: 75, maxMm: 130, attraction: 2.75, sizeBiasFactor: 0.81 },
  ],
  diamondback_squid: [
    { styles: ['squid_jig'], minMm: 110, maxMm: 170, attraction: 2.8, sizeBiasFactor: 0.75 },
  ],
  giant_warty_squid: [
    { styles: ['squid_jig'], minMm: 130, maxMm: 215, attraction: 2.4, sizeBiasFactor: 0.73 },
  ],
  antarctic_hooked_squid: [
    { styles: ['squid_jig'], minMm: 120, maxMm: 195, attraction: 2.25, sizeBiasFactor: 0.75 },
  ],
  loennbergs_hooked_squid: [
    { styles: ['squid_jig'], minMm: 110, maxMm: 180, attraction: 2.25, sizeBiasFactor: 0.76 },
  ],
  robsons_hooked_squid: [
    { styles: ['squid_jig'], minMm: 110, maxMm: 180, attraction: 2.3, sizeBiasFactor: 0.76 },
  ],
  southern_hooked_squid: [
    { styles: ['squid_jig'], minMm: 90, maxMm: 155, attraction: 2.35, sizeBiasFactor: 0.78 },
  ],
  sandal_eye_squid: [
    { styles: ['squid_jig'], minMm: 40, maxMm: 80, attraction: 1.55, sizeBiasFactor: 0.88 },
  ],
  glass_squid: [
    { styles: ['squid_jig'], minMm: 40, maxMm: 85, attraction: 1.45, sizeBiasFactor: 0.89 },
  ],
  southern_pygmy_squid: [
    { styles: ['squid_jig'], minMm: 30, maxMm: 55, attraction: 1.15, sizeBiasFactor: 0.92 },
  ],
  giant_squid: [
    { styles: ['squid_jig'], minMm: 160, maxMm: 240, attraction: 1.35, sizeBiasFactor: 0.70 },
  ],
  colossal_squid: [
    { styles: ['squid_jig'], minMm: 180, maxMm: 250, attraction: 1.18, sizeBiasFactor: 0.68 },
  ],
  australiteuthis_aldrichi: [
    { styles: ['squid_jig'], minMm: 30, maxMm: 55, attraction: 1.15, sizeBiasFactor: 0.93 },
  ],
  singhalese_squid: [
    { styles: ['squid_jig'], minMm: 65, maxMm: 115, attraction: 3.1, sizeBiasFactor: 0.84 },
  ],
  dana_octopus_squid: [
    { styles: ['squid_jig'], minMm: 150, maxMm: 240, attraction: 1.32, sizeBiasFactor: 0.70 },
  ],
};


// Offshore game-lure preferences extend the ordinary trolling-minnow profiles.
// Large skirted lures and flying-fish imitations are size-matched to adult
// tuna, wahoo and billfish; they are not treated as generic lures for small fish.
const offshoreGameLurePreferences = {
  wahoo: [
    { styles: ['trolling_minnow'], minMm: 180, maxMm: 230, attraction: 1.86, sizeBiasFactor: 0.66 },
    { styles: ['trolling_skirt'], minMm: 220, maxMm: 360, attraction: 1.72, sizeBiasFactor: 0.69 },
    { styles: ['trolling_swimbait'], minMm: 180, maxMm: 260, attraction: 1.55, sizeBiasFactor: 0.72 },
  ],
  mahi_mahi: [
    { styles: ['trolling_skirt'], minMm: 180, maxMm: 300, attraction: 1.30, sizeBiasFactor: 0.75 },
    { styles: ['trolling_swimbait'], minMm: 160, maxMm: 250, attraction: 1.55, sizeBiasFactor: 0.75 },
  ],
  longtail_tuna: [
    { styles: ['trolling_minnow'], minMm: 160, maxMm: 225, attraction: 1.75, sizeBiasFactor: 0.68 },
    { styles: ['trolling_skirt'], minMm: 200, maxMm: 330, attraction: 1.62, sizeBiasFactor: 0.69 },
    { styles: ['trolling_swimbait'], minMm: 180, maxMm: 280, attraction: 1.66, sizeBiasFactor: 0.70 },
  ],
  yellowfin_tuna: [
    { styles: ['trolling_minnow'], minMm: 180, maxMm: 265, attraction: 1.98, sizeBiasFactor: 0.64 },
    { styles: ['trolling_skirt'], minMm: 220, maxMm: 400, attraction: 1.92, sizeBiasFactor: 0.65 },
    { styles: ['trolling_swimbait'], minMm: 190, maxMm: 330, attraction: 1.78, sizeBiasFactor: 0.67 },
  ],
  bigeye_tuna: [
    { styles: ['trolling_minnow'], minMm: 180, maxMm: 265, attraction: 1.92, sizeBiasFactor: 0.65 },
    { styles: ['trolling_skirt'], minMm: 220, maxMm: 400, attraction: 1.82, sizeBiasFactor: 0.66 },
    { styles: ['trolling_swimbait'], minMm: 190, maxMm: 330, attraction: 1.72, sizeBiasFactor: 0.68 },
  ],
  southern_bluefin_tuna: [
    { styles: ['trolling_minnow'], minMm: 190, maxMm: 270, attraction: 2.02, sizeBiasFactor: 0.62 },
    { styles: ['trolling_skirt'], minMm: 240, maxMm: 440, attraction: 1.98, sizeBiasFactor: 0.63 },
    { styles: ['trolling_swimbait'], minMm: 200, maxMm: 360, attraction: 1.82, sizeBiasFactor: 0.65 },
  ],
  striped_marlin: [
    { styles: ['trolling_minnow'], minMm: 190, maxMm: 270, attraction: 2.02, sizeBiasFactor: 0.61 },
    { styles: ['trolling_skirt'], minMm: 240, maxMm: 440, attraction: 2.05, sizeBiasFactor: 0.62 },
    { styles: ['trolling_swimbait'], minMm: 200, maxMm: 360, attraction: 1.72, sizeBiasFactor: 0.65 },
  ],
  black_marlin: [
    { styles: ['trolling_minnow'], minMm: 200, maxMm: 280, attraction: 2.02, sizeBiasFactor: 0.60 },
    { styles: ['trolling_skirt'], minMm: 260, maxMm: 460, attraction: 2.10, sizeBiasFactor: 0.60 },
    { styles: ['trolling_swimbait'], minMm: 220, maxMm: 380, attraction: 1.70, sizeBiasFactor: 0.63 },
  ],
  sailfish: [
    { styles: ['trolling_minnow'], minMm: 170, maxMm: 240, attraction: 1.88, sizeBiasFactor: 0.65 },
    { styles: ['trolling_skirt'], minMm: 210, maxMm: 350, attraction: 1.82, sizeBiasFactor: 0.65 },
    { styles: ['trolling_swimbait'], minMm: 180, maxMm: 300, attraction: 1.78, sizeBiasFactor: 0.67 },
  ],
  swordfish: [
    { styles: ['trolling_minnow'], minMm: 180, maxMm: 255, attraction: 1.58, sizeBiasFactor: 0.65 },
    { styles: ['trolling_skirt'], minMm: 220, maxMm: 390, attraction: 1.18, sizeBiasFactor: 0.66 },
    { styles: ['trolling_swimbait'], minMm: 180, maxMm: 320, attraction: 1.22, sizeBiasFactor: 0.68 },
  ],
};

for (const [speciesId, preferences] of Object.entries(offshoreGameLurePreferences)) {
  if (!speciesLurePreferences[speciesId]) {
    throw new Error(`Cannot add game-lure preferences: unknown species ${speciesId}`);
  }
  speciesLurePreferences[speciesId].push(...preferences);
}


// Every fish in the 151-species catalogue has an explicit entry below or in
// speciesLurePreferences above. The configs create independent preference arrays
// with species-tuned lure size bands; there is no silent family-profile fallback.
const speciesLurePreferenceConfig = {
  luderick: ['weed', 1.000, 1.000], // Naturally bait-oriented; no strong artificial-lure preference.
  rock_blackfish: ['weed', 1.000, 1.000], // Naturally bait-oriented; no strong artificial-lure preference.
  sea_mullet: ['weed', 1.000, 1.000], // Naturally bait-oriented; no strong artificial-lure preference.
  yelloweye_mullet: ['weed', 1.000, 1.000], // Naturally bait-oriented; no strong artificial-lure preference.
  eastern_sea_garfish: ['garfish', 1.000, 1.000], // Naturally bait-oriented; no strong artificial-lure preference.
  southern_garfish: ['garfish', 1.000, 1.000], // Naturally bait-oriented; no strong artificial-lure preference.
  estuary_cobbler: ['bottom', 0.910, 1.00],
  australian_herring: ['tailor', 0.910, 1.00],
  blue_mackerel: ['mackerel', 0.891, 1.00],
  common_jack_mackerel: ['mackerel', 0.884, 1.00],
  yellowtail_scad: ['mackerel', 0.878, 1.00],
  snook: ['mackerel', 0.949, 1.04],
  teraglin: ['snapper', 0.940, 1.00],
  ocean_jacket: ['wrasse', 0.943, 0.92],
  banded_morwong: ['wrasse', 0.943, 1.00],
  grey_morwong: ['wrasse', 0.943, 1.00],
  blue_morwong: ['wrasse', 0.967, 1.00],
  eastern_blue_groper: ['wrasse', 1.016, 0.92],
  western_blue_groper: ['wrasse', 1.049, 0.92],
  pearl_perch: ['bottom', 0.916, 1.00],
  redfish: ['bottom', 0.891, 1.00],
  bight_redfish: ['bottom', 0.897, 1.00],
  blue_warehou: ['bottom', 0.936, 1.00],
  silver_warehou: ['bottom', 0.923, 1.00],
  redbait: ['forage', 1.042, 0.62], // Small baitfish; incidental micro-lure encounters only.
  australian_sardine: ['forage', 0.976, 0.62], // Small baitfish; incidental micro-lure encounters only.
  australian_anchovy: ['forage', 0.920, 0.62], // Small baitfish; incidental micro-lure encounters only.
  brassy_trevally: ['pelagic', 0.936, 1.00],
  bigeye_trevally: ['pelagic', 0.949, 1.00],
  goldspot_trevally: ['pelagic', 0.949, 1.00],
  golden_trevally: ['pelagic', 0.949, 1.00],
  queenfish: ['pelagic', 0.974, 1.00],
  rainbow_runner: ['pelagic', 0.974, 1.00],
  barracouta: ['mackerel', 0.974, 1.04],
  yellowtail_pike: ['mackerel', 0.904, 1.04],
  greenback_flounder: ['bottom', 0.891, 1.00],
  bastard_trumpeter: ['bottom', 0.923, 1.00],
  striped_trumpeter: ['bottom', 0.949, 0.96],
  jackass_morwong: ['bottom', 0.916, 1.00],
  blue_eye_trevalla: ['bottom', 0.949, 0.96],
  gemfish: ['bottom', 0.961, 1.00],
  pink_ling: ['bottom', 1.000, 0.96],
  hapuku: ['bottom', 1.051, 0.96],
  blue_grenadier: ['bottom', 0.949, 1.00],
  baldchin_groper: ['wrasse', 0.967, 1.00],
  bluespotted_emperor: ['reef', 0.917, 1.00],
  redthroat_emperor: ['reef', 0.945, 1.00],
  redspot_emperor: ['reef', 0.917, 1.00],
  painted_sweetlips: ['reef', 0.945, 1.00],
  goldband_snapper: ['snapper', 0.928, 1.00],
  golden_snapper: ['snapper', 0.940, 1.00],
  crimson_snapper: ['snapper', 0.910, 1.00],
  saddletail_snapper: ['snapper', 0.940, 1.00],
  stripey_snapper: ['snapper', 0.880, 1.00],
  brownstripe_snapper: ['snapper', 0.880, 1.00],
  moses_perch: ['snapper', 0.886, 1.00],
  longnose_emperor: ['reef', 0.958, 1.00],
  venus_tuskfish: ['wrasse', 0.935, 1.00],
  eastern_red_scorpionfish: ['bottom', 0.878, 1.00],
  boarfish: ['bottom', 0.891, 1.00],
  grey_mackerel: ['mackerel', 0.974, 1.00],
  albacore: ['tuna', 0.918, 1.00],
  great_barracuda: ['mackerel', 1.051, 1.04],
  gummy_shark: ['bottom', 1.039, 1.00],
  bronze_whaler: ['pelagic', 1.160, 1.00],
  australian_blacktip_shark: ['pelagic', 1.103, 1.00],
  spotted_wobbegong: ['bottom', 1.051, 1.00],
  port_jackson_shark: ['bottom', 1.026, 1.00],
  ocean_perch: ['bottom', 0.878, 1.00],
  orange_roughy: ['bottom', 0.904, 1.00],
};

for (const [speciesId, [profile, sizeScale, attractionScale]] of Object.entries(speciesLurePreferenceConfig)) {
  if (Object.prototype.hasOwnProperty.call(speciesLurePreferences, speciesId)) {
    throw new Error(`Duplicate lure preference configuration for ${speciesId}`);
  }
  speciesLurePreferences[speciesId] = buildProfilePreferences(profile, sizeScale, attractionScale);
}

const profileTags = {
  bream: ['estuary', 'inshore', 'structure'], whiting: ['estuary', 'sand_flats', 'beach'],
  flathead: ['estuary', 'inshore', 'sand_flats', 'drop_offs'], weed: ['estuary', 'rocky_edges', 'weed_beds'],
  garfish: ['estuary', 'inshore', 'surface'], jack: ['estuary', 'tropical', 'structure'],
  tailor: ['coastal', 'beach', 'headlands', 'bait_schools'], pelagic: ['coastal', 'pelagic', 'bait_schools'],
  mackerel: ['offshore', 'pelagic', 'tropical'], snapper: ['coastal', 'reef', 'offshore'],
  reef: ['reef', 'tropical', 'offshore'], bottom: ['offshore', 'reef', 'bottom_fishing'],
  tuna: ['offshore', 'pelagic', 'bluewater'], marlin: ['offshore', 'bluewater', 'pelagic'],
  wrasse: ['reef', 'rocky_reef', 'inshore'], threadfin: ['estuary', 'coastal', 'tropical'],
};


function normalizeLurePreference(entry) {
  // Older preference entries used one factor for the largest end of the band.
  // Convert it into a two-ended curve: small lures lean toward smaller fish,
  // large lures lean toward larger fish. The effect stays modest and probabilistic.
  const legacy = Number.isFinite(entry.sizeBiasFactor) ? entry.sizeBiasFactor : 0.9;
  const strength = Math.max(0, Math.min(1, (0.96 - legacy) / (0.96 - 0.63)));
  const { sizeBiasFactor, ...rest } = entry;
  return {
    ...rest,
    styles: [...entry.styles],
    smallSizeBiasFactor: entry.smallSizeBiasFactor ?? Number((1.06 + strength * 0.04).toFixed(3)),
    largeSizeBiasFactor: entry.largeSizeBiasFactor ?? Number((0.94 - strength * 0.12).toFixed(3)),
  };
}

function makeFish(row) {
  const [id, name, scientificName, min, max, rarity, encounterWeight, fightStrengthKgAtMax, pricePerKg, profile, coefficient = 0.00001, lengthBasis = 'TL', speciesEmoji = '🐟'] = row;
  const weightModel = weightModels[id] || null;
  const baitPreferences = { ...(baitProfiles[profile] || baitProfiles.pelagic) };
  let selectedLurePreferences = speciesLurePreferences[id];
  if (!selectedLurePreferences && profile === 'squid') {
    // Newly catalogued Australian and sub-Antarctic squid inherit a jig band
    // scaled to their mantle-length range. Species with measured/curated EGI
    // profiles above keep those explicit preferences.
    const averageMantleCm = (Number(min) + Number(max)) / 2;
    const jigMinMm = Math.max(30, Math.min(180, Math.round((averageMantleCm * 3.0) / 5) * 5));
    const jigMaxMm = Math.max(jigMinMm + 15, Math.min(230, Math.round((Number(max) * 4.0) / 5) * 5));
    selectedLurePreferences = [{
      styles: ['squid_jig'],
      minMm: jigMinMm,
      maxMm: jigMaxMm,
      attraction: Number(max) >= 100 ? 2.25 : Number(max) >= 40 ? 2.9 : Number(max) >= 15 ? 3.2 : 2.8,
      sizeBiasFactor: Number(max) >= 100 ? 0.72 : Number(max) >= 30 ? 0.80 : 0.88,
    }];
  }
  if (!Array.isArray(selectedLurePreferences)) {
    throw new Error(`Missing species-specific lure preference entry for ${id}`);
  }
  const lurePreferences = selectedLurePreferences.map(normalizeLurePreference);
  return {
    id, name, scientificName, emoji: speciesEmoji,
    encounterWeight, rarity,
    lengthCm: { min, max },
    sizeBias: rarity === 'legendary' ? 3.4 : rarity === 'rare' ? 3.0 : rarity === 'uncommon' ? 2.7 : 2.5,
    fightStrengthKgAtMax,
    weightCoefficient: weightModel?.coefficient ?? coefficient,
    weightExponent: weightModel?.exponent ?? 3,
    weightLengthBasis: weightModel?.basis ?? (lengthBasis === 'ML' ? 'ML' : 'estimated'),
    // Game catch lengths use the source basis when known; otherwise TL is the
    // explicit game convention until a species-specific measurement source exists.
    gameLengthBasis: weightModel?.basis === 'FL' ? 'FL' : (lengthBasis === 'ML' ? 'ML' : 'TL'),
    weightModelSource: weightModel?.source ?? 'Unreferenced catalogue estimate',
    weightModelSourceUrl: weightModel?.sourceUrl ?? null,
    pricePerKg,
    baitPreferences: {
      ...baitPreferences,
      // Small cut bait is aimed at smaller predatory and bottom-feeding fish,
      // not every species that might occasionally take a piece of fish.
      cut_bait: ['flathead', 'jack', 'tailor', 'mackerel', 'snapper', 'reef', 'bottom', 'threadfin'].includes(profile) ? 0.95 : 0,
      mullet: ['flathead', 'jack', 'threadfin', 'mackerel', 'snapper', 'reef', 'bottom', 'pelagic'].includes(profile) ? 1.0 : 0,
      pipi: ['whiting', 'bream'].includes(profile) ? 1.45 : 0,
      mussel: ['bream', 'wrasse', 'weed', 'reef', 'bottom'].includes(profile) ? 1.15 : 0,
    },
    lurePreferences,
    rigPreferences: { ...(rigProfiles[profile] || rigProfiles.pelagic) },
    liveBaitPreferences: { ...(liveBaitProfiles[profile] || {}), ...(speciesLiveBaitPreferences[id] || {}) },
    liveBaitSizePreferenceCm: speciesLiveBaitSizePreferenceCm[id] || null,
    liveBaitMinPredatorLengthRatio: liveBaitMinPredatorLengthRatios[id] ?? 2.6,
    liveBaitMaxPreyLengthCm: liveBaitMaxPreyLengthCm[id] ?? (profile === 'squid' ? 18 : profile === 'garfish' || profile === 'whiting' || profile === 'bream' || profile === 'weed' ? 22 : 28),
    isLiveBaitFish: Boolean(resolveLiveBaitSpec(id, profile, min, max)),
    liveBaitSizeCm: (() => {
      const range = resolveLiveBaitSpec(id, profile, min, max);
      return range ? { min: range[0], max: range[1] } : null;
    })(),
    sabikiEligible: Boolean(sabikiSpecs[id]),
    sabikiSizeCm: sabikiSpecs[id] ? { min: sabikiSpecs[id][0], max: sabikiSpecs[id][1] } : null,
    tags: [...(profileTags[profile] || []), profile, ...(resolveLiveBaitSpec(id, profile, min, max) ? ['livebait_fish', 'forage'] : []), ...(toothySpeciesIds.has(id) ? ['toothy'] : [])],
  };
}

module.exports = { makeFish };

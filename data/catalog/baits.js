module.exports = [
  { id: 'bread_bait', name: 'Bread Bait', brand: 'Grocery bait', model: 'Bread pieces', category: 'bait', price: 15, packSize: 10, unitName: 'pieces', baitType: 'bread', levelReq: 1 },
  { id: 'prawn_bait', name: 'Prawn Bait', brand: 'Natural bait', model: 'Prawn pieces', category: 'bait', price: 45, packSize: 10, unitName: 'pieces', baitType: 'prawn', levelReq: 1 },
  { id: 'pilchard_bait', name: 'Pilchard Bait', brand: 'Natural bait', model: 'Pilchard pieces', category: 'bait', price: 55, packSize: 10, unitName: 'pieces', baitType: 'pilchard', levelReq: 2 },
  { id: 'squid_bait', name: 'Squid Strips', brand: 'Natural bait', model: 'Squid strips', category: 'bait', price: 65, packSize: 10, unitName: 'strips', baitType: 'squid', levelReq: 3 },
  { id: 'whitebait', name: 'Whitebait', brand: 'Natural bait', model: 'Whitebait', category: 'bait', price: 60, packSize: 10, unitName: 'baits', baitType: 'whitebait', levelReq: 3 },
  { id: 'beach_worm', name: 'Beach Worms', brand: 'Natural bait', model: 'Beach worms', category: 'bait', price: 80, packSize: 10, unitName: 'worms', baitType: 'worm', levelReq: 4 },
  { id: 'green_weed', name: 'Green Weed', brand: 'Natural bait', model: 'Green weed', category: 'bait', price: 35, packSize: 10, unitName: 'baits', baitType: 'green_weed', levelReq: 3 },
  { id: 'yabbies', name: 'Nippers / Yabbies', brand: 'Natural bait', model: 'Yabbies', category: 'bait', price: 70, packSize: 10, unitName: 'baits', baitType: 'yabbies', levelReq: 4 },
];


module.exports.push(
  { id: 'small_cut_bait', name: 'Small Cut-Bait Pieces', brand: 'Natural bait', model: 'Small fish pieces', category: 'bait', price: 42, packSize: 10, unitName: 'pieces', baitType: 'cut_bait', maxTargetFishLengthCm: 48, levelReq: 2, description: 'Small cut-bait pieces for bread-and-butter fish; limits large-predator bycatch.' },
  { id: 'mullet_strips', name: 'Mullet Strips', brand: 'Natural bait', model: 'Fresh mullet strips', category: 'bait', price: 72, packSize: 10, unitName: 'strips', baitType: 'mullet', levelReq: 4 },
  { id: 'pipi_bait', name: 'Pipis', brand: 'Natural bait', model: 'Pipi shellfish', category: 'bait', price: 65, packSize: 10, unitName: 'pipis', baitType: 'pipi', maxTargetFishLengthCm: 75, levelReq: 3 },
  { id: 'mussel_bait', name: 'Mussels', brand: 'Natural bait', model: 'Mussel flesh', category: 'bait', price: 60, packSize: 10, unitName: 'pieces', baitType: 'mussel', maxTargetFishLengthCm: 70, levelReq: 3 },
);


// Presentation targeting is deliberately attached to the bait item so the
// fishing engine can build a restricted target pool rather than fishing from
// every species with a small generic preference score.
const baitTargetProfiles = {
  bread: ['bream', 'weed', 'garfish'],
  prawn: ['bream', 'whiting', 'flathead', 'jack', 'snapper', 'reef', 'wrasse', 'threadfin'],
  pilchard: ['tailor', 'pelagic', 'mackerel', 'snapper', 'reef', 'bottom', 'tuna', 'marlin', 'threadfin'],
  squid: ['flathead', 'jack', 'mackerel', 'snapper', 'reef', 'bottom', 'tuna', 'marlin', 'wrasse', 'threadfin'],
  whitebait: ['tailor', 'pelagic', 'mackerel', 'snapper', 'tuna', 'marlin', 'threadfin', 'jack'],
  worm: ['bream', 'whiting', 'flathead', 'wrasse'],
  green_weed: ['weed'],
  yabbies: ['bream', 'whiting', 'flathead', 'wrasse'],
  cut_bait: ['flathead', 'jack', 'tailor', 'pelagic', 'mackerel', 'snapper', 'reef', 'bottom', 'threadfin', 'tuna', 'marlin'],
  mullet: ['flathead', 'jack', 'threadfin', 'mackerel', 'snapper', 'reef', 'bottom', 'pelagic', 'tuna', 'marlin'],
  pipi: ['bream', 'whiting'],
  mussel: ['bream', 'weed', 'wrasse', 'reef', 'bottom'],
};

// Baits have curated species pools in addition to broad feeding-family tags.
// This prevents a generic profile (such as "reef") from turning one bait into
// an all-purpose catch-all. Species not listed here cannot take that bait.
const baitTargetSpeciesIds = {
  bread: [
    'yellowfin_bream', 'black_bream', 'western_yellowfin_bream', 'tarwhine',
    'luderick', 'rock_blackfish', 'sea_mullet', 'yelloweye_mullet',
    'eastern_sea_garfish', 'southern_garfish',
  ],
  prawn: [
    'yellowfin_bream', 'black_bream', 'western_yellowfin_bream', 'tarwhine',
    'dusky_flathead', 'bluespotted_flathead', 'southern_sand_flathead', 'tiger_flathead',
    'sand_whiting', 'eastern_school_whiting', 'stout_whiting', 'trumpeter_whiting', 'yellowfin_whiting',
    'mangrove_jack', 'barramundi', 'blue_threadfin', 'king_threadfin', 'mulloway', 'snapper',
    'john_dory', 'coral_trout', 'spangled_emperor', 'ocean_jacket', 'banded_morwong', 'grey_morwong',
    'venus_tuskfish', 'baldchin_groper',
  ],
  pilchard: [
    'tailor', 'eastern_australian_salmon', 'western_australian_salmon', 'australian_herring',
    'australian_bonito', 'blue_mackerel', 'common_jack_mackerel', 'yellowtail_scad',
    'silver_trevally', 'snook', 'mulloway', 'snapper', 'teraglin', 'samsonfish', 'giant_trevally',
    'queenfish', 'rainbow_runner', 'barracouta', 'yellowtail_kingfish', 'spanish_mackerel',
    'school_mackerel', 'spotted_mackerel', 'grey_mackerel', 'cobia', 'mahi_mahi',
    'longtail_tuna', 'yellowfin_tuna', 'bigeye_tuna', 'albacore', 'southern_bluefin_tuna',
    'wahoo', 'sailfish', 'striped_marlin', 'black_marlin',
  ],
  squid: [
    'dusky_flathead', 'bluespotted_flathead', 'southern_sand_flathead', 'tiger_flathead',
    'mangrove_jack', 'barramundi', 'blue_threadfin', 'king_threadfin', 'mulloway', 'snapper',
    'john_dory', 'teraglin', 'samsonfish', 'giant_trevally', 'coral_trout', 'rankin_cod',
    'red_emperor', 'black_jewfish', 'bar_cod', 'hapuku', 'pink_ling', 'gemfish',
    'yellowtail_kingfish', 'spanish_mackerel', 'cobia', 'mahi_mahi', 'longtail_tuna',
    'yellowfin_tuna', 'bigeye_tuna', 'southern_bluefin_tuna', 'wahoo', 'swordfish',
    'bronze_whaler', 'australian_blacktip_shark', 'spotted_wobbegong', 'gummy_shark',
    'giant_warty_squid', 'giant_squid', 'colossal_squid', 'dana_octopus_squid',
  ],
  whitebait: [
    'tailor', 'eastern_australian_salmon', 'western_australian_salmon', 'australian_herring',
    'australian_bonito', 'blue_mackerel', 'common_jack_mackerel', 'yellowtail_scad',
    'silver_trevally', 'snook', 'barracouta', 'yellowtail_pike', 'queenfish', 'rainbow_runner',
    'giant_trevally', 'yellowtail_kingfish', 'spanish_mackerel', 'school_mackerel',
    'spotted_mackerel', 'mahi_mahi', 'longtail_tuna', 'yellowfin_tuna', 'bigeye_tuna',
    'albacore', 'southern_bluefin_tuna', 'wahoo',
  ],
  worm: [
    'yellowfin_bream', 'black_bream', 'western_yellowfin_bream', 'tarwhine',
    'dusky_flathead', 'bluespotted_flathead', 'southern_sand_flathead', 'tiger_flathead',
    'sand_whiting', 'eastern_school_whiting', 'stout_whiting', 'trumpeter_whiting', 'yellowfin_whiting',
    'ocean_jacket', 'banded_morwong', 'grey_morwong', 'blue_morwong', 'eastern_blue_groper',
    'western_blue_groper', 'greenback_flounder',
  ],
  green_weed: ['luderick', 'rock_blackfish', 'sea_mullet', 'yelloweye_mullet'],
  yabbies: [
    'yellowfin_bream', 'black_bream', 'western_yellowfin_bream', 'tarwhine',
    'sand_whiting', 'eastern_school_whiting', 'stout_whiting', 'trumpeter_whiting', 'yellowfin_whiting',
    'dusky_flathead', 'bluespotted_flathead', 'southern_sand_flathead', 'tiger_flathead',
    'ocean_jacket', 'banded_morwong', 'grey_morwong', 'eastern_blue_groper', 'western_blue_groper',
  ],
  cut_bait: [
    'dusky_flathead', 'bluespotted_flathead', 'southern_sand_flathead', 'tiger_flathead',
    'mangrove_jack', 'barramundi', 'blue_threadfin', 'king_threadfin', 'mulloway', 'tailor',
    'eastern_australian_salmon', 'western_australian_salmon', 'australian_bonito', 'snook',
    'snapper', 'samsonfish', 'giant_trevally', 'queenfish', 'yellowtail_kingfish',
    'spanish_mackerel', 'school_mackerel', 'spotted_mackerel', 'cobia', 'mahi_mahi',
    'longtail_tuna', 'yellowfin_tuna', 'bigeye_tuna', 'southern_bluefin_tuna', 'wahoo',
    'great_barracuda', 'bronze_whaler', 'australian_blacktip_shark', 'gummy_shark', 'spotted_wobbegong',
  ],
  mullet: [
    'dusky_flathead', 'bluespotted_flathead', 'southern_sand_flathead', 'tiger_flathead',
    'mangrove_jack', 'barramundi', 'blue_threadfin', 'king_threadfin', 'mulloway',
    'snapper', 'samsonfish', 'giant_trevally', 'yellowtail_kingfish', 'spanish_mackerel',
    'school_mackerel', 'spotted_mackerel', 'grey_mackerel', 'cobia', 'mahi_mahi',
    'longtail_tuna', 'yellowfin_tuna', 'bigeye_tuna', 'southern_bluefin_tuna',
    'wahoo', 'swordfish', 'striped_marlin', 'black_marlin', 'bronze_whaler',
    'australian_blacktip_shark', 'gummy_shark',
  ],
  pipi: [
    'yellowfin_bream', 'black_bream', 'western_yellowfin_bream', 'tarwhine',
    'sand_whiting', 'eastern_school_whiting', 'stout_whiting', 'trumpeter_whiting', 'yellowfin_whiting',
  ],
  mussel: [
    'yellowfin_bream', 'black_bream', 'western_yellowfin_bream', 'tarwhine', 'luderick',
    'rock_blackfish', 'sea_mullet', 'yelloweye_mullet', 'ocean_jacket', 'banded_morwong',
    'grey_morwong', 'blue_morwong', 'eastern_blue_groper', 'western_blue_groper',
    'baldchin_groper', 'blackspot_tuskfish', 'venus_tuskfish', 'coral_trout',
    'spangled_emperor', 'bluespotted_emperor', 'redthroat_emperor', 'painted_sweetlips',
  ],
};

module.exports = module.exports.map((item) => ({
  ...item,
  targetProfiles: [...(baitTargetProfiles[item.baitType] || [])],
  targetSpeciesIds: [...(baitTargetSpeciesIds[item.baitType] || [])],
}));

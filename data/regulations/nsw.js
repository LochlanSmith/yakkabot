/**
 * NSW general recreational saltwater fish rules.
 *
 * Sources are the NSW DPIRD saltwater bag/size table and the NSW recreational
 * fishing rules pages. This is a game implementation of the general statewide
 * table, not a complete legal compliance checker. Area closures, seasonal rules
 * requiring a location, possession limits, boat limits and method-specific rules
 * are documented in NSW_REGULATIONS.md.
 */
module.exports = {
  id: 'nsw',
  name: 'New South Wales',
  jurisdiction: 'NSW',
  timezone: 'Australia/Sydney',
  lastVerified: '2026-11-29',
  sources: [
    'https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/saltwater-bag-and-size-limits',
    'https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/rule-definitions',
    'https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/perm-prohib-saltwater',
    'https://www.dpird.nsw.gov.au/fishing/species-protection',
    'https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/dusky-flathead-and-lobster-faqs',
  ],
  // NSW DPIRD states a default daily bag limit of 20 for saltwater species not
  // listed in the specific bag/size tables.
  defaultBagLimit: 20,
  // The legal minimum/maximum measurements in the NSW DPIRD tables are total
  // length (TL). Several catalogue weight models store fork length (FL), so
  // use species-specific conversions or conservative FL thresholds below.
  // Coefficients convert recorded FL to estimated TL: TL = a * FL + b.
  lengthConversions: {
    yellowfin_bream: { a: 1.15205, b: -0.46784, source: 'Stewart & Ferrell (2001), NSW Fisheries FRDC 98/138' },
    snapper: { a: 1.1913, b: -0.3436, source: 'Stewart & Ferrell (2001), NSW Fisheries FRDC 98/138' },
    silver_trevally: { a: 1.20174, b: -0.26735, source: 'Stewart & Ferrell (2001), NSW Fisheries FRDC 98/138' },
    tailor: { a: 1.114, b: 0.1764, source: 'East coast tailor stock assessment (Bade 1977; Leigh et al. 2004, 2017), equation TL = 1.114 × FL + 0.1764 cm' },
    yellowtail_kingfish: { a: 1.122, b: 0.9, source: 'Gillanders, Ferrell & Andrew (1999), NSW kingfish tagging data' },
  },
  bagGroups: {
    bream_tarwhine: {
      name: 'Bream and Tarwhine',
      speciesIds: ['yellowfin_bream', 'black_bream', 'tarwhine'],
      dailyLimit: 10,
    },
    non_dusky_flathead: {
      name: 'Other Flathead species',
      speciesIds: ['bluespotted_flathead', 'southern_sand_flathead', 'tiger_flathead', 'deepwater_flathead'],
      dailyLimit: 10,
    },
    deep_sea_fish: {
      name: 'Deep-sea fish',
      speciesIds: ['hapuku', 'bar_cod', 'blue_eye_trevalla', 'gemfish'],
      dailyLimit: 5,
    },
    spanish_spotted_mackerel: {
      name: 'Spanish and Spotted Mackerel',
      speciesIds: ['spanish_mackerel', 'spotted_mackerel'],
      dailyLimit: 5,
    },
    mahi_over_110: {
      name: 'Mahi Mahi over 110 cm',
      speciesIds: ['mahi_mahi'],
      dailyLimit: 1,
      minLengthCmExclusive: 110,
    },
    tuna_90_or_more: {
      name: 'Listed tuna 90 cm or longer',
      speciesIds: ['albacore', 'bigeye_tuna', 'longtail_tuna', 'yellowfin_tuna'],
      dailyLimit: 2,
      minLengthCm: 90,
      alwaysCountsSpeciesIds: ['albacore'], // No species-specific FL-to-TL conversion in this profile; count Albacore in the stricter 90cm+ category conservatively.
    },
    tuna_under_90: {
      name: 'Listed tuna under 90 cm',
      speciesIds: ['albacore', 'bigeye_tuna', 'longtail_tuna', 'yellowfin_tuna'],
      dailyLimit: 5,
      maxLengthCmExclusive: 90,
      excludeSpeciesIds: ['albacore'],
    },
    whiting: {
      name: 'Whiting',
      speciesIds: ['sand_whiting', 'eastern_school_whiting', 'stout_whiting', 'trumpeter_whiting', 'yellowfin_whiting'],
      dailyLimit: 20,
    },
    trevallies: {
      name: 'Trevallies',
      speciesIds: ['silver_trevally', 'giant_trevally', 'brassy_trevally', 'bigeye_trevally', 'goldspot_trevally', 'golden_trevally'],
      dailyLimit: 10,
    },
    sharks: {
      name: 'Sharks and rays',
      speciesIds: ['gummy_shark', 'bronze_whaler', 'australian_blacktip_shark', 'port_jackson_shark'],
      dailyLimit: 5,
    },
    whaler_blue_shark_cap: {
      name: 'Whaler and blue sharks',
      speciesIds: ['bronze_whaler', 'australian_blacktip_shark'],
      dailyLimit: 1,
    },
  },
  rules: {
    // Bream and Tarwhine share a combined daily bag limit.
    yellowfin_bream: { minCm: 25, minCmFL: 22.1 },
    black_bream: { minCm: 25 },
    tarwhine: { minCm: 20 },

    // Dusky flathead has a slot limit: retain 36–70 cm inclusive.
    dusky_flathead: { minCm: 36, maxCm: 70, bagLimit: 5 },
    bluespotted_flathead: { minCm: 33 },

    // Sand whiting has the specified 27 cm minimum; other whiting species
    // retain the common group bag limit but no minimum is added here.
    sand_whiting: { minCm: 27, minCmFL: 25 },
    greenback_flounder: { minCm: 25 },

    australian_bonito: { bagLimit: 10 },
    australian_sardine: { bagLimit: 100 },
    australian_anchovy: { bagLimit: 100 },
    eastern_australian_salmon: { bagLimit: 5 },
    eastern_sea_garfish: { bagLimit: 20 },
    southern_garfish: { bagLimit: 50 },
    ocean_jacket: { bagLimit: 20 },
    blue_mackerel: { bagLimit: 50 },
    common_jack_mackerel: { bagLimit: 50 },
    yellowtail_scad: { bagLimit: 50 },
    sea_mullet: { minCm: 30, bagLimit: 20 },
    luderick: { minCm: 27, bagLimit: 10 },
    mangrove_jack: { bagLimit: 5 },

    spanish_mackerel: { minCm: 75 },
    spotted_mackerel: { minCm: 60 },
    grey_morwong: { minCm: 30, bagLimit: 10 },
    jackass_morwong: { minCm: 30, minCmFL: 30, bagLimit: 10 },
    banded_morwong: { bagLimit: 5 },
    moses_perch: { bagLimit: 5 },
    mulloway: { minCm: 70, bagLimit: 1 },
    pearl_perch: { minCm: 30, bagLimit: 5 },
    eastern_red_scorpionfish: { bagLimit: 5 },
    redfish: { minCm: 25, bagLimit: 1 },
    rock_blackfish: { minCm: 30, bagLimit: 10 },
    silver_trevally: { minCm: 30 },
    cobia: { bagLimit: 5 },
    mahi_mahi: { minCm: 60, bagLimit: 10 },
    hapuku: {},
    bar_cod: {},
    blue_eye_trevalla: {},
    gemfish: { bagLimit: 2 },
    snapper: { minCm: 30, bagLimit: 10 },
    tailor: { minCm: 30, bagLimit: 10 },
    teraglin: { minCm: 38, bagLimit: 5 },
    yellowtail_kingfish: { minCm: 65, bagLimit: 5 },
    samsonfish: { bagLimit: 5 },
    sailfish: { bagLimit: 1 },
    striped_marlin: { bagLimit: 1 },
    black_marlin: { bagLimit: 1 },
    swordfish: { bagLimit: 1 },
    wahoo: { bagLimit: 5 },
    southern_bluefin_tuna: { bagLimit: 1 },

    // Wobbegong are release-only. Eastern Blue Groper line fishing is
    // prohibited; the fish is excluded from the NSW line-fishing catch pool.
    spotted_wobbegong: { protected: true },
    eastern_blue_groper: { protected: true, lineFishingProhibited: true, lineFishingProhibitedUntil: '2028-03-01' },
  },
};

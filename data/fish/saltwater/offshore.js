const { makeFish } = require('./_factory');

module.exports = [
  ['yellowtail_kingfish', 'Yellowtail Kingfish', 'Seriola lalandi', 30, 190, 'rare', 1.35, 16.0, 44, 'pelagic', 0.0000105],
  ['spanish_mackerel', 'Spanish Mackerel', 'Scomberomorus commerson', 45, 190, 'rare', 0.8, 14.0, 48, 'mackerel', 0.000008],
  ['school_mackerel', 'School Mackerel', 'Scomberomorus queenslandicus', 30, 100, 'uncommon', 1.5, 7.5, 92, 'mackerel', 0.000008],
  ['spotted_mackerel', 'Spotted Mackerel', 'Scomberomorus munroi', 30, 110, 'rare', 0.95, 8.5, 110, 'mackerel', 0.000008],
  ['grey_mackerel', 'Grey Mackerel', 'Scomberomorus semifasciatus', 35, 120, 'rare', 0.7, 9.5, 116, 'mackerel', 0.000008],
  ['mahi_mahi', 'Mahi Mahi (Dolphinfish)', 'Coryphaena hippurus', 35, 180, 'rare', 0.8, 12.0, 40, 'pelagic', 0.000009],
  ['longtail_tuna', 'Longtail Tuna', 'Thunnus tonggol', 40, 160, 'rare', 0.7, 18.0, 38, 'tuna', 0.0000087],
  ['yellowfin_tuna', 'Yellowfin Tuna', 'Thunnus albacares', 50, 200, 'legendary', 0.24, 30.0, 32, 'tuna', 0.0000082],
  ['bigeye_tuna', 'Bigeye Tuna', 'Thunnus obesus', 50, 200, 'legendary', 0.16, 32.0, 33, 'tuna', 0.0000082],
  ['albacore', 'Albacore', 'Thunnus alalunga', 40, 120, 'rare', 0.75, 15.0, 112, 'tuna', 0.0000085],
  ['southern_bluefin_tuna', 'Southern Bluefin Tuna', 'Thunnus maccoyii', 60, 220, 'legendary', 0.12, 38.0, 35, 'tuna', 0.000008],
  ['striped_marlin', 'Striped Marlin', 'Kajikia audax', 100, 350, 'legendary', 0.06, 125.0, 15, 'marlin', 0.0000075],
  ['swordfish', 'Swordfish', 'Xiphias gladius', 100, 400, 'legendary', 0.035, 140.0, 10, 'marlin', 0.0000068],
  ['wahoo', 'Wahoo', 'Acanthocybium solandri', 50, 190, 'legendary', 0.11, 25.0, 51, 'mackerel', 0.000008],
  ['sailfish', 'Sailfish', 'Istiophorus platypterus', 100, 300, 'legendary', 0.045, 100.0, 14, 'marlin', 0.0000072],
  ['black_marlin', 'Black Marlin', 'Istiompax indica', 120, 450, 'legendary', 0.025, 190.0, 10, 'marlin', 0.0000072],
  ['great_barracuda', 'Great Barracuda', 'Sphyraena barracuda', 45, 180, 'rare', 0.55, 22.0, 43, 'mackerel', 0.000008],
  ['gummy_shark', 'Gummy Shark', 'Mustelus antarcticus', 50, 170, 'rare', 0.7, 20.0, 36, 'bottom', 0.000009],
  ['bronze_whaler', 'Bronze Whaler', 'Carcharhinus brachyurus', 90, 300, 'legendary', 0.08, 105.0, 13, 'pelagic', 0.000008],
  ['australian_blacktip_shark', 'Australian Blacktip Shark', 'Carcharhinus tilstoni', 70, 220, 'rare', 0.3, 38.0, 27, 'pelagic', 0.000008],
  ['spotted_wobbegong', 'Spotted Wobbegong', 'Orectolobus maculatus', 60, 180, 'rare', 0.35, 18.0, 34, 'bottom', 0.000009],
  ['port_jackson_shark', 'Port Jackson Shark', 'Heterodontus portusjacksoni', 50, 160, 'uncommon', 0.7, 9.0, 14, 'bottom', 0.000009],
  ['ocean_perch', 'Ocean Perch', 'Helicolenus percoides', 15, 45, 'uncommon', 1.25, 2.0, 72, 'bottom', 0.000011],
  ['orange_roughy', 'Orange Roughy', 'Hoplostethus atlanticus', 25, 65, 'legendary', 0.12, 2.5, 92, 'bottom', 0.000009],
];

module.exports = module.exports.map(makeFish);

const { makeFish } = require('./_factory');

module.exports = [
  ['coral_trout', 'Coral Trout', 'Plectropomus leopardus', 25, 100, 'rare', 1.5, 9.0, 145, 'reef', 0.000013],
  ['baldchin_groper', 'Baldchin Groper', 'Choerodon rubescens', 25, 90, 'rare', 0.65, 7.0, 135, 'wrasse', 0.000014],
  ['bluespotted_emperor', 'Bluespotted Emperor', 'Lethrinus punctulatus', 20, 70, 'uncommon', 1.7, 4.0, 88, 'reef', 0.000012],
  ['spangled_emperor', 'Spangled Emperor', 'Lethrinus nebulosus', 25, 100, 'uncommon', 1.55, 8.5, 105, 'reef', 0.000012],
  ['redthroat_emperor', 'Redthroat Emperor', 'Lethrinus miniatus', 25, 90, 'rare', 1.0, 7.5, 120, 'reef', 0.000012],
  ['redspot_emperor', 'Redspot Emperor', 'Lethrinus lentjan', 20, 70, 'uncommon', 1.3, 4.5, 88, 'reef', 0.000012],
  ['painted_sweetlips', 'Painted Sweetlips', 'Diagramma pictum', 25, 90, 'rare', 0.8, 7.0, 112, 'reef', 0.000013],
  ['goldband_snapper', 'Goldband Snapper', 'Pristipomoides multidens', 25, 90, 'rare', 0.8, 7.5, 128, 'snapper', 0.000012],
  ['golden_snapper', 'Golden Snapper', 'Lutjanus johnii', 25, 100, 'rare', 0.9, 9.0, 132, 'snapper', 0.000012],
  ['crimson_snapper', 'Crimson Snapper', 'Lutjanus erythropterus', 20, 75, 'uncommon', 1.5, 5.2, 98, 'snapper', 0.000012],
  ['saddletail_snapper', 'Saddletail Snapper', 'Lutjanus malabaricus', 25, 100, 'rare', 0.85, 9.0, 130, 'snapper', 0.000012],
  ['stripey_snapper', 'Stripey Snapper', 'Lutjanus carponotatus', 15, 50, 'uncommon', 1.4, 2.5, 78, 'snapper', 0.000012],
  ['brownstripe_snapper', 'Brownstripe Snapper', 'Lutjanus vitta', 15, 50, 'uncommon', 1.3, 2.3, 76, 'snapper', 0.000012],
  ['black_jewfish', 'Black Jewfish', 'Protonibea diacanthus', 35, 150, 'legendary', 0.35, 22.0, 52, 'snapper', 0.000009],
  ['rankin_cod', 'Rankin Cod', 'Epinephelus rankini', 30, 110, 'rare', 0.65, 13.0, 140, 'reef', 0.000012],
  ['red_emperor', 'Red Emperor', 'Lutjanus sebae', 30, 110, 'rare', 0.8, 12.0, 165, 'snapper', 0.000012],
  ['moses_perch', 'Moses Perch', 'Lutjanus russellii', 18, 55, 'uncommon', 1.7, 3.0, 82, 'snapper', 0.000012],
  ['longnose_emperor', 'Longnose Emperor', 'Lethrinus olivaceus', 25, 100, 'rare', 0.75, 9.0, 125, 'reef', 0.000012],
  ['blackspot_tuskfish', 'Blackspot Tuskfish', 'Choerodon schoenleinii', 25, 85, 'rare', 0.7, 7.0, 128, 'wrasse', 0.000014],
  ['venus_tuskfish', 'Venus Tuskfish', 'Choerodon venustus', 20, 70, 'uncommon', 1.3, 5.0, 112, 'wrasse', 0.000014],
  ['eastern_red_scorpionfish', 'Eastern Red Scorpionfish', 'Scorpaena cardinalis', 15, 45, 'uncommon', 1.1, 2.0, 68, 'bottom', 0.000011],
  ['boarfish', 'Boarfish', 'Pentaceropsis recurvirostris', 20, 55, 'uncommon', 1.1, 2.5, 74, 'bottom', 0.000011],
  ['bar_cod', 'Bar Cod', 'Epinephelus ergastularius', 35, 140, 'legendary', 0.18, 24.0, 190, 'bottom', 0.000012],
  ['cobia', 'Cobia', 'Rachycentron canadum', 40, 180, 'rare', 0.55, 18.0, 46, 'pelagic', 0.000009],
];

module.exports = module.exports.map(makeFish);

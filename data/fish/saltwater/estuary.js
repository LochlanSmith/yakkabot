const { makeFish } = require('./_factory');

module.exports = [
  ['yellowfin_bream', 'Yellowfin Bream', 'Acanthopagrus australis', 12, 55, 'common', 17, 1.6, 56, 'bream', 0.0000125],
  ['black_bream', 'Black Bream', 'Acanthopagrus butcheri', 12, 55, 'common', 7.8, 1.8, 58, 'bream', 0.0000128],
  ['western_yellowfin_bream', 'Western Yellowfin Bream', 'Acanthopagrus morrisoni', 12, 50, 'uncommon', 2.5, 1.6, 54, 'bream', 0.0000125],
  ['dusky_flathead', 'Dusky Flathead', 'Platycephalus fuscus', 18, 100, 'common', 12.5, 4.5, 68, 'flathead', 0.0000072],
  ['bluespotted_flathead', 'Bluespotted Flathead', 'Platycephalus caeruleopunctatus', 15, 65, 'uncommon', 4.5, 2.7, 62, 'flathead', 0.0000074],
  ['southern_sand_flathead', 'Southern Sand Flathead', 'Platycephalus bassensis', 15, 60, 'common', 6.2, 2.5, 60, 'flathead', 0.0000075],
  ['tiger_flathead', 'Tiger Flathead', 'Platycephalus richardsoni', 15, 65, 'uncommon', 4.8, 3.2, 66, 'flathead', 0.0000073],
  ['sand_whiting', 'Sand Whiting', 'Sillago ciliata', 12, 48, 'common', 10.5, 0.9, 48, 'whiting', 0.0000095],
  ['eastern_school_whiting', 'Eastern School Whiting', 'Sillago flindersi', 12, 35, 'common', 7.5, 0.5, 38, 'whiting', 0.0000092],
  ['stout_whiting', 'Stout Whiting', 'Sillago robusta', 12, 35, 'common', 4.2, 0.6, 39, 'whiting', 0.0000092],
  ['trumpeter_whiting', 'Trumpeter Whiting', 'Sillago maculata', 12, 38, 'common', 4.8, 0.7, 42, 'whiting', 0.0000094],
  ['yellowfin_whiting', 'Yellowfin Whiting', 'Sillago schomburgkii', 12, 42, 'common', 4.1, 0.7, 43, 'whiting', 0.0000094],
  ['tarwhine', 'Tarwhine', 'Rhabdosargus sarba', 12, 45, 'common', 6.0, 1.3, 49, 'bream', 0.000013],
  ['luderick', 'Luderick (Blackfish)', 'Girella tricuspidata', 18, 55, 'common', 7.5, 1.6, 43, 'weed', 0.000013],
  ['rock_blackfish', 'Rock Blackfish', 'Girella elevata', 20, 60, 'uncommon', 3.8, 2.8, 52, 'weed', 0.000013],
  ['sea_mullet', 'Sea Mullet', 'Mugil cephalus', 20, 75, 'common', 5.2, 2.2, 42, 'weed', 0.000009],
  ['yelloweye_mullet', 'Yelloweye Mullet', 'Aldrichetta forsteri', 15, 45, 'common', 5.0, 0.8, 35, 'weed', 0.000009],
  ['eastern_sea_garfish', 'Eastern Sea Garfish', 'Hyporhamphus australis', 15, 45, 'common', 4.8, 0.6, 36, 'garfish', 0.0000085],
  ['southern_garfish', 'Southern Garfish', 'Hyporhamphus melanochir', 15, 42, 'common', 4.1, 0.5, 37, 'garfish', 0.0000083],
  ['mangrove_jack', 'Mangrove Jack', 'Lutjanus argentimaculatus', 18, 90, 'rare', 2.0, 8.0, 88, 'jack', 0.000014],
  ['barramundi', 'Barramundi', 'Lates calcarifer', 25, 130, 'rare', 1.7, 12.0, 98, 'jack', 0.000012],
  ['blue_threadfin', 'Blue Threadfin', 'Eleutheronema tetradactylum', 25, 120, 'uncommon', 2.5, 8.5, 84, 'threadfin', 0.000011],
  ['king_threadfin', 'King Threadfin', 'Polydactylus macrochir', 30, 145, 'rare', 1.2, 11.0, 94, 'threadfin', 0.000011],
  ['estuary_cobbler', 'Estuary Cobbler', 'Cnidoglanis macrocephalus', 20, 70, 'uncommon', 2.8, 4.0, 48, 'bottom', 0.000010],
];

module.exports = module.exports.map(makeFish);

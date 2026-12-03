module.exports = [
  { id: 'mono_4lb', name: '1.8 kg Monofilament (100 m)', brand: 'Generic', model: 'Nylon mono 1.8 kg', category: 'line', price: 35, lineType: 'mono', breakingStrainKg: 1.814, spoolLengthM: 100, levelReq: 1 },
  { id: 'mono_6lb', name: '2.7 kg Monofilament (150 m)', brand: 'Generic', model: 'Nylon mono 2.7 kg', category: 'line', price: 55, lineType: 'mono', breakingStrainKg: 2.722, spoolLengthM: 150, levelReq: 2 },
  { id: 'mono_10lb', name: '4.5 kg Monofilament (150 m)', brand: 'Generic', model: 'Nylon mono 4.5 kg', category: 'line', price: 75, lineType: 'mono', breakingStrainKg: 4.536, spoolLengthM: 150, levelReq: 4 },
  { id: 'mono_15lb', name: '6.8 kg Monofilament (150 m)', brand: 'Generic', model: 'Nylon mono 6.8 kg', category: 'line', price: 95, lineType: 'mono', breakingStrainKg: 6.804, spoolLengthM: 150, levelReq: 7 },
  { id: 'braid_10lb', name: 'Daiwa J-Braid 4.5 kg (150 m)', brand: 'Daiwa', model: 'J-Braid 4.5 kg', category: 'line', price: 145, lineType: 'braid', breakingStrainKg: 4.536, spoolLengthM: 150, levelReq: 5 },
  { id: 'braid_20lb', name: 'Daiwa J-Braid 9.1 kg (150 m)', brand: 'Daiwa', model: 'J-Braid 9.1 kg', category: 'line', price: 185, lineType: 'braid', breakingStrainKg: 9.072, spoolLengthM: 150, levelReq: 9 },
  { id: 'braid_30lb', name: 'Daiwa J-Braid 13.6 kg (150 m)', brand: 'Daiwa', model: 'J-Braid 13.6 kg', category: 'line', price: 230, lineType: 'braid', breakingStrainKg: 13.608, spoolLengthM: 150, levelReq: 13 },
  { id: 'braid_50lb', name: 'Daiwa J-Braid 22.7 kg (150 m)', brand: 'Daiwa', model: 'J-Braid 22.7 kg', category: 'line', price: 290, lineType: 'braid', breakingStrainKg: 22.680, spoolLengthM: 150, levelReq: 18 },
];

// Heavy offshore braid and IGFA-style mono classes for the specialist game outfits.
module.exports.push(
  { id: 'braid_27kg_300m', name: '27.2 kg Offshore Braid (300 m)', brand: 'Daiwa', model: 'J-Braid 27.2 kg', category: 'line', price: 520, lineType: 'braid', breakingStrainKg: 27.2, spoolLengthM: 300, levelReq: 19 },
  { id: 'braid_36kg_300m', name: '36.3 kg Offshore Braid (300 m)', brand: 'Daiwa', model: 'J-Braid 36.3 kg', category: 'line', price: 690, lineType: 'braid', breakingStrainKg: 36.3, spoolLengthM: 300, levelReq: 22 },
  { id: 'braid_45kg_300m', name: '45.4 kg Offshore Braid (300 m)', brand: 'Daiwa', model: 'J-Braid 45.4 kg', category: 'line', price: 860, lineType: 'braid', breakingStrainKg: 45.4, spoolLengthM: 300, levelReq: 24 },
  { id: 'braid_54kg_300m', name: '54.4 kg Offshore Braid (300 m)', brand: 'Daiwa', model: 'J-Braid 54.4 kg', category: 'line', price: 1050, lineType: 'braid', breakingStrainKg: 54.4, spoolLengthM: 300, levelReq: 26 },
  { id: 'mono_game_15kg_600m', name: '15 kg Game Mono (600 m)', brand: 'Shimano', model: 'Tiagra Game Mono 15 kg', category: 'line', price: 680, lineType: 'mono', breakingStrainKg: 15, spoolLengthM: 600, levelReq: 16 },
  { id: 'mono_game_24kg_500m', name: '24 kg Game Mono (500 m)', brand: 'Shimano', model: 'Tiagra Game Mono 24 kg', category: 'line', price: 950, lineType: 'mono', breakingStrainKg: 24, spoolLengthM: 500, levelReq: 19 },
  { id: 'mono_game_37kg_480m', name: '37 kg Game Mono (480 m)', brand: 'Shimano', model: 'Tiagra Game Mono 37 kg', category: 'line', price: 1450, lineType: 'mono', breakingStrainKg: 37, spoolLengthM: 480, levelReq: 22 },
  { id: 'mono_game_60kg_900m', name: '60 kg Heavy Game Mono (900 m)', brand: 'Shimano', model: 'Tiagra Game Mono 60 kg', category: 'line', price: 2350, lineType: 'mono', breakingStrainKg: 60, spoolLengthM: 900, levelReq: 27 },
);


// Custom game-only deepwater monofilament classes matched to the specialist
// overhead rods and reels at levels 48, 56 and 60.
module.exports.push(
  { id: 'mono_deepwater_100kg_1000m', name: '100 kg Deepwater Mono (1,000 m)', brand: 'Custom Deepwater Tackle', model: '100 kg Deepwater Mono', category: 'line', price: 4500, lineType: 'mono', breakingStrainKg: 100, spoolLengthM: 1000, levelReq: 48 },
  { id: 'mono_deepwater_200kg_1000m', name: '200 kg Deepwater Mono (1,000 m)', brand: 'Custom Deepwater Tackle', model: '200 kg Deepwater Mono', category: 'line', price: 7000, lineType: 'mono', breakingStrainKg: 200, spoolLengthM: 1000, levelReq: 56 },
  { id: 'mono_deepwater_300kg_1200m', name: '300 kg Deepwater Mono (1,200 m)', brand: 'Custom Deepwater Tackle', model: '300 kg Deepwater Mono', category: 'line', price: 9500, lineType: 'mono', breakingStrainKg: 300, spoolLengthM: 1200, levelReq: 60 },
);

module.exports = [
  {
    id: 'shimano_sienna_2500', name: 'Shimano Sienna FG 2500', brand: 'Shimano', model: 'Sienna FG 2500', category: 'reel', price: 340,
    description: '2500-size spin reel with 4 kg maximum drag.', maxDragKg: 4, size: 2500, levelReq: 2,
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/spinning/a0710000020emhkaaw.html',
  },
  {
    id: 'shimano_sienna_4000', name: 'Shimano Sienna FG 4000', brand: 'Shimano', model: 'Sienna FG 4000', category: 'reel', price: 420,
    description: '4000-size spin reel with 8.5 kg maximum drag.', maxDragKg: 8.5, size: 4000, levelReq: 6,
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/spinning/a0710000020emhkaaw.html',
  },
  {
    id: 'daiwa_td_sol_mq_3000d', name: 'Daiwa 25 TD Sol MQ 3000D', brand: 'Daiwa', model: '25 TD Sol MQ 3000D', category: 'reel', price: 790,
    description: '3000-size saltwater spin reel with 10 kg maximum drag.', maxDragKg: 10, size: 3000, levelReq: 12,
    specsSource: 'https://daiwafishing.com.au/products/25-td-sol-mq',
  },
  {
    id: 'daiwa_td_sol_mq_4000d_cxh', name: 'Daiwa 25 TD Sol MQ 4000D-CXH', brand: 'Daiwa', model: '25 TD Sol MQ 4000D-CXH', category: 'reel', price: 890,
    description: '4000-size saltwater spin reel with 12 kg maximum drag.', maxDragKg: 12, size: 4000, levelReq: 16,
    specsSource: 'https://daiwafishing.com.au/products/25-td-sol-mq',
  },
  {
    id: 'daiwa_td_sol_mq_5000d_cxh', name: 'Daiwa 25 TD Sol MQ 5000D-CXH', brand: 'Daiwa', model: '25 TD Sol MQ 5000D-CXH', category: 'reel', price: 950,
    description: '5000-size saltwater spin reel with 12 kg maximum drag and a deeper braid spool.', maxDragKg: 12, size: 5000, levelReq: 18,
    specsSource: 'https://daiwafishing.com.au/products/25-td-sol-mq',
  },
];

// Extended Shimano and Daiwa Australian-market spinning reel catalogue.
const makeAdditionalReel = (entry) => ({
  category: 'reel',
  shop: true,
  marketLabel: 'Australian-market model',
  ...entry,
});

module.exports.push(
  // Shimano mid-range and premium spinning reels.
  ...[
    ['shimano_nexave_fj_2500hg', 'Shimano Nexave FJ 2500HG', 2500, 4, 550, 3, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slx2fqas.html'],
    ['shimano_nexave_fj_4000hg', 'Shimano Nexave FJ 4000HG', 4000, 11, 650, 5, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slx2fqas.html'],
    ['shimano_nasci_fd_2500hg', 'Shimano Nasci FD 2500HG', 2500, 9, 850, 6, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slx0xqac.html'],
    ['shimano_nasci_fd_4000xg', 'Shimano Nasci FD 4000XG', 4000, 11, 990, 8, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slx0xqac.html'],
    ['shimano_stradic_fm_2500hg', 'Shimano Stradic FM 2500HG', 2500, 9, 1450, 10, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slvodqas.html'],
    ['shimano_stradic_fm_4000xg', 'Shimano Stradic FM 4000XG', 4000, 11, 1650, 12, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slvodqas.html'],
    ['shimano_vanford_fa_2500hg', 'Shimano Vanford FA 2500HG', 2500, 9, 1750, 13, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slwfsqac.html'],
    ['shimano_vanford_fa_4000', 'Shimano Vanford FA 4000', 4000, 11, 1950, 15, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slwfsqac.html'],
    ['shimano_sustain_fk_2500hg', 'Shimano Sustain FK 2500HG', 2500, 9, 1850, 14, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slwyhqac.html'],
    ['shimano_sustain_fk_4000xg', 'Shimano Sustain FK 4000XG', 4000, 11, 2100, 16, 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slwyhqac.html'],
    ['shimano_saragosa_swa_6000hg', 'Shimano Saragosa SW-A 6000HG', 6000, 10, 2650, 17, 'https://fish.shimano.com/en-AU/product/reels/saltwaterspinning/a075f00002k2gakqam.html'],
    ['shimano_saragosa_swa_8000hg', 'Shimano Saragosa SW-A 8000HG', 8000, 16, 3100, 20, 'https://fish.shimano.com/en-AU/product/reels/saltwaterspinning/a075f00002k2gakqam.html'],
    ['shimano_saragosa_swa_14000xg', 'Shimano Saragosa SW-A 14000XG', 14000, 15, 3400, 22, 'https://fish.shimano.com/en-AU/product/reels/saltwaterspinning/a075f00002k2gakqam.html'],
  ].map(([id, name, size, maxDragKg, price, levelReq, specsSource]) => makeAdditionalReel({
    id, name, brand: 'Shimano', model: name.replace('Shimano ', ''), size, maxDragKg, price, levelReq,
    description: `${size}-size Shimano spinning reel with ${maxDragKg} kg maximum drag.`, specsSource,
  })),

  // Daiwa 24 TD Black MQ and 25 Saltiga spin reels.
  ...[
    ['daiwa_td_black_mq_2500d', 'Daiwa 24 TD Black MQ 2500D', 2500, 5, 800, 6],
    ['daiwa_td_black_mq_3000d', 'Daiwa 24 TD Black MQ 3000D', 3000, 10, 1050, 9],
    ['daiwa_td_black_mq_4000dc', 'Daiwa 24 TD Black MQ 4000D-C', 4000, 12, 1250, 12],
    ['daiwa_td_black_mq_5000dc', 'Daiwa 24 TD Black MQ 5000D-C', 5000, 12, 1450, 14],
  ].map(([id, name, size, maxDragKg, price, levelReq]) => makeAdditionalReel({
    id, name, brand: 'Daiwa', model: name.replace('Daiwa ', ''), size, maxDragKg, price, levelReq,
    description: `${size}-size Daiwa MQ spinning reel with ${maxDragKg} kg maximum drag.`,
    specsSource: 'https://daiwafishing.com.au/products/24-td-black-mq',
  })),
  ...[
    ['daiwa_25_saltiga_10000h', 'Daiwa 25 Saltiga 10000-H', 10000, 25, 6500, 24],
    ['daiwa_25_saltiga_14000xh', 'Daiwa 25 Saltiga 14000-XH', 14000, 25, 7300, 26],
    ['daiwa_25_saltiga_18000h', 'Daiwa 25 Saltiga 18000-H', 18000, 30, 8200, 28],
  ].map(([id, name, size, maxDragKg, price, levelReq]) => makeAdditionalReel({
    id, name, brand: 'Daiwa', model: name.replace('Daiwa ', ''), size, maxDragKg, price, levelReq,
    description: `${size}-size flagship saltwater spinning reel with ${maxDragKg} kg maximum drag.`,
    specsSource: 'https://daiwafishing.com.au/products/25-saltiga',
  })),
);

// Popular JDM flagship and mid/high-tier spinning reels.
// Catalogue pricing is game currency. Drag values follow published model-size
// class data where available and are game-facing equipment attributes.
module.exports.push(
  ...[
    ['shimano_23_vanquish_c2500s', 'Shimano 23 Vanquish C2500S', 2500, 3, 2050, 15],
    ['shimano_23_vanquish_4000xg', 'Shimano 23 Vanquish 4000XG', 4000, 11, 2350, 17],
    ['shimano_24_twin_power_2500s', 'Shimano 24 Twin Power 2500S', 2500, 4, 2250, 16],
    ['shimano_24_twin_power_4000xg', 'Shimano 24 Twin Power 4000XG', 4000, 11, 2550, 18],
    ['shimano_24_twin_power_c5000xg', 'Shimano 24 Twin Power C5000XG', 5000, 11, 2750, 19],
    ['shimano_22_stella_4000xg', 'Shimano 22 Stella 4000XG', 4000, 11, 5250, 25],
    ['shimano_22_stella_c5000xg', 'Shimano 22 Stella C5000XG', 5000, 11, 5650, 26],
  ].map(([id, name, size, maxDragKg, price, levelReq]) => makeAdditionalReel({
    id, name, brand: 'Shimano', model: name.replace('Shimano ', ''), size, maxDragKg, price, levelReq,
    description: `${size}-size JDM Shimano spinning reel with ${maxDragKg} kg maximum drag.`,
    marketLabel: 'JDM import · premium spinning reel',
    specsSource: 'https://fish.shimano.com/ja-JP/support/c/product-related/reel/reel_exploded_view/spinning_small.html',
  })),
  ...[
    ['daiwa_22_exist_lt2500s', 'Daiwa 22 Exist LT2500S', 2500, 5, 3850, 20],
    ['daiwa_22_exist_pc_lt3000', 'Daiwa 22 Exist PC LT3000', 3000, 10, 4150, 22],
    ['daiwa_24_certate_lt3000_ch', 'Daiwa 24 Certate LT3000-CH', 3000, 10, 2750, 18],
    ['daiwa_24_certate_lt4000_cxh', 'Daiwa 24 Certate LT4000-CXH', 4000, 12, 3050, 20],
    ['daiwa_23_airity_lt2500s', 'Daiwa 23 Airity LT2500S', 2500, 5, 3250, 18],
    ['daiwa_23_airity_lt4000_xh', 'Daiwa 23 Airity LT4000-XH', 4000, 10, 3550, 20],
  ].map(([id, name, size, maxDragKg, price, levelReq]) => makeAdditionalReel({
    id, name, brand: 'Daiwa', model: name.replace('Daiwa ', ''), size, maxDragKg, price, levelReq,
    description: `${size}-size JDM Daiwa spinning reel with ${maxDragKg} kg maximum drag.`,
    marketLabel: 'JDM import · premium spinning reel',
    specsSource: name.includes('Exist') ? 'https://www.daiwa.com/jp/product/exist' : name.includes('Airity') ? 'https://daiwafishing.com.au/collections/spin-reels' : 'https://daiwafishing.com.au/collections/spin-reels',
  }))
);


module.exports.push(
  ...[
    ['shimano_sienna_fg_1000', 'Shimano Sienna FG 1000', 1000, 3, 280, 1],
    ['shimano_sienna_fg_2000', 'Shimano Sienna FG 2000', 2000, 4, 290, 1],
    ['shimano_sienna_fg_compact_3000', 'Shimano Sienna FG Compact 3000', 3000, 8.5, 320, 2],
  ].map(([id, name, size, maxDragKg, price, levelReq]) => ({
    id, name, brand: 'Shimano', model: name.replace('Shimano ', ''), category: 'reel', price,
    description: `${size}-size Shimano Sienna FG spinning reel with ${maxDragKg} kg maximum drag.`,
    size, maxDragKg, levelReq, marketLabel: 'Australian-market model',
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/spinning/a0710000020emhkaaw.html',
  }))
);

// Added mainstream Australian-market reel options across budget and mid-range tiers.
// Model sizes and maximum drag values are taken from the manufacturers' published specifications.
module.exports.push(
  ...[
    ['okuma_ceymar_hd_1000', 'Okuma Ceymar HD 1000', 1000, 5, 320, 2, 196],
    ['okuma_ceymar_hd_2500', 'Okuma Ceymar HD 2500', 2500, 6, 340, 3, 235],
    ['okuma_ceymar_hd_3000', 'Okuma Ceymar HD 3000', 3000, 6, 350, 3, 235],
    ['okuma_ceymar_hd_4000', 'Okuma Ceymar HD 4000', 4000, 9, 390, 5, 273],
  ].map(([id, name, size, maxDragKg, price, levelReq, weightG]) => ({
    id, name, brand: 'Okuma', model: name.replace('Okuma ', ''), category: 'reel', price,
    description: `${size}-size Okuma Ceymar HD spinning reel with ${maxDragKg} kg maximum drag.`,
    size, maxDragKg, weightG, levelReq, marketLabel: 'Australian-market model',
    specsSource: 'https://www.okumafishing.com/en/product/Ceymar-HD-Spinning-Reel.html',
  })),
  ...[
    ['penn_pursuit_iv_3000', 'Penn Pursuit IV 3000', 3000, 5.44, 420, 4],
    ['penn_pursuit_iv_8000', 'Penn Pursuit IV 8000', 8000, 11.34, 520, 8],
  ].map(([id, name, size, maxDragKg, price, levelReq]) => ({
    id, name, brand: 'Penn', model: name.replace('Penn ', ''), category: 'reel', price,
    description: `${size}-size Penn Pursuit IV spinning reel with ${maxDragKg.toFixed(1)} kg maximum drag.`,
    size, maxDragKg, levelReq, marketLabel: 'International model · Australian retail availability varies',
    specsSource: 'https://www.pennfishing.com/products/pursuit-iv-spinning-reel-1310276',
  })),
  ...[
    ['jarvis_walker_pro_hunter_ph2_3000', 'Jarvis Walker Pro Hunter PH2 3000', 3000, 5.0, 95, 1],
    ['jarvis_walker_pro_hunter_ph2_5000', 'Jarvis Walker Pro Hunter PH2 5000', 5000, 5.0, 110, 2],
    ['jarvis_walker_pro_hunter_ph2_6000', 'Jarvis Walker Pro Hunter PH2 6000', 6000, 5.9, 120, 3],
    ['jarvis_walker_pro_hunter_ph2_8000', 'Jarvis Walker Pro Hunter PH2 8000', 8000, 10.0, 145, 5],
  ].map(([id, name, size, maxDragKg, price, levelReq]) => ({
    id, name, brand: 'Jarvis Walker', model: name.replace('Jarvis Walker ', ''), category: 'reel', price,
    description: `${size}-size Jarvis Walker Pro Hunter PH2 spinning reel with ${maxDragKg.toFixed(1)} kg maximum drag.`,
    size, maxDragKg, levelReq, marketLabel: 'Australian-market model',
    specsSource: 'https://www.jarviswalker.com.au/products/jarvis-walker-prohunter-ph2-spin-reels',
  })),
);

// Conventional two-speed and lever-drag game reels to match the overhead rods.
// Maximum drag and published line capacities are from Shimano Australia's product tables.
module.exports.push(
  {
    id: 'shimano_tiagra_30wlrs_a', name: 'Shimano Tiagra 30WLRSA',
    brand: 'Shimano', model: 'Tiagra 30WLRSA', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', size: 30,
    maxDragKg: 16, price: 10500, levelReq: 18, shop: true,
    weightG: 1575, twoSpeed: true, monoCapacityKg: 24, monoCapacityM: 500, maxGameLineKg: 24,
    description: '30-size two-speed overhead game reel with 16 kg maximum drag and capacity for approximately 500 m of 24 kg mono.',
    marketLabel: 'Australian-market game reel',
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/game/a071000000e4muhaaq.html',
  },
  {
    id: 'shimano_tiagra_50wlrs_a', name: 'Shimano Tiagra 50WLRSA',
    brand: 'Shimano', model: 'Tiagra 50WLRSA', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', size: 50,
    maxDragKg: 18, price: 15000, levelReq: 22, shop: true,
    weightG: 2445, twoSpeed: true, monoCapacityKg: 37, monoCapacityM: 480, maxGameLineKg: 37,
    description: '50-size wide two-speed overhead game reel with 18 kg maximum drag and capacity for approximately 480 m of 37 kg mono.',
    marketLabel: 'Australian-market game reel',
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/game/a071000000e4muhaaq.html',
  },
  {
    id: 'shimano_tiagra_80wa', name: 'Shimano Tiagra 80WA',
    brand: 'Shimano', model: 'Tiagra 80WA', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', size: 80,
    maxDragKg: 18, price: 18000, levelReq: 24, shop: true,
    weightG: 3265, twoSpeed: true, monoCapacityKg: 37, monoCapacityM: 820, maxGameLineKg: 37,
    description: '80-size wide two-speed overhead game reel with 18 kg maximum drag and capacity for approximately 820 m of 37 kg mono.',
    marketLabel: 'Australian-market game reel',
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/game/a071000000e4muhaaq.html',
  },
  {
    id: 'shimano_tiagra_130a', name: 'Shimano Tiagra 130A',
    brand: 'Shimano', model: 'Tiagra 130A', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', size: 130,
    maxDragKg: 40, price: 26000, levelReq: 28, shop: true,
    weightG: 4935, twoSpeed: true, monoCapacityKg: 60, monoCapacityM: 900, maxGameLineKg: 60,
    description: '130-size two-speed heavy game reel with 40 kg maximum drag and capacity for approximately 900 m of 60 kg mono.',
    marketLabel: 'Australian-market specialist game reel',
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/game/a071000000e4muhaaq.html',
  },
  {
    id: 'shimano_talica_2speed_40', name: 'Shimano Talica 2 Speed 40',
    brand: 'Shimano', model: 'Talica 2 Speed 40', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', size: 40,
    maxDragKg: 30, price: 11500, levelReq: 22, shop: true,
    weightG: 1550, twoSpeed: true, monoLineDiameterMm: 0.70, monoCapacityM: 420, maxGameLineKg: 37,
    description: '40-size compact two-speed lever-drag overhead reel with 30 kg maximum drag and published capacity around 420 m of 0.70 mm mono for heavy jigging and live-bait work.',
    marketLabel: 'Australian-market game reel',
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/game/a075f00003iit9tqae.html',
  },
  {
    id: 'shimano_talica_2speed_50', name: 'Shimano Talica 2 Speed 50',
    brand: 'Shimano', model: 'Talica 2 Speed 50', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', size: 50,
    maxDragKg: 30, price: 13500, levelReq: 24, shop: true,
    weightG: 1580, twoSpeed: true, monoLineDiameterMm: 0.81, monoCapacityM: 400, maxGameLineKg: 50,
    description: '50-size wide two-speed lever-drag overhead reel with 30 kg maximum drag and published capacity around 400 m of 0.81 mm mono for powerful offshore pelagics.',
    marketLabel: 'Australian-market game reel',
    specsSource: 'https://fish.shimano.com/en-AU/product/reels/game/a075f00003iit9tqae.html',
  },
);


// Custom deepwater lever-drag reels are fictional progression items. They let
// the game model extreme squid targets without misrepresenting real reels.
module.exports.push(
  {
    id: 'deepwater_research_100kg_reel', name: 'Deepwater Research 100 kg Lever Drag',
    brand: 'Custom Deepwater Tackle', model: '100 kg Deepwater Lever Drag', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', levelReq: 48, size: 200, maxDragKg: 100,
    maxGameLineKg: 100, monoCapacityKg: 100, monoCapacityM: 1000,
    price: 12000, shop: true, weightG: 3200,
    description: 'Custom in-game 100 kg lever-drag reel with capacity for 1,000 m of matching game monofilament.',
    marketLabel: 'In-game specialist tackle · fictional balance item',
  },
  {
    id: 'deepwater_research_200kg_reel', name: 'Deepwater Research 200 kg Lever Drag',
    brand: 'Custom Deepwater Tackle', model: '200 kg Deepwater Lever Drag', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', levelReq: 56, size: 300, maxDragKg: 200,
    maxGameLineKg: 200, monoCapacityKg: 200, monoCapacityM: 1000,
    price: 19000, shop: true, weightG: 4800,
    description: 'Custom in-game 200 kg lever-drag reel with capacity for 1,000 m of matching game monofilament.',
    marketLabel: 'In-game specialist tackle · fictional balance item',
  },
  {
    id: 'deepwater_research_300kg_reel', name: 'Deepwater Research 300 kg Lever Drag',
    brand: 'Custom Deepwater Tackle', model: '300 kg Deepwater Lever Drag', category: 'reel',
    system: 'overhead', reelType: 'lever_drag_game', levelReq: 60, size: 400, maxDragKg: 300,
    maxGameLineKg: 300, monoCapacityKg: 300, monoCapacityM: 1200,
    price: 22000, shop: true, weightG: 6200,
    description: 'Custom in-game 300 kg lever-drag reel with capacity for 1,200 m of matching game monofilament.',
    marketLabel: 'In-game specialist tackle · fictional balance item',
  },
);

// Source-checked physical tackle masses. Unknown products intentionally stay
// unset so the shop's weight sort never pretends an estimate is a product spec.
const rodWeights = {
  yamaga_ballistick_90ml_m: {
    weightG: 132,
    weightSource: 'Yamaga Blanks 2025 English catalogue',
    weightSourceUrl: 'https://yamaga-blanks.com/wp/wp-content/uploads/2025/01/YB2025-EN-3_compressed.pdf',
  },
  yamaga_ballistick_95mh: {
    weightG: 147,
    weightSource: 'Yamaga Blanks 2025 English catalogue',
    weightSourceUrl: 'https://yamaga-blanks.com/wp/wp-content/uploads/2025/01/YB2025-EN-3_compressed.pdf',
  },
  yamaga_ballistick_1010mh: {
    weightG: 218,
    weightSource: 'Yamaga Blanks 2025 English catalogue',
    weightSourceUrl: 'https://yamaga-blanks.com/wp/wp-content/uploads/2025/01/YB2025-EN-3_compressed.pdf',
  },
  tenryu_swat_sw842s_lml: {
    weightG: 130,
    weightSource: 'Tenryu SWAT manufacturer specification',
    weightSourceUrl: 'https://fishing.tenryu-magna.com/shore/swat.html?Lang=En',
  },
  tenryu_swat_sw922s_m: {
    weightG: 170,
    weightSource: 'Tenryu SWAT manufacturer specification',
    weightSourceUrl: 'https://fishing.tenryu-magna.com/shore/swat.html?Lang=En',
  },
  tenryu_swat_sw972s_ml: {
    weightG: 171,
    weightSource: 'Tenryu SWAT manufacturer specification',
    weightSourceUrl: 'https://fishing.tenryu-magna.com/shore/swat.html?Lang=En',
  },
  tenryu_swat_sw1072s_ml: {
    weightG: 175,
    weightSource: 'Tenryu SWAT manufacturer specification',
    weightSourceUrl: 'https://fishing.tenryu-magna.com/shore/swat.html?Lang=En',
  },
  daiwa_overthere_99ml_m_k: {
    weightG: 162,
    weightSource: 'Daiwa Over There model specification',
    weightSourceUrl: 'https://www.yokitackle.com/collections/daiwa-overthere',
  },
  daiwa_overthere_911m_mh_k: {
    weightG: 171,
    weightSource: 'Daiwa Over There model specification',
    weightSourceUrl: 'https://www.yokitackle.com/collections/daiwa-overthere',
  },
  daiwa_overthere_1010m_mh_k: {
    weightG: 185,
    weightSource: 'Daiwa Over There model specification',
    weightSourceUrl: 'https://www.yokitackle.com/collections/daiwa-overthere',
  },
  majorcraft_crosride_1g_942ml_lsj: {
    weightG: 163,
    weightSource: 'Major Craft Japan product specification',
    weightSourceUrl: 'https://www.majorcraft.co.jp/rod/xr1/lsj/',
  },
  majorcraft_crosride_1g_962m_lsj: {
    weightG: 185,
    weightSource: 'Major Craft Japan product specification',
    weightSourceUrl: 'https://www.majorcraft.co.jp/rod/xr1/lsj/',
  },
};

const reelWeights = {
  shimano_sienna_2500: {
    weightG: 250,
    weightSource: 'Shimano Australia Sienna FG specification',
    weightSourceUrl: 'https://fish.shimano.com/en-AU/product/reels/spinning/a0710000020emhkaaw.html',
  },
  shimano_sienna_4000: {
    weightG: 320,
    weightSource: 'Shimano Australia Sienna FG specification',
    weightSourceUrl: 'https://fish.shimano.com/en-AU/product/reels/spinning/a0710000020emhkaaw.html',
  },
  shimano_stradic_fm_2500hg: {
    weightG: 220,
    weightSource: 'Shimano Australia Stradic FM specification',
    weightSourceUrl: 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slvodqas.html',
  },
  shimano_stradic_fm_4000xg: {
    weightG: 275,
    weightSource: 'Shimano Australia Stradic FM specification',
    weightSourceUrl: 'https://fish.shimano.com/en-AU/product/reels/spinning/a075f00003slvodqas.html',
  },
  daiwa_td_sol_mq_3000d: {
    weightG: 205,
    weightSource: 'Australian retailer specification for Daiwa 25 TD Sol MQ',
    weightSourceUrl: 'https://www.daiwafishing.com.au/products/25-td-sol-mq',
  },
  daiwa_td_sol_mq_4000d_cxh: {
    weightG: 225,
    weightSource: 'Australian retailer specification for Daiwa 25 TD Sol MQ',
    weightSourceUrl: 'https://www.daiwafishing.com.au/products/25-td-sol-mq',
  },
  daiwa_td_sol_mq_5000d_cxh: {
    weightG: 230,
    weightSource: 'Australian retailer specification for Daiwa 25 TD Sol MQ',
    weightSourceUrl: 'https://www.daiwafishing.com.au/products/25-td-sol-mq',
  },
  daiwa_td_black_mq_2500d: {
    weightG: 190,
    weightSource: 'Australian retailer specification for Daiwa 24 TD Black MQ',
    weightSourceUrl: 'https://globaltackle.com.au/products/daiwa-24-td-black-mq',
  },
  daiwa_td_black_mq_3000d: {
    weightG: 220,
    weightSource: 'Australian retailer specification for Daiwa 24 TD Black MQ',
    weightSourceUrl: 'https://globaltackle.com.au/products/daiwa-24-td-black-mq',
  },
  daiwa_td_black_mq_4000dc: {
    weightG: 230,
    weightSource: 'Australian retailer specification for Daiwa 24 TD Black MQ',
    weightSourceUrl: 'https://globaltackle.com.au/products/daiwa-24-td-black-mq',
  },
  daiwa_td_black_mq_5000dc: {
    weightG: 235,
    weightSource: 'Australian retailer specification for Daiwa 24 TD Black MQ',
    weightSourceUrl: 'https://globaltackle.com.au/products/daiwa-24-td-black-mq',
  },
  daiwa_25_saltiga_10000h: {
    weightG: 685,
    weightSource: 'Daiwa 25 Saltiga manufacturer specification',
    weightSourceUrl: 'https://www.daiwa.com/scandinavia/product/dg9212o',
  },
  daiwa_25_saltiga_14000xh: {
    weightG: 690,
    weightSource: 'Daiwa 25 Saltiga manufacturer specification',
    weightSourceUrl: 'https://www.daiwa.com/scandinavia/product/dg9212o',
  },
  daiwa_25_saltiga_18000h: {
    weightG: 920,
    weightSource: 'Daiwa 25 Saltiga manufacturer specification',
    weightSourceUrl: 'https://www.daiwa.com/scandinavia/product/dg9212o',
  },
};

function applyPhysicalWeights(groups) {
  for (const [id, details] of Object.entries(rodWeights)) {
    const item = groups.rod.find((entry) => entry.id === id);
    if (item) Object.assign(item, details, { weightVerified: true });
  }
  for (const [id, details] of Object.entries(reelWeights)) {
    const item = groups.reel.find((entry) => entry.id === id);
    if (item) Object.assign(item, details, { weightVerified: true });
  }
}

module.exports = { applyPhysicalWeights, rodWeights, reelWeights };

'use strict';

// Progression pricing applies to separately purchased rods and reels.
// The Jarvis Walker kids combo and starter tackle remain affordable.
const PRICE_TIERS = [
  { minLevel: 55, multiplier: 8, minimumPrice: 150000 },
  { minLevel: 50, multiplier: 6.5, minimumPrice: 90000 },
  { minLevel: 45, multiplier: 5, minimumPrice: 45000 },
  { minLevel: 40, multiplier: 4, minimumPrice: 30000 },
  { minLevel: 30, multiplier: 3.5, minimumPrice: 20000 },
  { minLevel: 25, multiplier: 3, minimumPrice: 12000 },
  { minLevel: 20, multiplier: 2.5, minimumPrice: 8000 },
  { minLevel: 15, multiplier: 2, minimumPrice: 5000 },
  { minLevel: 10, multiplier: 1.5, minimumPrice: 2500 },
  { minLevel: 5, multiplier: 1.2, minimumPrice: 600 },
];

function getProgressionPrice(price, levelReq = 1) {
  const basePrice = Number(price);
  const level = Number(levelReq) || 1;

  if (!Number.isFinite(basePrice) || basePrice <= 0 || level <= 4) {
    return Number.isFinite(basePrice) ? basePrice : price;
  }

  const tier = PRICE_TIERS.find((entry) => level >= entry.minLevel);
  if (!tier) return basePrice;

  // Round upward to clean $50 increments after applying the level multiplier
  // and the minimum price for that progression band.
  const adjusted = Math.max(basePrice * tier.multiplier, tier.minimumPrice);
  return Math.ceil(adjusted / 50) * 50;
}

function applyProgressionPricing(groups) {
  for (const category of ['rod', 'reel']) {
    const items = Array.isArray(groups?.[category]) ? groups[category] : [];

    for (const item of items) {
      if (!item || item.shop === false) continue;
      item.price = getProgressionPrice(item.price, item.levelReq);
    }
  }

  return groups;
}

module.exports = {
  PRICE_TIERS,
  getProgressionPrice,
  applyProgressionPricing,
};

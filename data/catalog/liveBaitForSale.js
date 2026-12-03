'use strict';

const { byId: fishById } = require('../fish');
const { liveBaitStorageUnits } = require('../../src/utils/liveBait');

// The shop sells individual, pre-sized live specimens. Each size is inside
// that species' configured length band and the largest tank's 120 cm limit.
// Price anchors: 20 cm = $200, 40 cm = $800, 60 cm = $1,500. Specimens over
// 60 cm carry a steep premium so genuinely large live baits remain a major buy.
const OFFER_DEFINITIONS = [
  ['australian_sardine', 15],
  ['australian_sardine', 22],
  ['australian_sardine', 27],
  ['southern_garfish', 20],
  ['southern_garfish', 30],
  ['southern_garfish', 40],
  ['yellowtail_scad', 20],
  ['yellowtail_scad', 30],
  ['yellowtail_scad', 42],
  ['blue_mackerel', 25],
  ['blue_mackerel', 40],
  ['blue_mackerel', 52],
  ['sea_mullet', 30],
  ['sea_mullet', 50],
  ['sea_mullet', 60],
  ['sea_mullet', 70],
  ['eastern_australian_salmon', 40],
  ['eastern_australian_salmon', 60],
  ['eastern_australian_salmon', 65],
  ['eastern_australian_salmon', 85],
  ['school_mackerel', 40],
  ['school_mackerel', 60],
  ['school_mackerel', 70],
  ['school_mackerel', 95],
];

function priceForLiveBaitSize(lengthCm) {
  const length = Number(lengthCm);
  if (!Number.isFinite(length) || length <= 0) {
    throw new TypeError('Live-bait length must be a positive number of centimetres.');
  }

  let price;
  if (length <= 20) {
    // Scales smaller specimens proportionately to the 20 cm anchor.
    price = length * 10;
  } else if (length <= 40) {
    // $200 at 20 cm, rising to $800 at 40 cm.
    price = 200 + ((length - 20) * 30);
  } else if (length <= 60) {
    // $800 at 40 cm, rising to $1,500 at 60 cm.
    price = 800 + ((length - 40) * 35);
  } else {
    // Large live baits become substantially more expensive above 60 cm.
    // For example: 70 cm = $2,500; 85 cm = $4,000; 95 cm = $5,000.
    price = 1500 + ((length - 60) * 100);
  }

  return Math.round(price / 10) * 10;
}

function estimatedWeightKg(species, lengthCm) {
  const coefficient = Number(species.weightCoefficient ?? 0.00001);
  const exponent = Number(species.weightExponent ?? 3);
  const weight = coefficient * Math.pow(lengthCm, exponent);
  return Math.max(0.03, Math.round(weight * 100) / 100);
}

function levelForLiveBaitSize(lengthCm) {
  if (lengthCm <= 20) return 1;
  if (lengthCm <= 25) return 3;
  if (lengthCm <= 35) return 6;
  if (lengthCm <= 45) return 9;
  if (lengthCm <= 55) return 12;
  if (lengthCm <= 65) return 15;
  if (lengthCm <= 75) return 18;
  if (lengthCm <= 90) return 22;
  if (lengthCm <= 100) return 26;
  return 29;
}

const items = OFFER_DEFINITIONS.map(([fishId, lengthCm]) => {
  const species = fishById.get(fishId);
  if (!species) throw new Error(`Live-bait shop offer references unknown fish: ${fishId}`);
  if (lengthCm < species.lengthCm.min || lengthCm > species.lengthCm.max || lengthCm > 120) {
    throw new Error(`Live-bait shop size ${lengthCm} cm is outside ${species.name}'s permitted catalogue range.`);
  }
  const weightKg = estimatedWeightKg(species, lengthCm);
  const sizeLabel = lengthCm <= 25 ? 'Small' : lengthCm <= 45 ? 'Medium' : lengthCm <= 65 ? 'Large' : 'Extra-large';
  return Object.freeze({
    id: `livebait_purchase_${fishId}_${lengthCm}`,
    name: `${species.name} · ${lengthCm} cm live bait`,
    description: `${sizeLabel} premium live specimen. Added directly to your equipped live-bait bucket; occupies ${liveBaitStorageUnits(lengthCm)} storage units.`,
    category: 'livebait',
    fishId,
    fishName: species.name,
    fishEmoji: species.emoji || '🐟',
    lengthCm,
    weightKg,
    weightVerified: false,
    storageUnits: liveBaitStorageUnits(lengthCm),
    price: priceForLiveBaitSize(lengthCm),
    levelReq: levelForLiveBaitSize(lengthCm),
    packSize: 1,
    unitName: 'specimen',
  });
});

const byId = new Map(items.map((item) => [item.id, item]));
module.exports = { items, byId, levelForLiveBaitSize, estimatedWeightKg, priceForLiveBaitSize };

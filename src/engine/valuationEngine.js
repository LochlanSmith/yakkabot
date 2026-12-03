function calculateFishValue(species, weightKg, isTrophy, isUnique = false) {
  // A small across-the-board market adjustment, with strong specimen premiums.
  // Unique replaces (rather than stacks with) the trophy multiplier.
  const base = weightKg * species.pricePerKg * 1.10;
  const qualityMultiplier = isUnique ? 4.0 : isTrophy ? 2.25 : 1;
  return Math.max(1, Math.round(base * qualityMultiplier));
}

function calculateFishingXp(species, lengthCm, isTrophy, isUnique = false) {
  const rarityBonus = ({ common: 0, uncommon: 8, rare: 18, legendary: 30 }[species.rarity] || 0);
  const baseXp = Math.round(6 + lengthCm * 0.72 + rarityBonus + (isTrophy ? 25 : 0));
  return isUnique ? Math.round(baseXp * 1.75) : baseXp;
}

function getCatchQuality({ isUnique = false, isTrophy = false, isOversized = false } = {}) {
  if (isUnique) return 'unique';
  if (isOversized) return 'oversized';
  if (isTrophy) return 'trophy';
  return 'standard';
}

module.exports = { calculateFishValue, calculateFishingXp, getCatchQuality };

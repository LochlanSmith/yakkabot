const { weightedChoice, clamp } = require('./random');
const { scoreLurePreference } = require('./lurePreferenceEngine');
const { canSpeciesTakePresentation } = require('./presentationSize');

const MIN_BAIT_PREFERENCE = 0.6;
const RARITY_BITE_FACTOR = Object.freeze({ common: 1, uncommon: 0.92, rare: 0.76, legendary: 0.58 });

function liveBaitSizeMultiplier(species, presentation) {
  const specimen = presentation.item.liveBaitSpecimen;
  // FishingEngine normalises stored rows to camelCase. Accept snake_case too
  // so callers using a raw database specimen get the same selectivity rules.
  const length = Number(specimen?.lengthCm ?? specimen?.length_cm);
  const preferred = species.liveBaitSizePreferenceCm;
  if (!Number.isFinite(length) || length <= 0 || !Array.isArray(preferred) || preferred.length !== 2) return 1;
  const [min, max] = preferred.map(Number);
  if (!(min > 0 && max >= min)) return 1;

  // Predators increasingly favour larger prey throughout their preferred
  // range. The old midpoint curve penalised the very largest baits, which is
  // the opposite of the intended tuna/marlin live-bait behaviour.
  if (length < min) return Math.max(0.25, 0.35 + 0.50 * (length / min));
  if (length <= max) {
    const progress = max === min ? 1 : (length - min) / (max - min);
    return 0.85 + (0.75 * clamp(progress, 0, 1));
  }
  return Math.max(0.25, Math.min(0.85, 0.85 * Math.pow(max / length, 2.2)));
}

function profileMatches(species, targetProfiles) {
  if (!Array.isArray(targetProfiles) || !targetProfiles.length) return false;
  const tags = species.tags || [];
  return targetProfiles.some((profile) => tags.includes(profile));
}

function scoreSpecies(species, presentation, rig = null) {
  if (!species || !presentation?.item) return 0;
  if (!canSpeciesTakePresentation(species, presentation)) return 0;

  let multiplier = 0;
  if (presentation.mode === 'bait') {
    const baitType = presentation.item.baitType;
    const targetProfiles = presentation.item.targetProfiles;
    if (Array.isArray(presentation.item.targetSpeciesIds)
      && !presentation.item.targetSpeciesIds.includes(species.id)) return 0;
    if (!profileMatches(species, targetProfiles)) return 0;
    const preference = Number(species.baitPreferences?.[baitType] || 0);
    // Tiny generic fallback weights were responsible for unrelated species
    // entering almost every bait pool. A real profile match is required now.
    multiplier = preference >= MIN_BAIT_PREFERENCE ? preference : 0;
  } else if (presentation.mode === 'livebait') {
    const baitFishId = presentation.item.liveBaitFish?.id;
    multiplier = baitFishId
      ? (species.liveBaitPreferences?.[baitFishId] ?? 0) * liveBaitSizeMultiplier(species, presentation)
      : 0;
  } else if (presentation.mode === 'lure') {
    multiplier = scoreLurePreference(species, presentation.item);
  } else if (presentation.mode === 'sabiki') {
    multiplier = species.sabikiEligible && species.sabikiSizeCm ? 1.0 : 0;
  }

  if (rig && ['bait', 'livebait'].includes(presentation.mode)) {
    const rigType = rig.rigType || 'running_sinker';
    multiplier *= species.rigPreferences?.[rigType] ?? 0.55;
  }
  return species.encounterWeight * multiplier;
}

function calculateBiteChance({ presentation, rig, line, leader }) {
  const base = presentation.mode === 'bait' ? 0.48 : presentation.mode === 'livebait' ? 0.51 : presentation.mode === 'sabiki' ? 0.62 : 0.39;
  const rigBonus = ['bait', 'livebait', 'sabiki'].includes(presentation.mode) ? (rig?.biteBonus || 0) : 0;
  const lineType = line?.lineType;
  const lineModifier = lineType === 'braid'
    ? (presentation.mode === 'lure' ? 0.035 : -0.012)
    : lineType === 'mono'
      ? (presentation.mode === 'lure' ? -0.012 : 0.018)
      : 0;
  const leaderPenalty = Number(leader?.bitePenalty || 0);
  return clamp(base + rigBonus + lineModifier - leaderPenalty, 0.04, 0.82);
}

function getTargetRarityMultiplier(fish, presentation, rig = null) {
  let weightedRarity = 0;
  let totalWeight = 0;
  for (const species of fish) {
    const weight = scoreSpecies(species, presentation, rig);
    if (weight <= 0) continue;
    weightedRarity += weight * (RARITY_BITE_FACTOR[species.rarity] || 0.76);
    totalWeight += weight;
  }
  return totalWeight > 0 ? weightedRarity / totalWeight : 0;
}

function rollBite({ fish, presentation, rig, line, leader, random = Math.random, biteChanceMultiplier = 1, hookChanceMultiplier = 1 }) {
  const targetFish = fish.filter((species) => scoreSpecies(species, presentation, rig) > 0);
  if (!targetFish.length) return { type: 'no_bite', biteChance: 0, targetCount: 0 };

  const rarityMultiplier = presentation.mode === 'sabiki' ? 1 : getTargetRarityMultiplier(targetFish, presentation, rig);
  const biteChance = clamp(
    calculateBiteChance({ presentation, rig, line, leader }) * biteChanceMultiplier * rarityMultiplier,
    0.02,
    0.9,
  );
  // A specialist presentation can quite reasonably receive no interest for a
  // long stretch. Rare/legendary target pools have lower bite frequency rather
  // than being diluted with small, unrelated fish.
  if (random() > biteChance) return { type: 'no_bite', biteChance, rarityMultiplier, targetCount: targetFish.length };

  const species = weightedChoice(targetFish, (entry) => scoreSpecies(entry, presentation, rig), random);
  if (!species) return { type: 'no_bite', biteChance: 0, targetCount: 0 };

  const hookBonus = ['bait', 'livebait', 'sabiki'].includes(presentation.mode) ? (rig?.hookBonus || 0) : 0.02;
  const hookChance = clamp((0.76 + hookBonus) * hookChanceMultiplier, 0.5, 0.99);
  if (random() > hookChance) return { type: 'missed_hook', biteChance, hookChance, rarityMultiplier, species };
  return { type: 'hooked', biteChance, hookChance, rarityMultiplier, targetCount: targetFish.length, species };
}

module.exports = {
  MIN_BAIT_PREFERENCE,
  RARITY_BITE_FACTOR,
  scoreSpecies,
  calculateBiteChance,
  getTargetRarityMultiplier,
  rollBite,
  liveBaitSizeMultiplier,
};

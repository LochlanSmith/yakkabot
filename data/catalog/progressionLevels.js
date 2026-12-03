'use strict';

// Approximate unlock curve based on real tackle capability rather than brand
// prestige or inconsistent hand-assigned levels. These are game-balance tiers,
// not manufacturer ratings or real-world licences.
const LINE_CLASS_LEVELS = [
  [2.8, 1], [4, 2], [6, 5], [7.3, 8], [10, 11], [13.7, 15],
  [20, 20], [27.3, 25], [36.4, 30], [40.9, 33], [49.9, 36],
  [59.9, 40], [63.5, 42], [100, 48], [150, 52], [200, 56], [300, 60], [Infinity, 60],
];

const ROD_LURE_LEVELS = [
  [15, 1], [30, 3], [45, 6], [80, 10], [120, 14], [160, 18],
  [225, 22], [300, 27], [400, 32], [500, 36], [700, 41],
  [900, 45], [1200, 50], [1600, 55], [Infinity, 60],
];

const REEL_DRAG_LEVELS = [
  [3, 1], [4, 2], [6, 5], [9, 9], [12, 13], [16, 18],
  [20, 22], [25, 27], [30, 32], [40, 38], [60, 43],
  [100, 48], [150, 52], [200, 56], [300, 60], [Infinity, 60],
];

const BUCKET_LENGTH_LEVELS = [[25, 1], [40, 10], [65, 20], [90, 30], [120, 40], [Infinity, 50]];
const BUCKET_CAPACITY_LEVELS = [[6, 1], [16, 10], [36, 20], [72, 30], [180, 40], [300, 50], [Infinity, 50]];

function thresholdLevel(value, thresholds, fallback = null) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return fallback;
  return thresholds.find(([max]) => number <= max)?.[1] ?? fallback;
}

function estimateLureWeightG(lure) {
  const published = Number(lure?.weightG);
  if (Number.isFinite(published) && published > 0) return published;
  const sizeMm = Number(lure?.sizeMm);
  if (!Number.isFinite(sizeMm) || sizeMm <= 0) return null;

  // Rough category estimates only when a catalogue weight is unavailable.
  const style = String(lure.lureStyle || '').toLowerCase();
  const factor = ['soft_plastic', 'paddle_tail', 'grub', 'jerk_shad', 'creature_bait'].includes(style)
    ? 0.10
    : ['trolling_skirt', 'trolling_swimbait'].includes(style)
      ? 0.50
      : 0.28;
  return sizeMm * factor;
}

function getDerivedLevel(item) {
  if (!item || typeof item !== 'object') return null;

  switch (item.category) {
    case 'rod': {
      const lineLevel = thresholdLevel(item.maxLineKg, LINE_CLASS_LEVELS);
      const lureRatingG = Math.max(
        Number(item.maxLureWeightG) || 0,
        Number(item.maxJigWeightG) || 0,
        Number(item.maxTrollWeightG) || 0,
      );
      const lureLevel = lureRatingG > 0 ? thresholdLevel(lureRatingG, ROD_LURE_LEVELS) : 1;
      if (lineLevel === null) return null;
      return Math.max(lineLevel, lureLevel || 1);
    }
    case 'reel': {
      const dragLevel = thresholdLevel(item.maxDragKg, REEL_DRAG_LEVELS);
      const gameLineLevel = thresholdLevel(item.maxGameLineKg, LINE_CLASS_LEVELS, 1);
      return dragLevel === null ? null : Math.max(dragLevel, gameLineLevel || 1);
    }
    case 'line':
    case 'leader':
      return thresholdLevel(item.breakingStrainKg, LINE_CLASS_LEVELS);
    case 'lure': {
      const weightG = estimateLureWeightG(item);
      if (weightG === null) return null;
      const weightLevel = thresholdLevel(weightG, [
        [5, 1], [10, 2], [15, 3], [20, 4], [30, 6], [45, 8],
        [60, 10], [80, 12], [100, 14], [150, 17], [200, 20],
        [300, 23], [400, 26], [500, 30], [700, 36], [900, 42],
        [1200, 48], [1600, 54], [Infinity, 60],
      ]);
      // A manually specified minimum unlock can place specialist tackle later
      // than its weight alone would imply. This is used for the endgame squid jigs.
      const minimumLevel = Number(item.minimumLevelReq) || 1;
      return weightLevel === null ? null : Math.max(weightLevel, minimumLevel);
    }
    case 'bucket': {
      const lengthLevel = thresholdLevel(item.maxBaitLengthCm, BUCKET_LENGTH_LEVELS);
      const capacityLevel = thresholdLevel(item.capacityUnits ?? item.capacity, BUCKET_CAPACITY_LEVELS);
      return lengthLevel === null || capacityLevel === null ? null : Math.max(lengthLevel, capacityLevel);
    }
    default:
      return null;
  }
}

function applyProgressionLevels(groups) {
  for (const items of Object.values(groups || {})) {
    if (!Array.isArray(items)) continue;
    for (const item of items) {
      const level = getDerivedLevel(item);
      if (level !== null) item.levelReq = level;
    }
  }
  return groups;
}

module.exports = {
  LINE_CLASS_LEVELS,
  ROD_LURE_LEVELS,
  REEL_DRAG_LEVELS,
  BUCKET_LENGTH_LEVELS,
  BUCKET_CAPACITY_LEVELS,
  estimateLureWeightG,
  getDerivedLevel,
  applyProgressionLevels,
};

const groups = {
  rod: require('./rods'),
  reel: require('./reels'),
  line: require('./lines'),
  rig: require('./rigs'),
  bait: require('./baits'),
  lure: require('./lures'),
  leader: require('./leaders'),
  bucket: require('./buckets'),
};

// Normalize unlocks from rod line/lure ratings, reel drag/game-line class,
// line and leader breaking strain, lure mass/estimated size, and bucket capacity.
require('./progressionLevels').applyProgressionLevels(groups);

// Keep the existing progression price curve, now based on normalized unlocks.
require('./progressionPricing').applyProgressionPricing(groups);
require('./physicalWeights').applyPhysicalWeights(groups);

const items = Object.values(groups).flat();
const byId = new Map(items.map((item) => [item.id, item]));

module.exports = { groups, items, byId };

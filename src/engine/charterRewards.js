'use strict';

function applyCharterRewards(result, charter) {
  if (!result || !['catch', 'released'].includes(result.type)) return result;
  const xpMultiplier = Number.isFinite(Number(charter?.xpMultiplier)) && Number(charter.xpMultiplier) > 0
    ? Number(charter.xpMultiplier)
    : 1;

  return {
    ...result,
    xp: Math.max(0, Math.round((Number(result.xp) || 0) * xpMultiplier)),
    // Charter fish are catch-and-release only: keep their PB/record metadata,
    // but never create sellable inventory or an economy payout.
    value: 0,
    charterRewardModifiers: { xpMultiplier },
  };
}

module.exports = { applyCharterRewards };

function getLevelFromXp(xp) {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1);
}

function xpForNextLevel(level) {
  return Math.pow(level, 2) * 100;
}

function progressToNextLevel(xp) {
  const level = getLevelFromXp(xp);
  const currentThreshold = Math.pow(level - 1, 2) * 100;
  const nextThreshold = xpForNextLevel(level);
  return {
    level,
    current: xp - currentThreshold,
    needed: nextThreshold - currentThreshold,
    remaining: Math.max(0, nextThreshold - xp),
    progress: Math.min(1, (xp - currentThreshold) / (nextThreshold - currentThreshold)),
  };
}

module.exports = { getLevelFromXp, xpForNextLevel, progressToNextLevel };

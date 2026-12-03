function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function weightedChoice(entries, weightOf, random = Math.random) {
  const weighted = entries
    .map((entry) => ({ entry, weight: Math.max(0, Number(weightOf(entry)) || 0) }))
    .filter((entry) => entry.weight > 0);
  const total = weighted.reduce((sum, entry) => sum + entry.weight, 0);
  if (!total) return null;
  let roll = random() * total;
  for (const candidate of weighted) {
    roll -= candidate.weight;
    if (roll <= 0) return candidate.entry;
  }
  return weighted[weighted.length - 1].entry;
}

module.exports = { clamp, weightedChoice };

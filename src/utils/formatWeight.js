function formatWeight(weightKg) {
  const value = Number(weightKg);
  if (!Number.isFinite(value) || value < 0) return 'Unknown';
  if (value < 1) return `${Math.round(value * 1000).toLocaleString('en-AU')} g`;
  return `${value.toFixed(1)} kg`;
}

module.exports = { formatWeight };

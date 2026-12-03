const { LIVE_BAIT_AUTO_ID } = require('./liveBait');

/**
 * Build Discord autocomplete choices for /equip slot:livebait.
 * The automatic choice deliberately appears first and always means FIFO:
 * lowest stored database ID (oldest fish) is consumed on the next cast.
 */
function buildLiveBaitEquipChoices(specimens = [], fishById, focused = '') {
  const query = String(focused || '').trim().toLocaleLowerCase();
  const choices = [{
    name: 'Automatic · oldest stored fish first',
    value: LIVE_BAIT_AUTO_ID,
  }];

  const rows = Array.isArray(specimens) ? specimens.slice() : [];
  rows.sort((a, b) => Number(a?.id || 0) - Number(b?.id || 0));

  for (const specimen of rows) {
    const specimenId = Number(specimen?.id);
    const fishId = String(specimen?.fish_id || '').toLowerCase();
    const fish = fishById?.get(fishId);
    if (!fish || !Number.isSafeInteger(specimenId) || specimenId <= 0) continue;

    const lengthCm = Number(specimen.length_cm);
    const weightKg = Number(specimen.weight_kg);
    const sizeText = Number.isFinite(lengthCm) && lengthCm > 0
      ? `${lengthCm.toFixed(0)} cm`
      : 'size unknown';
    const weightText = Number.isFinite(weightKg) && weightKg > 0
      ? `${weightKg.toFixed(2)} kg`
      : 'weight unknown';
    const label = `Live ${fish.name} · ${sizeText} · ${weightText}`.slice(0, 100);

    if (query && !fish.name.toLocaleLowerCase().includes(query)
      && !fishId.includes(query)
      && !String(specimenId).includes(query)
      && !['auto', 'automatic', 'oldest', 'fifo', 'livebait'].some((term) => term.includes(query))) {
      continue;
    }

    choices.push({
      name: label,
      value: `livebait:${fishId}:${specimenId}`,
    });
  }

  // Always retain the automatic option, and stay within Discord's 25-choice limit.
  return [choices[0], ...choices.slice(1).slice(0, 24)];
}

module.exports = { buildLiveBaitEquipChoices };

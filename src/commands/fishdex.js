const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { saltwaterFish, byId, groups: fishGroups } = require('../../data/fish');
const { groups: catalogueGroups } = require('../../data/catalog');
const { scoreLurePreference, ACCIDENTAL_LURE_SCORE } = require('../engine/lurePreferenceEngine');
const { scoreSpecies } = require('../engine/biteEngine');
const { getLiveBaitEligibleRangeCm, MAX_LIVE_BAIT_LENGTH_CM } = require('../utils/liveBait');

const groupChoices = [
  { name: 'All saltwater species', value: 'all' },
  { name: 'Estuary & inshore', value: 'estuary' },
  { name: 'Coastal', value: 'coastal' },
  { name: 'Reef & tropical', value: 'reef' },
  { name: 'Offshore & pelagic', value: 'offshore' },
  { name: 'Squid & cephalopods', value: 'cephalopods' },
];

function preferenceLabel(score) {
  const value = Number(score) || 0;
  if (value >= 1.7) return 'Excellent match';
  if (value >= 1.35) return 'Very strong';
  if (value >= 1.0) return 'Strong';
  if (value >= 0.7) return 'Good';
  if (value >= 0.4) return 'Worth trying';
  return 'Occasional';
}

function formatItemSize(item) {
  const details = [];
  if (Number(item.sizeMm) > 0) details.push(`${item.sizeMm} mm`);
  if (Number(item.weightG) > 0) details.push(`${item.weightG} g`);
  return details.length ? ` · ${details.join(' · ')}` : '';
}

function getRecommendedBaits(fish, limit = 5) {
  return Object.entries(fish.baitPreferences || {})
    .map(([baitType, score]) => {
      const bait = (catalogueGroups.bait || []).find((entry) => entry.baitType === baitType);
      return { baitType, score: Number(score) || 0, name: bait?.name || baitType.replace(/_/g, ' ') };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((entry) => `**${entry.name}** · ${preferenceLabel(entry.score)}`);
}

function getRecommendedLures(fish, limit = 6) {
  return (catalogueGroups.lure || [])
    .map((lure) => ({ lure, score: scoreLurePreference(fish, lure) }))
    .filter((entry) => entry.score > ACCIDENTAL_LURE_SCORE + 0.0001)
    .sort((a, b) => b.score - a.score
      || (a.lure.sizeMm || 0) - (b.lure.sizeMm || 0)
      || (a.lure.price || 0) - (b.lure.price || 0))
    .slice(0, limit)
    .map(({ lure, score }) => `**${lure.name}**${formatItemSize(lure)} · ${preferenceLabel(score)}`);
}


function getRecommendedLiveBaits(fish, limit = 6) {
  return Object.entries(fish.liveBaitPreferences || {})
    .map(([id, score]) => {
      const baitfish = byId.get(id);
      if (!baitfish || !(Number(score) > 0)) return null;
      const size = baitfish.liveBaitSizeCm
        ? ` · typical bait size ${baitfish.liveBaitSizeCm.min}–${baitfish.liveBaitSizeCm.max} cm`
        : '';
      return { baitfish, score: Number(score), size };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || a.baitfish.name.localeCompare(b.baitfish.name))
    .slice(0, limit)
    .map(({ baitfish, score, size }) => `**${baitfish.name}** · ${preferenceLabel(score)}${size}`);
}

function getLureStylePreferences(fish, limit = 5) {
  return (fish.lurePreferences || [])
    .map((entry) => ({ ...entry, attraction: Number(entry.attraction) || 0 }))
    .sort((a, b) => b.attraction - a.attraction)
    .slice(0, limit)
    .map((entry) => {
      const styles = (entry.styles || []).map((style) => style.replace(/_/g, ' ')).join(' / ');
      const size = Number.isFinite(Number(entry.minMm)) && Number.isFinite(Number(entry.maxMm))
        ? ` · ${entry.minMm}–${entry.maxMm} mm`
        : '';
      return `**${styles || 'Mixed lure styles'}**${size} · ${preferenceLabel(entry.attraction)}`;
    });
}

function findPresentationItem(value) {
  const match = /^(bait|lure):([a-z0-9_]+)$/.exec(String(value || ''));
  if (!match) return null;
  const [, kind, id] = match;
  const item = (catalogueGroups[kind] || []).find((entry) => entry.id === id);
  return item ? { kind, item } : null;
}

function getFishForPresentation(kind, item, limit = 12) {
  const mode = kind === 'bait' ? 'bait' : 'lure';
  const presentation = { mode, item };
  return saltwaterFish
    .map((fish) => ({
      fish,
      score: scoreSpecies(fish, presentation),
      preference: mode === 'bait'
        ? Number(fish.baitPreferences?.[item.baitType] ?? 0.42)
        : scoreLurePreference(fish, item),
    }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.fish.name.localeCompare(b.fish.name))
    .slice(0, limit);
}

function formatFishPresentationResults(kind, item, matches) {
  const label = kind === 'bait' ? 'bait' : 'lure';
  if (!matches.length) {
    return new EmbedBuilder()
      .setColor(0x2878a8)
      .setTitle(`${kind === 'bait' ? '🪱' : '🎣'} Fish likely to take ${label}: ${item.name}`)
      .setDescription('No species in the current catalogue are eligible for this presentation.')
      .setFooter({ text: 'Check bait/lure size compatibility and try another presentation.' });
  }

  const lines = matches.map(({ fish, preference }, index) => {
    const preferenceText = kind === 'lure' && preference <= ACCIDENTAL_LURE_SCORE + 0.0001
      ? 'Incidental possibility'
      : preferenceLabel(preference);
    return `**${index + 1}. ${fish.emoji || '🐟'} ${fish.name}** · ${preferenceText}\n_${fish.lengthCm.min}–${fish.lengthCm.max} cm ${fish.gameLengthBasis || 'TL'}_`;
  });

  return new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle(`${kind === 'bait' ? '🪱' : '🎣'} Fish likely to take ${label}: ${item.name}`)
    .setDescription(lines.join('\n\n'))
    .setFooter({ text: 'Ranked using the fishing engine’s relative bite weighting and size restrictions. These are not guaranteed catch odds.' });
}

function buildSpeciesEmbed(fish) {
  const baits = getRecommendedBaits(fish, 6);
  const lureStyles = getLureStylePreferences(fish, 5);
  const lureExamples = getRecommendedLures(fish, 6);
  const rigs = Object.entries(fish.rigPreferences || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([type]) => catalogueGroups.rig.find((rig) => rig.rigType === type)?.name || type.replace(/_/g, ' '));
  if (fish.sabikiEligible) rigs.unshift('Sabiki Baitcatcher Rig (collect small baitfish)');

  const liveBait = getRecommendedLiveBaits(fish, 6);
  const liveBaitSize = Array.isArray(fish.liveBaitSizePreferenceCm)
    ? `${fish.liveBaitSizePreferenceCm[0]}–${fish.liveBaitSizePreferenceCm[1]} cm preferred baitfish length`
    : 'No specific baitfish size recorded';
  const maximumPreyLength = Number(fish.liveBaitMaxPreyLengthCm);
  const liveBaitMaximum = Number.isFinite(maximumPreyLength) && maximumPreyLength > 0
    ? `Maximum live-bait length: ${maximumPreyLength} cm. Larger baitfish are not eligible for this predator.`
    : 'No maximum live-bait length configured.';
  const transferableRange = getLiveBaitEligibleRangeCm(fish);
  const liveBaitEligibility = transferableRange
    ? `Any caught specimen from ${transferableRange.min.toFixed(0)}–${transferableRange.max.toFixed(0)} cm can be transferred to live-bait storage. The largest tank accepts fish or squid up to ${MAX_LIVE_BAIT_LENGTH_CM} cm; smaller buckets have lower limits.`
    : `This species has no catch-size range that fits the largest live-bait tank limit of ${MAX_LIVE_BAIT_LENGTH_CM} cm.`;

  const toothy = (fish.tags || []).includes('toothy');
  const suggestedLeaders = toothy
    ? ['leader_wire_20lb', 'leader_wire_40lb', 'leader_titanium_50lb']
    : ['leader_fluoro_12lb', 'leader_fluoro_20lb', 'leader_fluoro_30lb'];
  const leaderOptions = suggestedLeaders
    .map((id) => catalogueGroups.leader.find((leader) => leader.id === id)?.name)
    .filter(Boolean);
  const leader = toothy
    ? `Toothy fish: use wire/titanium to reduce bite-offs. Suggested: ${leaderOptions.join(', ')}`
    : `Low-visibility fluorocarbon is a good starting point. Suggested: ${leaderOptions.join(', ')}`;
  const lineClass = `approximately ${Math.max(1, Math.round(fish.fightStrengthKgAtMax * 1.2 * 10) / 10)} kg+ mainline for the upper end of this species range`;
  const group = fish.tags.filter((tag) => ['estuary', 'coastal', 'reef', 'offshore', 'pelagic', 'bottom'].includes(tag)).slice(0, 2).join(', ') || 'Saltwater';

  const description = [
    `*${fish.scientificName}*`,
    '',
    `**Game size range:** ${fish.lengthCm.min}–${fish.lengthCm.max} cm ${fish.gameLengthBasis || 'TL'}`,
    `**Encounter rarity:** ${fish.rarity}`,
    '',
    '**Best natural baits**',
    baits.join('\n') || 'No recorded bait preference',
    '',
    '**Preferred lure styles and sizes**',
    lureStyles.join('\n') || 'No recorded lure preference',
    '',
    '**Recommended shop lures**',
    lureExamples.join('\n') || 'No specific shop lures match this species strongly',
    '',
    '**Preferred rigs**',
    rigs.join(', ') || 'No strong rig preference',
    '',
    '**Live-bait preferences (predator)**',
    liveBait.join('\n') || 'No strong live-bait preference recorded',
    `**Preferred live-bait size:** ${liveBaitSize}`,
    `**Live-bait size limit:** ${liveBaitMaximum}`,
    `**Live-bait storage eligibility:** ${liveBaitEligibility}`,
    '',
    '**Line / tackle**',
    `${lineClass}\n${leader}`,
    '',
    `**Fish group:** ${group}`,
  ].join('\n');

  return new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle(`${fish.emoji || '🐟'} ${fish.name}`)
    .setDescription(description.slice(0, 4000))
    .setFooter({ text: 'Use /tackledex to browse baits, lures and live-bait prey to find likely targets. Ratings are relative game preferences, not guaranteed catches.' });
}

module.exports = {
  groupChoices,
  preferenceLabel,
  getRecommendedBaits,
  getRecommendedLures,
  getLureStylePreferences,
  getRecommendedLiveBaits,
  getFishForPresentation,
  findPresentationItem,
  formatFishPresentationResults,
  buildSpeciesEmbed,

  data: new SlashCommandBuilder()
    .setName('fishdex')
    .setDescription('Browse Australian saltwater species and their preferred baits, lures and tackle.')
    .addStringOption((o) => o.setName('species').setDescription('Look up a specific species').setAutocomplete(true).setRequired(false))
    .addStringOption((o) => o.setName('presentation').setDescription('Find fish attracted to a specific bait or lure').setAutocomplete(true).setRequired(false))
    .addStringOption((o) => o.setName('group').setDescription('Filter species group').addChoices(...groupChoices).setRequired(false))
    .addIntegerOption((o) => o.setName('page').setDescription('Page number').setMinValue(1).setMaxValue(25).setRequired(false)),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    const query = String(focused.value || '').toLowerCase();

    if (focused.name === 'presentation') {
      const options = [
        ...(catalogueGroups.bait || []).map((item) => ({ kind: 'bait', item })),
        ...(catalogueGroups.lure || []).map((item) => ({ kind: 'lure', item })),
      ];
      return interaction.respond(options
        .filter(({ item }) => !query || item.name.toLowerCase().includes(query) || item.id.includes(query))
        .slice(0, 25)
        .map(({ kind, item }) => ({
          name: `${kind === 'bait' ? 'Bait' : 'Lure'} · ${item.name}`.slice(0, 100),
          value: `${kind}:${item.id}`,
        })));
    }

    return interaction.respond(saltwaterFish
      .filter((fish) => fish.name.toLowerCase().includes(query) || fish.id.includes(query))
      .slice(0, 25)
      .map((fish) => ({ name: `${fish.name} · ${fish.rarity}`.slice(0, 100), value: fish.id })));
  },

  async execute(interaction) {
    const speciesId = interaction.options.getString('species');
    const presentationValue = interaction.options.getString('presentation');

    if (speciesId && presentationValue) {
      return interaction.reply({ content: 'Choose either a species lookup or a bait/lure lookup, not both at once.', ephemeral: true });
    }

    if (presentationValue) {
      const selected = findPresentationItem(presentationValue);
      if (!selected) return interaction.reply({ content: 'That bait or lure could not be found in the catalogue.', ephemeral: true });
      const matches = getFishForPresentation(selected.kind, selected.item, 12);
      const embed = formatFishPresentationResults(selected.kind, selected.item, matches);
      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (speciesId) {
      const fish = byId.get(speciesId);
      if (!fish) return interaction.reply({ content: 'Species not found in the catalogue.', ephemeral: true });
      return interaction.reply({ embeds: [buildSpeciesEmbed(fish)], ephemeral: true });
    }

    const group = interaction.options.getString('group') || 'all';
    const entries = group === 'all' ? saltwaterFish : (fishGroups[group] || []);
    const pageSize = 12;
    const pageCount = Math.max(1, Math.ceil(entries.length / pageSize));
    const page = Math.min(interaction.options.getInteger('page') || 1, pageCount);
    const list = entries.slice((page - 1) * pageSize, page * pageSize)
      .map((fish) => `${fish.emoji || '🐟'} **${fish.name}** · ${fish.lengthCm.min}–${fish.lengthCm.max} cm ${fish.gameLengthBasis || 'TL'} · ${fish.rarity}\n_${fish.scientificName}_`)
      .join('\n\n');
    const embed = new EmbedBuilder()
      .setColor(0x2878a8)
      .setTitle(`📚 Australian Saltwater Fishdex · ${groupChoices.find((item) => item.value === group)?.name || 'All'}`)
      .setDescription(list || 'No species found.')
      .setFooter({ text: `${entries.length} species · Page ${page}/${pageCount} · Use species for a fish profile or presentation for a bait/lure target list.` });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};

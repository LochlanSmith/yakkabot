const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { saltwaterFish } = require('../../data/fish');
const { groups: catalogueGroups } = require('../../data/catalog');
const { scoreSpecies } = require('../engine/biteEngine');
const { getLiveBaitEligibleRangeCm, MAX_LIVE_BAIT_LENGTH_CM } = require('../utils/liveBait');
const { scoreLurePreference, ACCIDENTAL_LURE_SCORE } = require('../engine/lurePreferenceEngine');

const PAGE_SIZE = 12;
const kindChoices = [
  { name: 'All presentations', value: 'all' },
  { name: 'Baits', value: 'bait' },
  { name: 'Lures', value: 'lure' },
  { name: 'Rigs', value: 'rig' },
  { name: 'Live baitfish and squid', value: 'livebait' },
];

function getItems(kind = 'all') {
  const baits = (catalogueGroups.bait || []).map((item) => ({ kind: 'bait', item }));
  const lures = (catalogueGroups.lure || []).map((item) => ({ kind: 'lure', item }));
  const rigs = (catalogueGroups.rig || []).map((item) => ({ kind: 'rig', item }));
  const livebaits = saltwaterFish
    .filter((fish) => getLiveBaitEligibleRangeCm(fish))
    .map((item) => ({ kind: 'livebait', item }));
  const items = kind === 'bait' ? baits
    : kind === 'lure' ? lures
      : kind === 'rig' ? rigs
        : kind === 'livebait' ? livebaits
          : [...baits, ...lures, ...rigs, ...livebaits];
  return items.sort((a, b) => a.item.name.localeCompare(b.item.name) || a.kind.localeCompare(b.kind));
}

function itemValue(entry) {
  return `${entry.kind}:${entry.item.id}`;
}

function findItem(value) {
  const match = /^(bait|lure|rig|livebait):([a-z0-9_]+)$/.exec(String(value || ''));
  if (!match) return null;
  const [, kind, id] = match;
  const item = kind === 'livebait'
    ? saltwaterFish.find((fish) => fish.id === id && getLiveBaitEligibleRangeCm(fish))
    : (catalogueGroups[kind] || []).find((entry) => entry.id === id);
  return item ? { kind, item } : null;
}

function attractionLabel(value) {
  const score = Number(value) || 0;
  if (score >= 1.8) return 'Excellent match';
  if (score >= 1.4) return 'Very strong';
  if (score >= 1.0) return 'Strong';
  if (score >= 0.7) return 'Good';
  if (score >= 0.4) return 'Worth trying';
  return 'Incidental possibility';
}

function getDefaultLiveBaitSizeCm(fish) {
  // Prefer the catalogue's typical bait-size band for a useful example.
  // If the species has no such profile, test the midpoint of its actual
  // catch range that overlaps the largest tank's specimen-length limit.
  const preferredMin = Number(fish?.liveBaitSizeCm?.min);
  const preferredMax = Number(fish?.liveBaitSizeCm?.max);
  if (Number.isFinite(preferredMin) && Number.isFinite(preferredMax)
    && preferredMin > 0 && preferredMax >= preferredMin) {
    return Math.round((preferredMin + preferredMax) / 2);
  }
  const range = getLiveBaitEligibleRangeCm(fish);
  if (!range) return null;
  return Math.round((range.min + range.max) / 2);
}

function formatItemDetails(kind, item, specimenLengthCm = null) {
  if (kind === 'bait') {
    const pack = Number(item.packSize) > 1 ? ` · pack of ${item.packSize}` : '';
    return `${String(item.baitType || 'natural bait').replace(/_/g, ' ')}${pack}`;
  }
  if (kind === 'rig') {
    if (item.rigType === 'sabiki' || item.presentation === 'sabiki') {
      const range = item.sabikiSizeCm ? `${item.sabikiSizeCm.min}–${item.sabikiSizeCm.max} cm` : 'catalogue baitfish size';
      const hooks = Number(item.maxCatchCount || item.hookCount) || 1;
      const requirements = [item.minRodLineKg ? `${item.minRodLineKg} kg rod` : null, item.minLineKg ? `${item.minLineKg} kg mainline` : null, item.minReelDragKg ? `${item.minReelDragKg} kg reel drag` : null].filter(Boolean);
      return `Sabiki · up to ${hooks} hooks · fish ${range} · reusable · requires live-bait bucket${requirements.length ? ` · ${requirements.join(' / ')}` : ''}`;
    }
    const biteBonus = Math.round((Number(item.biteBonus) || 0) * 100);
    const hookBonus = Math.round((Number(item.hookBonus) || 0) * 100);
    return `${String(item.rigType || 'bait rig').replace(/_/g, ' ')} · +${biteBonus}% bite chance · +${hookBonus}% hook chance`;
  }
  if (kind === 'livebait') {
    const range = getLiveBaitEligibleRangeCm(item);
    const selectedLength = Number(specimenLengthCm) || getDefaultLiveBaitSizeCm(item);
    return `Live-bait prey species · storable caught size ${range.min.toFixed(0)}–${range.max.toFixed(0)} cm · target test size ${selectedLength} cm`;
  }
  const details = [String(item.lureStyle || 'lure').replace(/_/g, ' ')];
  if (Number(item.sizeMm) > 0) details.push(`${item.sizeMm} mm`);
  if (Number(item.weightG) > 0) details.push(`${item.weightG} g`);
  return details.join(' · ');
}

/**
 * Rank species that the fishing engine can select for a presentation.
 * Live-bait Tackledex uses a representative specimen from the species'
 * transferable range, or a user-supplied test length. It respects both the
 * predator's minimum-size ratio and its hard maximum prey-length cap.
 */
function getTargets(kind, item, limit = 12, specimenLengthCm = null) {
  const mode = kind === 'livebait' ? 'livebait' : kind === 'bait' ? 'bait' : 'lure';
  const representativeLength = kind === 'livebait'
    ? (Number(specimenLengthCm) > 0 ? Number(specimenLengthCm) : getDefaultLiveBaitSizeCm(item))
    : null;
  const presentation = kind === 'livebait'
    ? {
        mode,
        item: {
          liveBaitFish: item,
          liveBaitSpecimen: { lengthCm: representativeLength },
        },
      }
    : { mode, item };

  return saltwaterFish
    .map((fish) => {
      let attraction;
      let score;

      if (kind === 'livebait') {
        attraction = Number(fish.liveBaitPreferences?.[item.id] ?? 0.012);
        score = scoreSpecies(fish, presentation);
      } else if (kind === 'rig') {
        // Sabiki is a dedicated baitfish collector, not a general bait rig.
        attraction = item.rigType === 'sabiki' || item.presentation === 'sabiki'
          ? (fish.sabikiEligible ? 1.65 : 0)
          : Number(fish.rigPreferences?.[item.rigType] ?? 0);
        // Rig preference profiles are recommendation multipliers. Encounter
        // weight keeps common eligible species above extremely rare ones.
        score = Number(fish.encounterWeight || 0) * attraction;
      } else {
        attraction = mode === 'bait'
          ? Number(fish.baitPreferences?.[item.baitType] ?? 0.42)
          : scoreLurePreference(fish, item);
        score = scoreSpecies(fish, presentation);
      }

      return { fish, score, attraction };
    })
    .filter((entry) => entry.score > 0 && (kind !== 'livebait' || entry.attraction > 0))
    .sort((a, b) => b.score - a.score || b.attraction - a.attraction || a.fish.name.localeCompare(b.fish.name))
    .slice(0, limit);
}

function buildTargetEmbed(kind, item, targets, specimenLengthCm = null) {
  const isBait = kind === 'bait';
  const isLiveBait = kind === 'livebait';
  const isRig = kind === 'rig';
  const typeLabel = isBait ? 'Bait' : isLiveBait ? 'Live bait' : isRig ? 'Rig' : 'Lure';
  const heading = isLiveBait
    ? 'Predators most likely to take this live bait'
    : isRig ? 'Fish best suited to this rig' : 'Fish most likely to take it';
  const lines = targets.map(({ fish, attraction }, index) => {
    const attractionText = kind === 'lure' && attraction <= ACCIDENTAL_LURE_SCORE + 0.0001
      ? 'Incidental possibility'
      : attractionLabel(attraction);
    const basis = fish.gameLengthBasis || 'TL';
    return `**${index + 1}. ${fish.emoji || '🐟'} ${fish.name}** · ${attractionText}\n_${fish.lengthCm.min}–${fish.lengthCm.max} cm ${basis} · ${fish.rarity}_`;
  });

  const description = lines.length
    ? lines.join('\n\n')
    : 'No species in the current catalogue are eligible for this presentation at the selected size.';

  const livebaitNote = isLiveBait
    ? `\n\n${formatItemDetails(kind, item, specimenLengthCm)}\nThe target list uses the selected test length. Use the size_cm option to compare smaller or larger specimens.`
    : '';

  return new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle(`${isBait ? '🪱' : isLiveBait ? '🐟' : isRig ? '🪝' : '🎣'} ${typeLabel}dex · ${item.name}`)
    .setDescription(`${heading}${livebaitNote}\n\n${description}`.slice(0, 4000))
    .setFooter({ text: isRig
      ? 'Rig recommendations use each species’ rig-suitability profile and encounter weighting. Bait choice still affects the final bite mix.'
      : 'Ranked using encounter weights, species preferences and applicable hard size restrictions. Ratings are relative, not guaranteed catch probabilities.' });
}

function buildDirectoryEmbed(kind = 'all', page = 1) {
  const entries = getItems(kind);
  const pageCount = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
  const safePage = Math.max(1, Math.min(Number(page) || 1, pageCount));
  const visible = entries.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const lines = visible.map(({ kind: itemKind, item }, index) => {
    const number = (safePage - 1) * PAGE_SIZE + index + 1;
    const label = itemKind === 'bait' ? '🪱 Bait' : itemKind === 'livebait' ? '🐟 Live bait' : itemKind === 'rig' ? '🪝 Rig' : '🎣 Lure';
    return `**${number}. ${label} · ${item.name}**\n_${formatItemDetails(itemKind, item)}_`;
  });
  const typeLabel = kind === 'all' ? 'All presentations'
    : kind === 'bait' ? 'Baits'
      : kind === 'lure' ? 'Lures'
        : kind === 'rig' ? 'Rigs' : 'Live baitfish and squid';

  return new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle(`📖 Australian Tackle & Live-bait Dex · ${typeLabel}`)
    .setDescription(lines.join('\n\n') || 'No presentation entries found.')
    .setFooter({ text: `${entries.length} entries · Page ${safePage}/${pageCount} · Select an item with the autocomplete to see its likely targets.` });
}

module.exports = {
  PAGE_SIZE,
  kindChoices,
  getItems,
  findItem,
  getDefaultLiveBaitSizeCm,
  formatItemDetails,
  getTargets,
  buildTargetEmbed,
  buildDirectoryEmbed,

  data: new SlashCommandBuilder()
    .setName('tackledex')
    .setDescription('Browse baits, lures, rigs and live-bait prey, or see their most likely fish targets.')
    .addStringOption((option) => option
      .setName('item')
      .setDescription('Choose a bait, lure, rig or live-bait species to see its likely targets')
      .setAutocomplete(true)
      .setRequired(false))
    .addStringOption((option) => option
      .setName('type')
      .setDescription('Browse all presentations, baits, lures, rigs or live bait')
      .addChoices(...kindChoices)
      .setRequired(false))
    .addIntegerOption((option) => option
      .setName('size_cm')
      .setDescription('Test a live-bait specimen at this length in cm')
      .setMinValue(5)
      .setMaxValue(MAX_LIVE_BAIT_LENGTH_CM)
      .setRequired(false))
    .addIntegerOption((option) => option
      .setName('page')
      .setDescription('Directory page when no item is selected')
      .setMinValue(1)
      .setMaxValue(50)
      .setRequired(false)),

  async autocomplete(interaction) {
    const query = String(interaction.options.getFocused() || '').trim().toLowerCase();
    const type = interaction.options.getString('type') || 'all';
    const results = getItems(type)
      .filter(({ item, kind }) => !query
        || item.name.toLowerCase().includes(query)
        || item.id.toLowerCase().includes(query)
        || (kind === 'bait' && String(item.baitType || '').includes(query))
        || (kind === 'lure' && String(item.lureStyle || '').includes(query))
        || (kind === 'rig' && String(item.rigType || '').replace(/_/g, ' ').includes(query)))
      .slice(0, 25)
      .map((entry) => ({
        name: `${entry.kind === 'bait' ? 'Bait' : entry.kind === 'livebait' ? 'Live bait' : entry.kind === 'rig' ? 'Rig' : 'Lure'} · ${entry.item.name}`.slice(0, 100),
        value: itemValue(entry),
      }));
    return interaction.respond(results);
  },

  async execute(interaction) {
    const selectedItem = interaction.options.getString('item');
    const type = interaction.options.getString('type') || 'all';
    const specimenLengthCm = interaction.options.getInteger('size_cm');

    if (selectedItem) {
      const selected = findItem(selectedItem);
      if (!selected) {
        return interaction.reply({ content: 'That bait, lure, rig or live-bait species could not be found in the catalogue.', ephemeral: true });
      }
      if (type !== 'all' && selected.kind !== type) {
        return interaction.reply({ content: `That item is not in the selected ${type} category.`, ephemeral: true });
      }
      if (specimenLengthCm && selected.kind !== 'livebait') {
        return interaction.reply({ content: 'The size_cm option is only used when inspecting live bait.', ephemeral: true });
      }
      if (selected.kind === 'livebait') {
        const range = getLiveBaitEligibleRangeCm(selected.item);
        if (!range) {
          return interaction.reply({ content: `${selected.item.name} has no catch-size range that fits the largest live-bait tank.`, ephemeral: true });
        }
        if (specimenLengthCm && (specimenLengthCm < range.min || specimenLengthCm > range.max)) {
          return interaction.reply({ content: `${selected.item.name} can be stored only at its actual caught size (${range.min.toFixed(0)}–${range.max.toFixed(0)} cm), with a maximum tank limit of ${MAX_LIVE_BAIT_LENGTH_CM} cm.`, ephemeral: true });
        }
      }

      const targets = getTargets(selected.kind, selected.item, 12, specimenLengthCm);
      return interaction.reply({
        embeds: [buildTargetEmbed(selected.kind, selected.item, targets, specimenLengthCm)],
        ephemeral: true,
      });
    }

    if (specimenLengthCm) {
      return interaction.reply({ content: 'Select a live-bait species with item before using size_cm.', ephemeral: true });
    }

    const page = interaction.options.getInteger('page') || 1;
    return interaction.reply({ embeds: [buildDirectoryEmbed(type, page)], ephemeral: true });
  },
};

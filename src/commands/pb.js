const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { saltwaterFish, byId: fishById } = require('../../data/fish');
const { byId: itemById } = require('../../data/catalog');
const { formatWeight } = require('../utils/formatWeight');
const { formatLength } = require('../utils/formatLength');
const { gearLabels: charterGearLabels } = require('../../data/charters');

const formatDate = (sqliteDate) => {
  if (!sqliteDate) return 'Unknown';
  // SQLite CURRENT_TIMESTAMP is stored as UTC in the catches table.
  const timestamp = Math.floor(new Date(`${sqliteDate.replace(' ', 'T')}Z`).getTime() / 1000);
  return Number.isFinite(timestamp) ? `<t:${timestamp}:F>` : sqliteDate;
};

module.exports = {
  data: new SlashCommandBuilder()
    .setName('pb')
    .setDescription('View your personal-best fish by length.')
    .addStringOption((option) => option
      .setName('fish')
      .setDescription('Choose a fish species, or leave blank for your overall PB.')
      .setAutocomplete(true)
      .setRequired(false)),

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused().toLowerCase();
    const matches = saltwaterFish
      .filter((fish) => fish.name.toLowerCase().includes(focused) || fish.id.includes(focused))
      .slice(0, 25)
      .map((fish) => ({ name: fish.name, value: fish.id }));
    return interaction.respond(matches);
  },

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const userId = interaction.user.id;
    if (!services.players.get(guildId, userId)) {
      return interaction.reply({ content: 'Use `/start` to create your fishing account.' });
    }

    const speciesId = interaction.options.getString('fish');
    const species = speciesId ? fishById.get(speciesId) : null;
    if (speciesId && !species) {
      return interaction.reply({ content: 'I could not find that fish species in the catalogue.' });
    }

    const record = services.db.getPersonalBest(guildId, userId, speciesId || null);
    const serverRecord = record ? services.db.getServerBest(guildId, record.fish_id) : null;
    if (!record) {
      const target = species ? ` a ${species.name}` : ' any fish';
      return interaction.reply({
        content: `You haven't landed${target} yet. Your catches will start building your personal-best records as you fish.`,
      });
    }

    const fish = fishById.get(record.fish_id);
    const fishName = fish?.name || record.fish_id.replace(/_/g, ' ');
    const presentationId = String(record.presentation_item_id || '');
    const automaticLiveBait = presentationId === 'livebait:auto';
    const liveBaitSelection = /^livebait:([a-z0-9_]+)/.exec(presentationId);
    const liveBaitFish = liveBaitSelection && liveBaitSelection[1] !== 'auto'
      ? fishById.get(liveBaitSelection[1])
      : null;
    const presentation = presentationId ? itemById.get(presentationId) : null;
    const rod = record.rod_item_id ? itemById.get(record.rod_item_id) : null;
    const reel = record.reel_item_id ? itemById.get(record.reel_item_id) : null;
    const rodName = rod?.name || charterGearLabels.get(record.rod_item_id) || null;
    const reelName = reel?.name || charterGearLabels.get(record.reel_item_id) || null;
    const presentationLabel = automaticLiveBait
      ? 'Live bait: automatic oldest-first storage'
      : liveBaitFish
        ? `Live bait: ${liveBaitFish.name}`
        : presentation
        ? `${record.presentation_mode === 'lure' ? 'Lure' : 'Bait'}: ${presentation.name}`
        : 'Not recorded for this catch';
    const tackleLabel = [rodName, reelName].filter(Boolean).join(' + ') || 'Not recorded for this catch';
    const statusLabel = record.status === 'released' ? 'Released' : record.status === 'sold' ? 'Sold' : 'Retained';
    const rig = record.rig_item_id ? itemById.get(record.rig_item_id) : null;
    const leader = record.leader_item_id ? itemById.get(record.leader_item_id) : null;

    const qualityLabels = [
      record.catch_quality === 'unique' ? '💠 UNIQUE' : null,
      record.is_oversized ? '📏 OVERSIZED' : null,
      record.is_trophy ? '🏆 TROPHY' : null,
    ].filter(Boolean);
    const embed = new EmbedBuilder()
      .setColor(qualityLabels.length ? 0xe1b12c : 0x2878a8)
      .setTitle(`${qualityLabels.length ? `${qualityLabels.join(' · ')} · ` : ''}Personal Best · ${fishName}`)
      .setDescription(`**${formatLength(record.length_cm, fish)}** · **${formatWeight(record.weight_kg)}**

This is your longest recorded ${species ? species.name : 'fish'} in this server.`)
      .addFields(
        ...(serverRecord ? [{ name: serverRecord.user_id === userId ? '🌐 Your server record' : '🌐 Server record', value: `${serverRecord.username} · ${formatLength(serverRecord.length_cm, fishById.get(serverRecord.fish_id))} · ${formatWeight(serverRecord.weight_kg)}`, inline: false }] : []),
        { name: 'Caught', value: formatDate(record.caught_at), inline: true },
        { name: 'Catch status', value: statusLabel, inline: true },
        ...(qualityLabels.length ? [{ name: 'Catch quality', value: qualityLabels.join(' · '), inline: true }] : []),
        { name: 'Bait / lure', value: presentationLabel, inline: false },
        { name: 'Rod + reel', value: tackleLabel, inline: false },
        { name: 'Rig + leader', value: [rig?.name, leader?.name].filter(Boolean).join(' · ') || 'Not recorded for this catch', inline: false },
      )
      .setFooter({ text: 'Public personal best · ranked by length · Sold and released fish still count.' });

    return interaction.reply({ embeds: [embed] });
  },
};

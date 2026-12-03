const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const { charters } = require('../../data/charters');
const { formatLength } = require('../utils/formatLength');
const { formatWeight } = require('../utils/formatWeight');

const money = (amount) => `$${Number(amount || 0).toLocaleString('en-AU')}`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function makeCharterRows(userId) {
  const buttons = charters.map((charter) => new ButtonBuilder()
    .setCustomId(`charter:book:${charter.id}:${userId}`)
    .setLabel(`${charter.name.replace(' Charter', '')} · ${money(charter.fee)}`)
    .setEmoji(charter.emoji)
    .setStyle(charter.id === 'billfish' ? ButtonStyle.Danger : ButtonStyle.Primary));
  return [
    new ActionRowBuilder().addComponents(buttons.slice(0, 4)),
    new ActionRowBuilder().addComponents(buttons.slice(4)),
  ];
}

function buildMenuEmbed(player) {
  const embed = new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle('⚓ Fishing Charters')
    .setDescription([
      'Book a targeted fishing expedition with **charter-supplied equipment**. Your own rod, reel, line, bait and lures are not used or changed.',
      '',
      `**Wallet:** ${money(player.balance)}`,
      '**Charters now focus on Fishing XP:** more attempts, improved bite and hook rates, and no saleable fish.',
      'Every fish landed on a charter is released and recorded for your personal bests and server records. Charter catches never enter your inventory and cannot be sold.',
    ].join('\n'));

  for (const charter of charters) {
    embed.addFields({
      name: `${charter.emoji} ${charter.name} · ${money(charter.fee)}`,
      value: `${charter.description}\n**Trip:** ${charter.iterations} casts · **XP bonus:** ${(charter.xpMultiplier || 1).toFixed(2)}×\n*Supplied:* ${charter.gearDescription}`,
      inline: true,
    });
  }
  embed.setFooter({ text: 'Charter fish are always released. The fee pays for the guided trip and supplied tackle, not a guaranteed XP amount.' });
  return embed;
}

function qualityMarkers(result) {
  return [
    result.isUnique ? '💠 UNIQUE' : null,
    result.isOversized ? '📏 OVERSIZED' : null,
    result.trophy ? '🏆 TROPHY' : null,
    result.isServerBest || result.personalBest?.isServerBest ? '🌐 NEW SERVER RECORD' : null,
    result.personalBest?.overall ? '🌟 NEW OVERALL PB' : null,
    result.personalBest?.species && !result.personalBest?.overall ? '⭐ NEW SPECIES PB' : null,
  ].filter(Boolean);
}

function eventLine(result) {
  switch (result.type) {
    case 'catch':
    case 'released': {
      const markers = qualityMarkers(result);
      const prefix = markers.length ? `${markers.join(' · ')} — ` : `${result.species.emoji || '🐟'} `;
      return `${prefix}**${result.species.name}** · ${formatLength(result.lengthCm, result.species)} · ${formatWeight(result.weightKg)} · released`;
    }
    case 'line_snapped': {
      const reason = result.fight?.leaderFailed
        ? 'leader parted under load'
        : result.fight?.abrasionRisk > 0.08
          ? 'teeth or structure damaged the terminal tackle'
          : 'the mainline overloaded';
      return `💥 ${reason} on a **${result.species.name}** · ${formatLength(result.lengthCm, result.species)}`;
    }
    case 'fish_escaped':
      return `${result.species.emoji || '🐟'} A **${result.species.name}** escaped during the fight`;
    case 'missed_hook':
      return `👀 A **${result.species.name}** bit, but wasn't hooked`;
    case 'no_bite':
      return '🌊 No bite this cast';
    default:
      return 'The cast did not produce a catch';
  }
}

function buildProgressEmbed(charter, castNumber, lastResult, tally) {
  const bar = `${'▰'.repeat(castNumber)}${'▱'.repeat(charter.iterations - castNumber)}`;
  const landed = tally.catches.length;
  return new EmbedBuilder()
    .setColor(0x2878a8)
    .setTitle(`${charter.emoji} ${charter.name} underway`)
    .setDescription([
      `**Supplied outfit:** ${charter.gearDescription}`,
      '',
      `**Cast ${castNumber}/${charter.iterations}**`,
      `${bar}`,
      '',
      `**Latest:** ${eventLine(lastResult)}`,
      `**Fish landed and released:** ${landed}  ·  **Fishing XP:** +${tally.xp.toLocaleString('en-AU')}`, 
    ].join('\n'))
    .setFooter({ text: 'Your personal equipment and consumables are not being used.' });
}

function buildCompletionEmbed(charter, tally) {
  const lines = tally.catches.slice(0, 12).map((entry) => {
    const quality = [entry.isUnique ? '💠 UNIQUE' : null, entry.isOversized ? '📏 OVERSIZED' : null, entry.trophy ? '🏆 TROPHY' : null].filter(Boolean);
    const achievement = [
      entry.isServerBest ? '🌐 SERVER RECORD' : null,
      entry.personalBest?.overall ? 'NEW OVERALL PB' : entry.personalBest?.species ? 'SPECIES PB' : null,
    ].filter(Boolean);
    return `${quality.length ? quality.join(' · ') : '🐟'} ${entry.name} · ${entry.length} · ${entry.weight}${achievement.length ? ` · ${achievement.join(' · ')}` : ''}`;
  });
  const description = [
    `**Charter fee:** -${money(charter.fee)}`,
    `**Fish landed and released:** ${tally.catches.length}  ·  **Fishing XP earned:** +${tally.xp.toLocaleString('en-AU')}`,
    `**Missed hooks:** ${tally.missed}  ·  **Escapes:** ${tally.escaped}  ·  **Line snaps:** ${tally.snapped}  ·  **Rental lures lost:** ${tally.lostLures || 0}`,
    '',
    '**Catch and release report**',
    lines.length ? lines.join('\n') : 'No fish were landed on this trip.',
  ];
  if (tally.catches.length > 12) description.push(`...and ${tally.catches.length - 12} more fish.`);
  description.push('', 'All charter fish were released. They count towards personal bests and server records, but are not stored in your sale inventory and have no cash value.');

  return new EmbedBuilder()
    .setColor(0x299d85)
    .setTitle(`${charter.emoji} ${charter.name} completed`)
    .setDescription(description.join('\n'))
    .setFooter({ text: 'Charter equipment was returned. Your own loadout, inventory and fish-sale economy were left unchanged.' })
    .setTimestamp();
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('charter')
    .setDescription('Book a targeted XP-focused fishing expedition with supplied charter tackle.'),

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const userId = interaction.user.id;
    const player = services.players.get(guildId, userId);
    if (!player) {
      return interaction.reply({ content: 'Use `/start` to create your fishing account before booking a charter.', ephemeral: true });
    }
    if (services.db.isBusy(guildId, userId)) {
      return interaction.reply({ content: 'You are already busy with another activity. Finish it before booking a charter.', ephemeral: true });
    }

    const rows = makeCharterRows(userId);
    const response = await interaction.reply({
      embeds: [buildMenuEmbed(player)],
      components: rows,
      ephemeral: true,
      fetchReply: true,
    });

    const collector = response.createMessageComponentCollector({
      filter: (component) => component.user.id === userId && component.customId.startsWith(`charter:book:`),
      time: 60000,
    });

    collector.on('collect', async (buttonInteraction) => {
      const [, , charterId, ownerId] = buttonInteraction.customId.split(':');
      if (ownerId !== userId) return;
      const charter = charters.find((entry) => entry.id === charterId);
      if (!charter) return;

      await buttonInteraction.deferUpdate();
      const booking = services.charters.book(guildId, userId, interaction.user.username, charter);
      if (!booking.ok) {
        const message = booking.reason === 'insufficient_funds'
          ? `You need ${money(charter.fee)} for this charter, but your balance is ${money(booking.balance)}.`
          : booking.reason === 'busy'
            ? 'You are already in another activity.'
            : 'Use `/start` before booking a charter.';
        await buttonInteraction.followUp({ content: message, ephemeral: true }).catch(() => {});
        return;
      }

      collector.stop('charter_started');
      const disabledRows = rows.map((row) => new ActionRowBuilder().addComponents(row.components.map((component) => ButtonBuilder.from(component).setDisabled(true))));
      await interaction.editReply({ components: disabledRows }).catch(() => {});
      const tally = { catches: [], xp: 0, missed: 0, escaped: 0, snapped: 0, noBite: 0, lostLures: 0 };
      let lineRemainingM = charter.equipment.line.remainingM;
      let completed = 0;

      try {
        for (let castNumber = 1; castNumber <= charter.iterations; castNumber += 1) {
          const result = services.charters.cast(guildId, userId, charter, lineRemainingM);
          if (result.type === 'line_snapped') {
            tally.snapped += 1;
            if (result.lureLost && charter.presentation.mode === 'lure') tally.lostLures += 1;
            lineRemainingM = result.fight?.remainingM ?? lineRemainingM;
          } else if (result.type === 'fish_escaped') {
            tally.escaped += 1;
          } else if (result.type === 'missed_hook') {
            tally.missed += 1;
          } else if (result.type === 'no_bite') {
            tally.noBite += 1;
          } else if (result.type === 'catch' || result.type === 'released') {
            tally.catches.push({
              name: result.species.name,
              length: formatLength(result.lengthCm, result.species),
              weight: formatWeight(result.weightKg),
              trophy: Boolean(result.trophy),
              isUnique: Boolean(result.isUnique),
              isOversized: Boolean(result.isOversized),
              personalBest: result.personalBest || null,
              isServerBest: Boolean(result.isServerBest),
            });
            tally.xp += result.xp;
          } else {
            throw result.error || new Error(result.reason || `Unexpected charter result: ${result.type}`);
          }
          completed = castNumber;
          await interaction.editReply({
            embeds: [buildProgressEmbed(charter, castNumber, result, tally)],
            components: [],
          });
          if (castNumber < charter.iterations) await wait(1000);
        }
      } catch (error) {
        console.error(`[Charter ${charter.id}]`, error);
        await interaction.editReply({
          content: `The charter stopped after ${completed}/${charter.iterations} casts because of an error. Any fish already landed have been recorded as released for your PBs; they were not added to your inventory.`,
          embeds: [],
          components: [],
        }).catch(() => {});
        return;
      } finally {
        services.charters.finish(guildId, userId);
      }

      await interaction.editReply({ embeds: [buildCompletionEmbed(charter, tally)], components: [] });
    });

    collector.on('end', (collected, reason) => {
      if (reason === 'time') {
        const disabledRows = rows.map((row) => new ActionRowBuilder().addComponents(
          row.components.map((component) => ButtonBuilder.from(component).setDisabled(true)),
        ));
        interaction.editReply({ components: disabledRows }).catch(() => {});
      }
    });
  },
};

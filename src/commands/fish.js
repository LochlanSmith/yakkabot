const { SlashCommandBuilder, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const {
  isLiveBaitEligible,
  LIVE_BAIT_AUTO_ID,
  isLiveBaitAutoSelection,
  getOldestLiveBait,
  parseLiveBaitSelection,
} = require('../utils/liveBait');
const { byId: fishById } = require('../../data/fish');
const { formatWeight } = require('../utils/formatWeight');
const { formatCatchLength: formatLength } = require('../utils/formatCatchLength');
const { buildBreakNarrative } = require('../utils/fishingBreakNarrative');
const { attachFishImage, keepAttachedFishImage } = require('../utils/fishImage');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const money = (value) => `$${Number(value || 0).toLocaleString('en-AU')}`;

function getCatchAchievement(result) {
  const labels = [];
  if (result.isServerBest) labels.push('🌐 **NEW SERVER SPECIES RECORD!**');
  if (result.isOverallPersonalBest) labels.push('🏆 **NEW OVERALL PERSONAL BEST!**');
  else if (result.isSpeciesPersonalBest) labels.push('🎖️ **NEW SPECIES PERSONAL BEST!**');
  if (result.isUnique) labels.push('💠 **UNIQUE FISH!**');
  if (result.isOversized) labels.push('📏 **OVERSIZED SPECIMEN!**');
  if (result.trophy) labels.push('⭐ **TROPHY-SIZE CATCH!**');
  return labels.join('\n\n');
}

function getCatchTitle(result) {
  const name = result.species.name.toUpperCase();
  if (result.isUnique) return `💠 UNIQUE ${name}!`;
  if (result.isOversized) return `📏 OVERSIZED ${name}!`;
  if (result.isServerBest) return `🌐 NEW SERVER RECORD: ${name}!`;
  if (result.isOverallPersonalBest && result.trophy) return `🏆 NEW PERSONAL BEST + TROPHY ${name}!`;
  if (result.isOverallPersonalBest) return '🏆 NEW PERSONAL BEST!';
  if (result.isSpeciesPersonalBest && result.trophy) return `🎖️ NEW ${name} PB + TROPHY!`;
  if (result.isSpeciesPersonalBest) return `🎖️ NEW ${name} PERSONAL BEST!`;
  if (result.trophy) return `⭐ TROPHY-SIZE ${name}!`;
  return `${result.species.emoji || '🐟'} ${result.species.name} caught!`;
}

function getPresentationLabel(result) {
  const presentation = result.presentation;
  if (!presentation?.item) return 'Not recorded';
  const type = presentation.mode === 'bait' ? 'Bait' : presentation.mode === 'livebait' ? 'Live bait' : presentation.mode === 'sabiki' ? 'Sabiki rig' : 'Lure';
  return `${type}: ${presentation.item.name}`;
}

function getPresentationFooter(result, normalText) {
  if (result.presentation?.mode === 'sabiki') return 'Your Sabiki rig is reusable. Each hook fights separately; an individual fish can escape without losing the rest of the school. Choose whether to keep the landed fish or transfer retained fish to your live-bait bucket.';
  if (result.presentationDepleted) {
    if (result.presentation?.mode === 'bait') {
      return `That was your last ${result.presentation.item.name}. It has been removed from your inventory; buy more or equip another bait.`;
    }
    if (result.presentation?.mode === 'livebait') {
      return `Your last live ${result.presentation.item.liveBaitFish?.name || 'baitfish'} was used. Catch more small baitfish with a bucket equipped.`;
    }
    if (result.lureLost) {
      return `Your last ${result.presentation.item.name} was lost and removed from your inventory.`;
    }
  }
  return normalText;
}

// Setup and availability errors are always private. If the public casting
// placeholder has already been deferred, remove it before explaining the error.
// Successful catches, misses and break narratives remain public.
async function replyPrivately(interaction, content) {
  if (interaction.deferred || interaction.replied) {
    try {
      await interaction.deleteReply();
    } catch (error) {
      console.error('[Fishing] Could not remove public casting placeholder:', error);
    }
    return interaction.followUp({ content, ephemeral: true });
  }
  return interaction.reply({ content, ephemeral: true });
}

// PlayerService.getLoadout resolves presentation items through the tackle
// catalogue. Live-bait selections (livebait:auto / livebait:<fish>:<record>)
// are not catalogue items, so their item is null even when the bucket contains
// fish. Resolve the actual stored specimen here from the live-bait table.
function resolveLiveBaitPresentation(setup, services, guildId, userId) {
  const active = setup?.presentation;
  if (active?.mode !== 'livebait') return active;

  const selectionId = active.itemId || setup?.player?.active_item_id || null;
  const automatic = isLiveBaitAutoSelection(selectionId);
  const selection = parseLiveBaitSelection(selectionId);
  const stored = services.db.getLiveBait(guildId, userId) || [];
  let specimen = null;

  if (automatic) {
    specimen = getOldestLiveBait(stored);
  } else if (selection?.fishId) {
    const matching = stored.filter((entry) => entry.fish_id === selection.fishId);
    specimen = selection.recordId
      ? matching.find((entry) => Number(entry.id) === selection.recordId) || null
      : getOldestLiveBait(matching);
  }

  const fish = fishById.get(specimen?.fish_id || selection?.fishId) || null;
  const length = Number(specimen?.length_cm);
  const weight = Number(specimen?.weight_kg);
  const itemName = specimen && fish
    ? `Live ${fish.name} · ${length.toFixed(1)} cm · ${weight.toFixed(2)} kg`
    : automatic
      ? 'Live bait · oldest stored fish first (automatic)'
      : 'Selected live bait';

  return {
    ...active,
    item: {
      id: selectionId,
      name: itemName,
      category: 'livebait',
      liveBaitAuto: automatic,
      liveBaitSpecimen: specimen,
      liveBaitFish: fish,
    },
  };
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('fish')
    .setDescription('Make one saltwater fishing cast with your current setup.'),

  async execute(interaction, services) {
    // Acknowledge immediately. Discord expires an unacknowledged slash-command
    // interaction after roughly three seconds; database/preflight work must not
    // happen before this call. The deferred response stays public for actual
    // casts, while setup warnings are converted to private follow-ups.
    await interaction.deferReply();

    const guildId = interaction.guildId || 'dm';
    const userId = interaction.user.id;
    if (!services.players.get(guildId, userId)) {
      return replyPrivately(interaction, 'You have not started yet. Use `/start` to receive your handline and starter tackle.');
    }

    // Load the current presentation before supply validation. A manually
    // selected specimen may have been consumed or transferred since it was
    // selected. Recover by switching to persistent FIFO mode, then continue
    // with the oldest remaining specimen rather than failing the cast.
    let setup = services.players.getLoadout(guildId, userId);
    let activePresentation = resolveLiveBaitPresentation(setup, services, guildId, userId);
    let presentation = activePresentation?.item;
    let recoveredStaleLiveBait = false;

    if (activePresentation?.mode === 'livebait'
      && !presentation?.liveBaitAuto
      && !presentation?.liveBaitSpecimen) {
      const switched = services.equipment?.equip(
        guildId, userId, 'livebait', LIVE_BAIT_AUTO_ID,
      );
      if (!switched?.ok) {
        return replyPrivately(interaction, `❌ ${switched?.reason || 'Your selected live-bait fish is no longer in storage. Equip automatic oldest-first live-bait mode or choose another stored specimen.'}`);
      }
      recoveredStaleLiveBait = true;
      setup = services.players.getLoadout(guildId, userId);
      activePresentation = resolveLiveBaitPresentation(setup, services, guildId, userId);
      presentation = activePresentation?.item;
    }

    // Validate tackle after the immediate acknowledgement. Any setup and
    // equipment-compatibility warnings are deleted from the public deferred
    // response and delivered privately by replyPrivately().
    let supplyCheck = services.fishing.checkSupplies(guildId, userId);
    if (supplyCheck?.type === 'out_of_presentation'
      && activePresentation?.mode === 'livebait'
      && !presentation?.liveBaitAuto) {
      const switched = services.equipment?.equip(
        guildId, userId, 'livebait', LIVE_BAIT_AUTO_ID,
      );
      if (switched?.ok) {
        recoveredStaleLiveBait = true;
        setup = services.players.getLoadout(guildId, userId);
        activePresentation = resolveLiveBaitPresentation(setup, services, guildId, userId);
        presentation = activePresentation?.item;
        supplyCheck = services.fishing.checkSupplies(guildId, userId);
      }
    }
    if (supplyCheck) {
      const message = supplyCheck.type === 'not_started'
        ? 'Use `/start` to create your fishing account.'
        : supplyCheck.type === 'busy'
          ? 'You cannot fish while you are participating in another active game or session.'
          : `❌ ${supplyCheck.reason}`;
      return replyPrivately(interaction, message);
    }

    // Automatic mode can be equipped while the bucket is empty; preserve that
    // selection and explain privately instead of posting a public cast.
    if (activePresentation?.mode === 'livebait' && !presentation?.liveBaitSpecimen) {
      return replyPrivately(interaction,
        '❌ Your live-bait bucket is empty. Live-bait mode remains equipped; transfer eligible catches into your bucket and your next cast will use the oldest stored fish.');
    }

    if (recoveredStaleLiveBait) {
      await interaction.followUp({
        content: 'Your previously selected live-bait specimen was no longer in storage. Live-bait mode has switched to automatic oldest-first selection and will use the oldest remaining fish.',
        ephemeral: true,
      });
    }

    // Restore the sequential public cast/bite/fight animation. This is the
    // same-message lifecycle used before the targeting patch; all edits are
    // awaited so no delayed edit can overwrite the final catch embed.
    const rodName = setup?.equipment?.rod?.item?.name || 'Fishing rod';
    const reelName = setup?.equipment?.reel?.item?.name || null;
    const outfitName = reelName ? `${rodName} + ${reelName}` : rodName;
    const presentationName = presentation?.name || 'Current presentation';
    const progressEmbed = (title, description, color = 0x2878a8) =>
      new EmbedBuilder().setColor(color).setTitle(title).setDescription(description);

    await interaction.editReply({
      embeds: [progressEmbed(
        '🎣 Casting out...',
        `**Outfit:** ${outfitName}\n**Presentation:** ${presentationName}\n\nYour line is in the water...`,
      )],
      components: [],
    });
    await wait(700);

    let result = services.fishing.cast(guildId, userId, interaction.user.username);

    // Handle a rare race where the selected live-bait specimen disappears
    // between the preflight and the transactional cast. The first cast returns
    // before consuming anything; switch to FIFO and retry exactly once.
    if (result.type === 'out_of_presentation'
      && activePresentation?.mode === 'livebait') {
      if (!presentation?.liveBaitAuto) {
        const switched = services.equipment?.equip(
          guildId, userId, 'livebait', LIVE_BAIT_AUTO_ID,
        );
        if (switched?.ok) {
          recoveredStaleLiveBait = true;
          await interaction.followUp({
            content: 'Your selected live-bait specimen was used or moved before the cast completed. Live-bait mode has switched to automatic oldest-first selection.',
            ephemeral: true,
          });
        }
      }
      // The transaction rejected the stale selection before consuming bait.
      // Retry once; the service will read the current oldest specimen again.
      result = services.fishing.cast(guildId, userId, interaction.user.username);
    }
    if (result.type === 'not_started') {
      return replyPrivately(interaction, 'Use `/start` to create your fishing account.');
    }
    if (result.type === 'cooldown') {
      return replyPrivately(interaction, `Give the fish a moment. You can cast again in ${(result.remainingMs / 1000).toFixed(1)} seconds.`);
    }
    if (result.type === 'busy') {
      return replyPrivately(interaction, 'You cannot fish while you are participating in another active game or session.');
    }
    if (result.type === 'invalid_setup' || result.type === 'out_of_presentation') {
      // A race between the preflight and cast can still invalidate the setup.
      // Remove the temporary public casting message and send the explanation
      // privately rather than exposing a player's equipment warning in chat.
      return replyPrivately(interaction, `❌ ${result.reason}`);
    }
    if (result.type === 'engine_error') {
      console.error('[Fishing engine]', result.error);
      return replyPrivately(interaction, 'The fishing engine encountered an error. No bait or tackle was consumed. Please try again.');
    }

    // Show the bite and hook-up sequence before the final result.
    if (result.type === 'no_bite') {
      await interaction.editReply({
        embeds: [progressEmbed(
          '🌊 Waiting for a bite...',
          `Your **${result.presentation.item.name}** is in the water. Something may be watching, but nothing has committed yet...`,
          0x2878a8,
        )],
        components: [],
      });
      await wait(650);
    } else if (result.type === 'missed_hook') {
      await interaction.editReply({
        embeds: [progressEmbed(
          '👀 Something is nibbling...',
          `You feel taps on your **${result.presentation.item.name}**. The line twitches...`,
          0xe0a13a,
        )],
        components: [],
      });
      await wait(650);
      await interaction.editReply({
        embeds: [progressEmbed(
          '💨 BITE MISSED!',
          `There was a take, but **${result.species.name}** wasn't hooked. The fish got away before you could set the hook.`,
          0xe0a13a,
        )],
        components: [],
      });
      await wait(650);
    } else if (['line_snapped', 'fish_escaped', 'released', 'catch'].includes(result.type)) {
      await interaction.editReply({
        embeds: [progressEmbed(
          '👀 Something is nibbling...',
          `Your **${result.presentation.item.name}** gets a solid series of taps. The line starts to move...`,
          0xe0a13a,
        )],
        components: [],
      });
      await wait(650);
      await interaction.editReply({
        embeds: [progressEmbed(
          '🎣 FISH ON!',
          `You're hooked into a **${result.species.name}**! The fish is taking line. Hold tight...`,
          0x299d85,
        )],
        components: [],
      });
      await wait(850);
    }

    let embed;
    // Landed single fish show the species photo; Sabiki schools mix species.
    let speciesImage = null;
    switch (result.type) {
      case 'no_bite':
        embed = new EmbedBuilder()
          .setColor(0x64748b)
          .setTitle('🌊 No bite this time')
          .setDescription(`Nothing picked up your **${result.presentation.item.name}**. The water went quiet.\n\n${result.presentation.mode === 'sabiki' ? 'Try another cast around a baitfish school or change your tackle.' : 'Try another cast, a different bait, or a lure that better matches the species you are targeting.'}`)
          .setFooter({ text: getPresentationFooter(result, ['bait', 'livebait'].includes(result.presentation.mode) ? 'Your bait was used.' : 'Your lure is still in your tackle.') });
        break;

      case 'missed_hook':
        embed = new EmbedBuilder()
          .setColor(0xe0a13a)
          .setTitle('👀 A bite, but no hook-up!')
          .setDescription(`Something picked up your line. It felt like a **${result.species.name}**, but you didn't set the hook in time.`)
          .setFooter({ text: getPresentationFooter(result, result.presentation.mode === 'bait' || result.presentation.mode === 'livebait' ? 'Your bait was used.' : 'Your lure is still in your tackle.') });
        break;

      case 'line_snapped': {
        const breakNarrative = buildBreakNarrative(result);
        const lureMessage = result.presentation.mode === 'lure' && result.lureLost
          ? `Your **${result.presentation.item.name}** was lost with the broken line.`
          : result.presentation.mode === 'bait' || result.presentation.mode === 'livebait'
            ? `Your **${result.presentation.item.name}** was consumed as the fish escaped.`
            : result.presentation.mode === 'sabiki'
              ? 'Your Sabiki rig is reusable; inspect the hooks and terminal connections before the next cast.'
              : 'The line parted, and your lure was lost with it.';
        const remainingAfterSnap = Number(result.fight.remainingM ?? 0);
        const lineDiscarded = result.fight.lineDiscarded || remainingAfterSnap < 5;
        const lineText = lineDiscarded
          ? (remainingAfterSnap > 0
            ? `Discarded with ${remainingAfterSnap.toFixed(0)} m remaining (below the 5 m usable minimum)`
            : 'Spool exhausted and discarded')
          : `${remainingAfterSnap.toFixed(0)} m remaining`;
        const sabikiLoadFields = result.presentation.mode === 'sabiki' ? [
          { name: 'Fish hooked together', value: `${result.sabikiSchoolCount || 1}`, inline: true },
          { name: 'Combined school weight', value: formatWeight(result.combinedWeightKg || result.weightKg), inline: true },
          { name: 'Additional rod load', value: `${Number(result.additionalRodLoadKg || 0).toFixed(2)} kg`, inline: true },
        ] : [];
        const sabikiSchoolText = result.sabikiSchool?.length
          ? `\n\n**Sabiki school:**\n${result.sabikiSchool.map((entry) => `${entry.species.emoji || '🐟'} ${entry.species.name} · ${formatLength(entry.lengthCm, entry.species)} · ${formatWeight(entry.weightKg)}`).join('\n')}`
          : '';
        embed = new EmbedBuilder()
          .setColor(0xd94848)
          .setTitle(breakNarrative.title)
          .setDescription(`${breakNarrative.description}${sabikiSchoolText}\n\n${lureMessage}`)
          .addFields(
            { name: 'Failure point', value: breakNarrative.failureLabel, inline: true },
            { name: 'Fish size', value: `${formatLength(result.lengthCm, result.species)} · ${formatWeight(result.weightKg)}`, inline: true },
            { name: 'Line status', value: lineText, inline: true },
            ...sabikiLoadFields,
            { name: 'Caught on', value: getPresentationLabel(result), inline: false },
          )
          .setFooter({ text: getPresentationFooter(result, 'No fish was landed. Check /gear and /inventory before casting again.') });
        break;
      }

      case 'fish_escaped': {
        const schoolText = result.presentation.mode === 'sabiki' && result.sabikiSchool?.length
          ? `\n\n**Fish on the Sabiki:**\n${result.sabikiSchool.map((entry) => `${entry.species.emoji || '🐟'} ${entry.species.name} · ${formatLength(entry.lengthCm, entry.species)} · ${formatWeight(entry.weightKg)}`).join('\n')}\n\nCombined weight: **${formatWeight(result.combinedWeightKg)}** · Additional rod load: **${Number(result.additionalRodLoadKg || 0).toFixed(2)} kg**`
          : '';
        const escapedDescription = result.presentation.mode === 'sabiki'
          ? `All ${Number(result.escapedCount || result.sabikiSchoolCount || 1)} fish slipped off their individual hooks. No other hook was affected.`
          : `You hooked a **${result.species.name}** (${formatLength(result.lengthCm, result.species)}), but it managed to throw the hook during the fight.`;
        embed = new EmbedBuilder()
          .setColor(0xe0a13a)
          .setTitle(result.presentation.mode === 'sabiki' ? '🐟 The Sabiki school escaped' : `${result.species.emoji || '🐟'} The catch got away!`)
          .setDescription(`${escapedDescription}${schoolText}\n\n**Bait / lure:** ${getPresentationLabel(result)}`)
          .setFooter({ text: getPresentationFooter(result, result.presentation.mode === 'bait' || result.presentation.mode === 'livebait' ? 'Your bait was used.' : 'Your lure is still in your tackle.') });
        break;
      }

      case 'released': {
        if (result.presentation.mode === 'sabiki' && Array.isArray(result.sabikiCatches)) {
          const schoolLines = result.sabikiCatches.map((entry) => {
            const marker = [entry.isUnique ? ' 💠 UNIQUE' : '', entry.isOversized ? ' 📏 OVERSIZED' : '', entry.trophy ? ' 🏆' : '', entry.personalBest?.isServerBest ? ' 🌐' : entry.personalBest?.isOverallPersonalBest ? ' 🏅' : entry.personalBest?.isSpeciesPersonalBest ? ' ⭐' : ''].join('');
            return `${entry.species.emoji || '🐟'} **${entry.species.name}** · ${formatLength(entry.lengthCm, entry.species)} · ${formatWeight(entry.weightKg)} · released${marker}`;
          });
          embed = new EmbedBuilder()
            .setColor(result.sabikiCatches.some((entry) => entry.personalBest?.isServerBest || entry.personalBest?.isOverallPersonalBest || entry.personalBest?.isSpeciesPersonalBest || entry.trophy || entry.isUnique || entry.isOversized) ? 0xe1b12c : 0x299d85)
            .setTitle(`↩️ Sabiki school released · ${result.sabikiSchoolCount} landed`)
            .setDescription(`${schoolLines.join('\n')}\n\nNo fish from this school could be retained under the active retention rules.${result.escapedCount ? ` ${result.escapedCount} other fish escaped.` : ''}`)
            .addFields(
              { name: 'Combined weight', value: formatWeight(result.combinedWeightKg), inline: true },
              { name: 'Additional rod load', value: `${Number(result.additionalRodLoadKg || 0).toFixed(2)} kg`, inline: true },
              { name: 'Fishing XP', value: `+${result.xp} XP`, inline: true },
            )
            .setFooter({ text: 'Released fish do not enter your sale inventory or live-bait bucket, but can still set personal or server records.' });
        } else {
          const achievement = getCatchAchievement(result);
          embed = new EmbedBuilder()
            .setColor(result.isServerBest || result.isOverallPersonalBest || result.isSpeciesPersonalBest || result.trophy || result.isUnique || result.isOversized ? 0xe1b12c : 0x299d85)
            .setTitle(result.isServerBest || result.isOverallPersonalBest || result.isSpeciesPersonalBest || result.trophy
              ? getCatchTitle(result)
              : `↩️ ${result.species.name} released`)
            .setDescription(`You landed a **${formatLength(result.lengthCm, result.species)}** ${result.species.name} weighing **${formatWeight(result.weightKg)}**, but it was released.${achievement ? `\n\n${achievement}` : ''}\n\n${result.retention.reason || result.retention.note || 'This fish was not retained.'}`)
            .addFields(
              { name: 'Caught on', value: getPresentationLabel(result), inline: true },
              { name: 'Fishing XP', value: `+${result.xp} XP`, inline: true },
            )
            .setFooter({ text: getPresentationFooter(result, 'Released fish still count towards your PBs, but do not enter your sale inventory.') });
          speciesImage = attachFishImage(embed, result.species);
        }
        break;
      }

      case 'catch': {
        if (result.presentation.mode === 'sabiki' && Array.isArray(result.sabikiCatches)) {
          const schoolLines = result.sabikiCatches.map((entry) => {
            const status = entry.status === 'kept' ? money(entry.value) : 'released';
            const marker = [entry.isUnique ? ' 💠 UNIQUE' : '', entry.isOversized ? ' 📏 OVERSIZED' : '', entry.trophy ? ' 🏆' : '', entry.personalBest?.isServerBest ? ' 🌐' : entry.personalBest?.isOverallPersonalBest ? ' 🏅' : entry.personalBest?.isSpeciesPersonalBest ? ' ⭐' : ''].join('');
            return `${entry.species.emoji || '🐟'} **${entry.species.name}** · ${formatLength(entry.lengthCm, entry.species)} · ${formatWeight(entry.weightKg)} · ${status}${marker}`;
          });
          embed = new EmbedBuilder()
            .setColor(result.isServerBest || result.isOverallPersonalBest || result.isSpeciesPersonalBest || result.sabikiCatches.some((entry) => entry.trophy || entry.isUnique || entry.isOversized) ? 0xe1b12c : 0x299d85)
            .setTitle(`🎣 Sabiki school · ${result.sabikiSchoolCount}/${result.totalSchoolCount || result.sabikiSchoolCount} landed`)
            .setDescription(`Your ${result.presentation.item.name} brought up a mixed baitfish school. Each landed fish has been saved individually.${result.escapedCount ? ` ${result.escapedCount} fish escaped on their own hooks; the remaining fish were still landed.` : ''}\n\n${schoolLines.join('\n')}`)
            .addFields(
              { name: 'Combined weight', value: formatWeight(result.combinedWeightKg), inline: true },
              { name: 'Additional rod load', value: `${Number(result.additionalRodLoadKg || 0).toFixed(2)} kg`, inline: true },
              { name: 'Estimated sale value', value: money(result.value), inline: true },
              { name: 'Fishing XP', value: `+${result.xp} XP`, inline: true },
              { name: 'Catch inventory', value: `${result.keptCount} retained${result.releasedCount ? ` · ${result.releasedCount} released` : ''}`, inline: true },
            )
            .setFooter({ text: 'Choose “Send all to live-bait bucket” to transfer the entire retained school. The transfer only succeeds if every fish fits your tank and it has enough free capacity.' });
        } else {
          const achievement = getCatchAchievement(result);
          embed = new EmbedBuilder()
            .setColor(result.isServerBest || result.isOverallPersonalBest || result.isSpeciesPersonalBest || result.trophy || result.isUnique || result.isOversized ? 0xe1b12c : 0x299d85)
            .setTitle(getCatchTitle(result))
            .setDescription(`You landed a **${formatLength(result.lengthCm, result.species)}** ${result.species.name}, weighing **${formatWeight(result.weightKg)}**.${achievement ? `\n\n${achievement}` : ''}`)
            .addFields(
              { name: 'Caught on', value: getPresentationLabel(result), inline: true },
              { name: 'Estimated sale value', value: money(result.value), inline: true },
              { name: 'Fishing XP', value: `+${result.xp} XP`, inline: true },
              { name: 'Status', value: 'Stored in your catch inventory', inline: true },
            )
            .setFooter({ text: getPresentationFooter(result, 'Keep the fish in your catch inventory, or transfer eligible live-bait species to your bucket using the buttons.') });
          speciesImage = attachFishImage(embed, result.species);
        }
        break;
      }
      default:
        embed = new EmbedBuilder().setColor(0x64748b).setDescription('The cast ended without a recorded result.');
    }

    const components = result.type === 'catch' && result.presentation.mode === 'sabiki' && result.catchGroupId
      ? [new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`fishcatch:keepall:${userId}:${result.catchGroupId}`)
            .setLabel('Keep all in catch inventory')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId(`fishcatch:transferall:${userId}:${result.catchGroupId}`)
            .setLabel('Send all retained to live-bait bucket')
            .setStyle(ButtonStyle.Success),
        )]
      : result.type === 'catch' && result.catchId && isLiveBaitEligible(result.species, result.lengthCm)
        ? [new ActionRowBuilder().addComponents(
            new ButtonBuilder()
              .setCustomId(`fishcatch:keep:${userId}:${result.catchId}`)
              .setLabel('Keep catch')
              .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
              .setCustomId(`fishcatch:transfer:${userId}:${result.catchId}`)
              .setLabel('Transfer to live bait')
              .setStyle(ButtonStyle.Success),
          )]
        : [];
    return interaction.editReply({ embeds: [embed], components, files: speciesImage ? [speciesImage] : [] });
  },

  resolveLiveBaitPresentation,

  async handleCatchChoice(interaction, services) {
    const groupMatch = /^fishcatch:(keepall|transferall):(\d+):(\d+)$/.exec(interaction.customId || '');
    if (groupMatch) {
      const [, action, ownerId, catchGroupId] = groupMatch;
      if (interaction.user.id !== ownerId) {
        return interaction.reply({ content: 'Only the player who caught this Sabiki school can choose what to do with it.', ephemeral: true });
      }
      if (action === 'keepall') {
        const kept = services.fishing.keepCatchGroup(interaction.guildId || 'dm', interaction.user.id, catchGroupId);
        if (!kept.ok) return interaction.reply({ content: kept.reason, ephemeral: true });
        const embed = interaction.message.embeds[0]
          ? EmbedBuilder.from(interaction.message.embeds[0])
          : new EmbedBuilder().setTitle('Sabiki school kept');
        embed.addFields({ name: 'Your choice', value: `All ${kept.count} retained fish have been left in your catch inventory. You can sell them later with /sell.` });
        return interaction.update({ embeds: [embed], components: [] });
      }

      const transferred = services.fishing.transferCatchGroupToLiveBait(interaction.guildId || 'dm', interaction.user.id, catchGroupId);
      if (!transferred.ok) return interaction.reply({ content: transferred.reason, ephemeral: true });
      const fishLines = transferred.fish.map((entry) => `${entry.emoji} **${entry.name}** · ${entry.lengthCm.toFixed(1)} cm · ${entry.weightKg.toFixed(2)} kg`);
      const embed = interaction.message.embeds[0]
        ? EmbedBuilder.from(interaction.message.embeds[0])
        : new EmbedBuilder().setTitle('Sabiki school transferred');
      embed.addFields({
        name: 'All fish transferred to live-bait bucket',
        value: `${fishLines.join('\n')}\n\nStorage: ${transferred.usedUnits}/${transferred.capacityUnits} units · ${transferred.fishCount} fish stored`,
      });
      return interaction.update({ embeds: [embed], components: [] });
    }

    const match = /^fishcatch:(keep|transfer):(\d+):(\d+)$/.exec(interaction.customId || '');
    if (!match) return interaction.reply({ content: 'This catch action is no longer valid.', ephemeral: true });
    const [, action, ownerId, catchId] = match;
    if (interaction.user.id !== ownerId) {
      return interaction.reply({ content: 'Only the player who caught this fish can choose what to do with it.', ephemeral: true });
    }

    if (action === 'keep') {
      const kept = services.fishing.keepCatch(interaction.guildId || 'dm', interaction.user.id, catchId);
      if (!kept.ok) return interaction.reply({ content: kept.reason, ephemeral: true });
      const embed = interaction.message.embeds[0]
        ? EmbedBuilder.from(interaction.message.embeds[0])
        : new EmbedBuilder().setTitle('Catch kept');
      keepAttachedFishImage(embed, interaction.message);
      embed.addFields({ name: 'Your choice', value: 'Kept in your catch inventory. It can be sold later with `/sell`.' });
      return interaction.update({ embeds: [embed], components: [] });
    }

    const transferred = services.fishing.transferCatchToLiveBait(interaction.guildId || 'dm', interaction.user.id, catchId);
    if (!transferred.ok) return interaction.reply({ content: transferred.reason, ephemeral: true });
    const embed = interaction.message.embeds[0]
      ? EmbedBuilder.from(interaction.message.embeds[0])
      : new EmbedBuilder().setTitle('Live bait transferred');
    keepAttachedFishImage(embed, interaction.message);
    embed.addFields({
      name: 'Transferred to live-bait bucket',
      value: `**${transferred.fishName}** · ${transferred.lengthCm.toFixed(0)} cm · ${transferred.weightKg.toFixed(2)} kg
Storage used: ${transferred.usedUnits}/${transferred.capacityUnits} units (${transferred.fishCount} fish stored)`,
    });
    return interaction.update({ embeds: [embed], components: [] });
  },
};

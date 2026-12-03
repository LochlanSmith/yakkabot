const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { liveBaitStorageUnits } = require('../utils/liveBait');

function rodSpecs(item) {
  if (!item) return '❌ None';
  if (item.system === 'handline') return `${item.name}\n${item.minLineKg.toFixed(1)}–${item.maxLineKg.toFixed(1)} kg line rating · Handline outfit`;
  const lineText = item.lineRatingText || `${item.minLineKg.toFixed(1)}–${item.maxLineKg.toFixed(1)} kg line`;
  const lureText = item.system === 'overhead'
    ? `trolling lures to ${item.maxTrollWeightG || 0} g`
    : item.lureRatingText || `${item.maxLureWeightG} g max lure`;
  const systemText = item.system === 'overhead' ? 'Overhead game rod' : 'Spinning rod';
  const reelRequirement = item.system === 'overhead' && item.minReelDragKg ? ` · reel drag ${item.minReelDragKg} kg minimum` : '';
  return `${item.name}\n${item.lengthCm} cm · ${systemText} · ${lineText} · ${lureText}${reelRequirement}`;
}

module.exports = {
  data: new SlashCommandBuilder().setName('gear').setDescription('View your equipped fishing setup.'),

  async execute(interaction, services) {
    const guildId = interaction.guildId || 'dm';
    const setup = services.players.getLoadout(guildId, interaction.user.id);
    if (!setup) return interaction.reply({ content: 'Use `/start` to create your fishing account.', ephemeral: true });

    const gear = setup.equipment;
    const line = gear.line?.item;
    const lineText = line
      ? `${line.name}\n${gear.line.remainingM.toFixed(0)} m remaining · ${Number(line.breakingStrainKg).toFixed(1)} kg`
      : '❌ No line equipped';
    const active = setup.presentation.item;
    const activeQty = active ? (setup.presentation.mode === 'sabiki'
      ? null
      : setup.presentation.mode === 'livebait'
        ? (setup.presentation.liveBaitCount || 0)
        : services.db.getItemQuantity(guildId, interaction.user.id, active.id)) : 0;
    const liveBait = services.db.getLiveBait(guildId, interaction.user.id);
    const bucket = gear.bucket?.item;
    const usedBaitUnits = liveBait.reduce((sum, entry) => sum + liveBaitStorageUnits(entry.length_cm), 0);
    const rod = gear.rod?.item;
    const reelText = rod?.requiresReel
      ? (gear.reel?.item ? `${gear.reel.item.name}\n${gear.reel.item.system === 'overhead' ? 'Overhead game reel' : 'Spinning reel'} · ${gear.reel.item.maxDragKg} kg maximum drag${gear.reel.item.twoSpeed ? ' · two-speed lever drag' : ''}${gear.reel.item.monoCapacityKg ? `\nMono capacity: ${gear.reel.item.monoCapacityKg} kg / ${gear.reel.item.monoCapacityM} m` : gear.reel.item.monoLineDiameterMm ? `\nMono capacity: ${gear.reel.item.monoLineDiameterMm.toFixed(2)} mm / ${gear.reel.item.monoCapacityM} m` : ''}` : '❌ Required')
      : rod?.bundledReelSize ? `Built-in size ${rod.bundledReelSize} reel\n${rod.bundledReelMaxDragKg} kg maximum drag`
        : 'Not used with handline';
    const fields = [
      { name: 'Rod / handline', value: rodSpecs(gear.rod?.item), inline: true },
      { name: 'Reel', value: reelText, inline: true },
      { name: 'Line', value: lineText, inline: true },
      { name: 'Leader', value: gear.leader?.item ? `${gear.leader.item.name}\n${Number(gear.leader.item.breakingStrainKg).toFixed(1)} kg · ${gear.leader.item.leaderType}` : 'None equipped', inline: true },
      { name: 'Rig', value: gear.rig?.item?.name || '❌ None', inline: true },
      { name: 'Live-bait bucket', value: bucket ? `${bucket.name}\n${liveBait.length} fish · ${usedBaitUnits}/${bucket.capacityUnits || bucket.capacity} storage units used\n${Math.max(0, (bucket.capacityUnits || bucket.capacity) - usedBaitUnits)} units available · used capacity starts at 0 and grows with each fish’s length\nMaximum bait length: ${bucket.maxBaitLengthCm || 'unlimited'} cm` : 'None equipped', inline: true },
      { name: `Active ${setup.presentation.mode}`, value: active ? `${active.name}\n${setup.presentation.mode === 'sabiki' ? 'Reusable · catches eligible baitfish' : setup.presentation.mode === 'livebait' ? setup.presentation.liveBaitAuto ? `Automatic category · oldest stored fish first · ${activeQty} fish available` : `${activeQty} selected specimen available` : `${activeQty} available`}` : '❌ None', inline: true },
    ];
    const embed = new EmbedBuilder()
      .setColor(0x2878a8)
      .setTitle(`🎣 ${interaction.user.username}'s fishing setup`)
      .addFields(fields)
      .setFooter({ text: 'Use /equip slot:livebait to activate automatic oldest-first storage mode, or select an individual specimen. Sabiki rigs are reusable.' });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};

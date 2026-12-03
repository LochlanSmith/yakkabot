const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('slowmode').setDescription('Set the current channel slowmode.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addIntegerOption((o) => o.setName('seconds').setDescription('Seconds between messages (0 disables)').setRequired(true).setMinValue(0).setMaxValue(21600)),
  async execute(interaction, services) {
    const seconds = interaction.options.getInteger('seconds');
    await interaction.channel.setRateLimitPerUser(seconds, `Changed by ${interaction.user.tag}`);
    services.db.addModerationLog(interaction.guildId, null, interaction.user.id, 'slowmode', `Slowmode set to ${seconds}s`, `channel=${interaction.channelId}`);
    await postModLog(interaction, services, { action: 'slowmode', reason: `Set channel slowmode to ${seconds} second(s)`, details: `<#${interaction.channelId}>` });
    return interaction.reply({ content: seconds ? `🐢 Slowmode set to **${seconds} seconds**.` : '✅ Slowmode disabled.', ephemeral: true });
  },
};

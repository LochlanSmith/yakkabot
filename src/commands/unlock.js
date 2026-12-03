const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { postModLog } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('unlock').setDescription('Restore the @everyone message permission in a text channel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption((o) => o.setName('channel').setDescription('Channel to unlock (defaults to current)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false)),
  async execute(interaction, services) {
    const channel = interaction.options.getChannel('channel') || interaction.channel;
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: null }, { reason: `Unlocked by ${interaction.user.tag}` });
    services.db.addModerationLog(interaction.guildId, null, interaction.user.id, 'unlock', 'Channel unlocked', `channel=${channel.id}`);
    await postModLog(interaction, services, { action: 'unlock', reason: 'Channel unlocked', details: `<#${channel.id}>` });
    return interaction.reply({ content: `🔓 Unlocked ${channel}.`, ephemeral: true });
  },
};

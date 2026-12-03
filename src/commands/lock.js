const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('lock').setDescription('Prevent @everyone from sending messages in a text channel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addChannelOption((o) => o.setName('channel').setDescription('Channel to lock (defaults to current)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(false))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(500)),
  async execute(interaction, services) {
    const channel = interaction.options.getChannel('channel') || interaction.channel;
    const reason = reasonOrDefault(interaction.options.getString('reason'), 'Channel locked by moderator');
    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { SendMessages: false }, { reason });
    services.db.addModerationLog(interaction.guildId, null, interaction.user.id, 'lock', reason, `channel=${channel.id}`);
    await postModLog(interaction, services, { action: 'lock', reason, details: `<#${channel.id}>` });
    return interaction.reply({ content: `🔒 Locked ${channel}.`, ephemeral: true });
  },
};

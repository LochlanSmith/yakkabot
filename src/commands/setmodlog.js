const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('setmodlog').setDescription('Choose the channel used for moderation logs.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((o) => o.setName('channel').setDescription('Log channel').addChannelTypes(ChannelType.GuildText).setRequired(true)),
  async execute(interaction, services) {
    const channel = interaction.options.getChannel('channel');
    services.db.setGuildSetting(interaction.guildId, 'mod_log_channel', channel.id);
    return interaction.reply({ content: `✅ Moderation logs will be sent to ${channel}.`, ephemeral: true });
  },
};

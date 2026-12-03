const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('timeout').setDescription('Timeout a member for a specified number of minutes.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member to timeout').setRequired(true))
    .addIntegerOption((o) => o.setName('minutes').setDescription('Duration in minutes (1–40320)').setRequired(true).setMinValue(1).setMaxValue(40320))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(900)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const minutes = interaction.options.getInteger('minutes');
    const reason = reasonOrDefault(interaction.options.getString('reason'));
    if (!member) return interaction.reply({ content: 'That member is no longer in this server.', ephemeral: true });
    if (!member.moderatable) return interaction.reply({ content: 'I cannot timeout that member. Check my role hierarchy and permissions.', ephemeral: true });
    await member.timeout(minutes * 60_000, reason);
    services.db.addModerationLog(interaction.guildId, user.id, interaction.user.id, 'timeout', reason, `minutes=${minutes}`);
    await postModLog(interaction, services, { action: 'timeout', targetId: user.id, reason, details: `${minutes} minutes` });
    return interaction.reply({ content: `⏱️ Timed out ${user} for **${minutes} minute(s)**.`, ephemeral: true });
  },
};

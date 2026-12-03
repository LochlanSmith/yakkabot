const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('ban').setDescription('Ban a member from this server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member to ban').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(900))
    .addIntegerOption((o) => o.setName('delete_message_days').setDescription('Delete recent messages (0–7 days)').setRequired(false).setMinValue(0).setMaxValue(7)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const reason = reasonOrDefault(interaction.options.getString('reason'));
    if (member && !member.bannable) return interaction.reply({ content: 'I cannot ban that member. Check role hierarchy.', ephemeral: true });
    const days = interaction.options.getInteger('delete_message_days') || 0;
    await interaction.guild.members.ban(user.id, { reason, deleteMessageSeconds: days * 86400 });
    services.db.addModerationLog(interaction.guildId, user.id, interaction.user.id, 'ban', reason, `delete_message_days=${days}`);
    await postModLog(interaction, services, { action: 'ban', targetId: user.id, reason, details: `Deleted messages from last ${days} day(s)` });
    return interaction.reply({ content: `🔨 Banned **${user.tag}**.`, ephemeral: true });
  },
};

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('kick').setDescription('Kick a member from this server.')
    .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member to kick').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(900)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const reason = reasonOrDefault(interaction.options.getString('reason'));
    if (!member) return interaction.reply({ content: 'That member is not in this server.', ephemeral: true });
    if (!member.kickable) return interaction.reply({ content: 'I cannot kick that member. Check role hierarchy.', ephemeral: true });
    await member.kick(reason);
    services.db.addModerationLog(interaction.guildId, user.id, interaction.user.id, 'kick', reason);
    await postModLog(interaction, services, { action: 'kick', targetId: user.id, reason });
    return interaction.reply({ content: `👢 Kicked **${user.tag}**.`, ephemeral: true });
  },
};

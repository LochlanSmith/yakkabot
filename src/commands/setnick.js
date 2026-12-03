const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('setnick').setDescription('Change a member’s server nickname.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
    .addUserOption((o) => o.setName('member').setDescription('Member to rename').setRequired(true))
    .addStringOption((o) => o.setName('nickname').setDescription('New nickname').setRequired(true).setMaxLength(32))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(500)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const nickname = interaction.options.getString('nickname');
    const reason = reasonOrDefault(interaction.options.getString('reason'));
    if (!member) return interaction.reply({ content: 'Member not found in this server.', ephemeral: true });
    if (!member.manageable) return interaction.reply({ content: 'I cannot change that member’s nickname due to role hierarchy.', ephemeral: true });
    await member.setNickname(nickname, reason);
    services.db.addModerationLog(interaction.guildId, user.id, interaction.user.id, 'setnick', reason, `nickname=${nickname}`);
    await postModLog(interaction, services, { action: 'setnick', targetId: user.id, reason, details: `New nickname: ${nickname}` });
    return interaction.reply({ content: `✅ Updated ${user}’s nickname to **${nickname}**.`, ephemeral: true });
  },
};

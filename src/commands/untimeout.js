const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('untimeout').setDescription('Remove a member’s timeout.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member to untimeout').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(900)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const member = await interaction.guild.members.fetch(user.id).catch(() => null);
    const reason = reasonOrDefault(interaction.options.getString('reason'), 'Timeout removed');
    if (!member) return interaction.reply({ content: 'That member is no longer in this server.', ephemeral: true });
    await member.timeout(null, reason);
    services.db.addModerationLog(interaction.guildId, user.id, interaction.user.id, 'untimeout', reason);
    await postModLog(interaction, services, { action: 'untimeout', targetId: user.id, reason });
    return interaction.reply({ content: `✅ Removed ${user}’s timeout.`, ephemeral: true });
  },
};

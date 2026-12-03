const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('unban').setDescription('Unban a user by Discord ID.')
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
    .addStringOption((o) => o.setName('user_id').setDescription('Discord user ID').setRequired(true).setMinLength(17).setMaxLength(20))
    .addStringOption((o) => o.setName('reason').setDescription('Reason').setRequired(false).setMaxLength(900)),
  async execute(interaction, services) {
    const id = interaction.options.getString('user_id');
    const reason = reasonOrDefault(interaction.options.getString('reason'), 'Ban removed');
    if (!/^\d{17,20}$/.test(id)) return interaction.reply({ content: 'Enter a valid Discord user ID.', ephemeral: true });
    await interaction.guild.members.unban(id, reason);
    services.db.addModerationLog(interaction.guildId, id, interaction.user.id, 'unban', reason);
    await postModLog(interaction, services, { action: 'unban', targetId: id, reason });
    return interaction.reply({ content: `✅ Unbanned <@${id}>.`, ephemeral: true });
  },
};

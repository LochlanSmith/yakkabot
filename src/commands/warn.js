const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog, reasonOrDefault } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('warn').setDescription('Issue a recorded warning to a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member to warn').setRequired(true))
    .addStringOption((o) => o.setName('reason').setDescription('Reason for the warning').setRequired(true).setMaxLength(900)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const reason = reasonOrDefault(interaction.options.getString('reason'));
    if (user.bot) return interaction.reply({ content: 'Bots cannot receive warnings.', ephemeral: true });
    const id = services.db.addWarning(interaction.guildId, user.id, interaction.user.id, reason);
    const count = services.db.getWarnings(interaction.guildId, user.id, 1000).length;
    await user.send(`You have received a warning in **${interaction.guild.name}**.\nReason: ${reason}`).catch(() => null);
    await postModLog(interaction, services, { action: 'warn', targetId: user.id, reason, details: `Warning #${id}; active warnings: ${count}` });
    return interaction.reply({ content: `⚠️ Warned ${user}. Warning #${id}. They now have **${count}** active warning(s).`, ephemeral: true });
  },
};

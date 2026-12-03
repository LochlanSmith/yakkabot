const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('clearwarnings').setDescription('Clear all active warnings for a member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member whose warnings to clear').setRequired(true)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const count = services.db.clearWarnings(interaction.guildId, user.id, interaction.user.id);
    await postModLog(interaction, services, { action: 'clear-warnings', targetId: user.id, reason: 'Active warnings cleared', details: `${count} warning(s) cleared` });
    return interaction.reply({ content: `Cleared **${count}** active warning(s) for ${user}.`, ephemeral: true });
  },
};

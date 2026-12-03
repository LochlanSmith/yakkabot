const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('modlogs').setDescription('View recent moderation actions.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Filter to one member').setRequired(false)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const rows = services.db.getModerationLogs(interaction.guildId, user?.id || null, 15);
    const lines = rows.map((row) => `**${row.action.toUpperCase()}** · ${row.target_id ? `<@${row.target_id}>` : 'Server/channel'}\n${row.reason.slice(0, 160)} · <t:${Math.floor(new Date(row.created_at + ' UTC').getTime() / 1000)}:R> · Mod <@${row.moderator_id}>`);
    const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(user ? `Moderation log · ${user.tag}` : 'Recent moderation log')
      .setDescription(lines.join('\n\n').slice(0, 4000) || 'No moderation actions recorded.');
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};

const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('warnings').setDescription('View a member’s active warnings.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addUserOption((o) => o.setName('member').setDescription('Member to inspect').setRequired(true)),
  async execute(interaction, services) {
    const user = interaction.options.getUser('member');
    const rows = services.db.getWarnings(interaction.guildId, user.id, 10);
    const embed = new EmbedBuilder().setColor(0xe0a13a).setTitle(`Warnings · ${user.tag}`)
      .setDescription(rows.length ? rows.map((row) => `**#${row.id}** · <t:${Math.floor(new Date(row.created_at + ' UTC').getTime() / 1000)}:R>\n${row.reason.slice(0, 250)}\nModerator: <@${row.moderator_id}>`).join('\n\n') : 'No active warnings.')
      .setFooter({ text: `${rows.length} active warning(s), showing up to 10` });
    return interaction.reply({ embeds: [embed], ephemeral: true });
  },
};

const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { postModLog } = require('../utils/moderation');
module.exports = {
  data: new SlashCommandBuilder().setName('purge').setDescription('Bulk-delete recent messages, optionally from one member.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages)
    .addIntegerOption((o) => o.setName('amount').setDescription('Number of messages to delete (2–100)').setRequired(true).setMinValue(2).setMaxValue(100))
    .addUserOption((o) => o.setName('member').setDescription('Only delete messages by this member').setRequired(false)),
  async execute(interaction, services) {
    const amount = interaction.options.getInteger('amount');
    const user = interaction.options.getUser('member');
    await interaction.deferReply({ ephemeral: true });
    const fetched = await interaction.channel.messages.fetch({ limit: 100 });
    const candidates = [...fetched.values()].filter((message) => !user || message.author.id === user.id).slice(0, amount);
    if (!candidates.length) return interaction.editReply('No matching recent messages were found.');
    const deleted = await interaction.channel.bulkDelete(candidates, true);
    services.db.addModerationLog(interaction.guildId, user?.id || null, interaction.user.id, 'purge', 'Bulk message deletion', `requested=${amount}; deleted=${deleted.size}`);
    await postModLog(interaction, services, { action: 'purge', targetId: user?.id || null, reason: 'Bulk message deletion', details: `${deleted.size} message(s) deleted in <#${interaction.channelId}>` });
    return interaction.editReply(`🧹 Deleted **${deleted.size}** message(s). Discord does not bulk-delete messages older than 14 days.`);
  },
};

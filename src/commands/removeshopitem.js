const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('removeshopitem').setDescription('Admin: remove a custom item from the shop.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addIntegerOption((o) => o.setName('id').setDescription('Shop item ID from /addshopitem').setRequired(true).setMinValue(1)),
  async execute(interaction, services) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'You need Manage Server permission.', ephemeral: true });
    const id = interaction.options.getInteger('id');
    const removed = services.db.removeCustomShopItem(interaction.guildId, id);
    return interaction.reply({ content: removed ? `✅ Removed custom shop item #${id}. Existing copies in player inventories are unchanged.` : `No active custom shop item found with ID #${id}.`, ephemeral: true });
  },
};

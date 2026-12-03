const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder().setName('addshopitem').setDescription('Admin: add a custom item to this server’s shop.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((o) => o.setName('name').setDescription('Item name').setRequired(true).setMaxLength(80))
    .addIntegerOption((o) => o.setName('price').setDescription('Price in server currency').setRequired(true).setMinValue(0).setMaxValue(1000000000))
    .addStringOption((o) => o.setName('description').setDescription('What the item is for').setRequired(false).setMaxLength(500))
    .addIntegerOption((o) => o.setName('stock').setDescription('Available stock (omit for unlimited)').setRequired(false).setMinValue(0).setMaxValue(1000000)),
  async execute(interaction, services) {
    if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return interaction.reply({ content: 'You need Manage Server permission.', ephemeral: true });
    const item = services.db.addCustomShopItem(interaction.guildId, interaction.user.id, {
      name: interaction.options.getString('name'),
      price: interaction.options.getInteger('price'),
      description: interaction.options.getString('description') || '',
      stock: interaction.options.getInteger('stock'),
    });
    return interaction.reply({ content: `✅ Added **${item.name}** to this server’s shop.\n**Shop ID:** ${item.id}\n**Price:** $${item.price.toLocaleString('en-AU')}\n**Stock:** ${item.stock === null ? 'Unlimited' : item.stock}\nPlayers can select it with /buy item autocomplete.`, ephemeral: true });
  },
};

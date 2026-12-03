
const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('resetstatus')
    .setDescription('Reset an activity lock (Fishing/Gambling)')
    .addUserOption(option =>
      option
        .setName('target')
        .setDescription('Player to reset (defaults to yourself)')
        .setRequired(false)
    ),

  async execute(interaction, services) {
    const targetUser = interaction.options.getUser('target') || interaction.user;
    const guildId = interaction.guildId;

    if (!guildId) {
      return interaction.reply({
        content: 'This command can only be used inside a server.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const isSelf = targetUser.id === interaction.user.id;

    // Only administrators can reset another player's status.
    if (!isSelf && !interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) {
      return interaction.reply({
        content: 'You need Administrator permissions to reset another player.',
        flags: MessageFlags.Ephemeral,
      });
    }

    const player = services.db.getPlayer(guildId, targetUser.id);

    if (!player) {
      return interaction.reply({
        content: 'That player does not have a fishing account.',
        flags: MessageFlags.Ephemeral,
      });
    }

    services.db.setBusy(guildId, targetUser.id, false);

    await interaction.reply({
      content: `🔓 ${isSelf ? 'Your' : `**${targetUser.username}'s**`} activity status has been reset to **Free**.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};

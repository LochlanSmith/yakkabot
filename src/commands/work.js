
const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const db = require('../database.js');

const COOLDOWN = 30 * 60 * 1000;
const MIN_PAY = 10;
const MAX_PAY = 60;

// Tracks work cooldowns by server and player.
const cooldowns = new Map();

const jobs = [
  'You helped clean and prepare fishing boats at the marina.',
  'You spent the morning collecting bait along the shoreline.',
  'You helped unload supplies from a fishing boat.',
  'You repaired some damaged fishing nets at the harbour.',
  'You cleaned fish bins at the local fish co-op.',
  'You helped a local tackle shop organise its stock.',
  'You spent a few hours cleaning up the beach.',
  'You helped maintain the local boat ramp.',
  'You assisted a local fisherman with preparing his gear.',
  'You helped sort and pack fishing supplies.'
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('work')
    .setDescription('Take on a casual coastal job to earn some money.'),

  async execute(interaction) {
    const userId = interaction.user.id;
    const guildId = interaction.guildId;
    const username = interaction.user.username;

    if (!guildId) {
      return interaction.reply({
        content: 'This command can only be used in a server.',
        ephemeral: true
      });
    }

    // Ensure the player has started their fishing account.
    if (!db.playerExists(userId, guildId)) {
      return interaction.reply({
        content: 'You need to create your fishing account first using `/start`.',
        ephemeral: true
      });
    }

    const cooldownKey = `${guildId}:${userId}`;
    const now = Date.now();
    const lastWorked = cooldowns.get(cooldownKey) || 0;
    const remaining = COOLDOWN - (now - lastWorked);

    if (remaining > 0) {
      const minutes = Math.floor(remaining / 60000);
      const seconds = Math.ceil((remaining % 60000) / 1000);

      return interaction.reply({
        content: `You've already worked recently! You can work again in **${minutes}m ${seconds}s**.`,
        ephemeral: true
      });
    }

    const payout = Math.floor(
      Math.random() * (MAX_PAY - MIN_PAY + 1)
    ) + MIN_PAY;

    const job = jobs[Math.floor(Math.random() * jobs.length)];

    try {
      // Credit the payout through the existing economy.
      db.addBalance(userId, guildId, payout);

      const newBalance = db.getBalance(userId, guildId);

      // Start cooldown only after a successful payout.
      cooldowns.set(cooldownKey, now);

      const embed = new EmbedBuilder()
        .setColor('#2ecc71')
        .setTitle('💼 Casual Work')
        .setDescription(job)
        .addFields(
          {
            name: 'Money earned',
            value: `**+$${payout}**`,
            inline: true
          },
          {
            name: 'New balance',
            value: `**$${newBalance.toLocaleString()}**`,
            inline: true
          },
          {
            name: 'Next shift',
            value: '**30 minutes**',
            inline: true
          }
        )
        .setFooter({
          text: `Completed by ${username}`
        })
        .setTimestamp();

      return interaction.reply({ embeds: [embed] });

    } catch (error) {
      console.error('Work command error:', error);

      return interaction.reply({
        content: 'Something went wrong while processing your payment. Please try again later.',
        ephemeral: true
      });
    }
  }
};

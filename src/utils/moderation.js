const { EmbedBuilder } = require('discord.js');

async function postModLog(interaction, services, { action, targetId = null, reason = 'No reason provided', details = '' }) {
  const channelId = services.db.getGuildSetting(interaction.guildId, 'mod_log_channel');
  if (!channelId) return;
  const channel = await interaction.guild.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`Moderation: ${action}`)
    .addFields(
      { name: 'Moderator', value: `<@${interaction.user.id}>`, inline: true },
      { name: 'Target', value: targetId ? `<@${targetId}>` : 'Channel / server', inline: true },
      { name: 'Reason', value: String(reason).slice(0, 1024), inline: false },
    )
    .setTimestamp();
  if (details) embed.addFields({ name: 'Details', value: String(details).slice(0, 1024) });
  await channel.send({ embeds: [embed], allowedMentions: { parse: [] } }).catch(() => null);
}

function reasonOrDefault(value, fallback = 'No reason provided') {
  return String(value || fallback).trim().slice(0, 900) || fallback;
}

module.exports = { postModLog, reasonOrDefault };

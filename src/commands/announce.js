const { SlashCommandBuilder, PermissionFlagsBits, ChannelType, EmbedBuilder } = require('discord.js');
module.exports = {
  data: new SlashCommandBuilder().setName('announce').setDescription('Post a formatted announcement in a channel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addChannelOption((o) => o.setName('channel').setDescription('Where to post').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true))
    .addStringOption((o) => o.setName('title').setDescription('Announcement title').setRequired(true).setMaxLength(200))
    .addStringOption((o) => o.setName('message').setDescription('Announcement text').setRequired(true).setMaxLength(3000)),
  async execute(interaction) {
    const channel = interaction.options.getChannel('channel');
    const title = interaction.options.getString('title');
    const message = interaction.options.getString('message');
    const embed = new EmbedBuilder().setColor(0x5865f2).setTitle(title).setDescription(message)
      .setFooter({ text: `Posted by ${interaction.user.tag}` }).setTimestamp();
    await channel.send({ embeds: [embed], allowedMentions: { parse: [] } });
    return interaction.reply({ content: `📢 Announcement posted in ${channel}.`, ephemeral: true });
  },
};

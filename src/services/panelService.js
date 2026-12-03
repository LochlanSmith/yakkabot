const crypto = require('node:crypto');
const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, MessageFlags,
} = require('discord.js');

const styleMap = {
  Primary: ButtonStyle.Primary,
  Secondary: ButtonStyle.Secondary,
  Success: ButtonStyle.Success,
  Danger: ButtonStyle.Danger,
};

class PanelService {
  constructor(db) { this.db = db; }

  async publish(interaction, options) {
    const { title, description = '', imageUrl = null, embedColor = '#2B2D31', buttons, singleSelect = false, perRow = 5 } = options;
    if (!Array.isArray(buttons) || buttons.length < 1 || buttons.length > 25) {
      throw new Error('A panel needs between 1 and 25 buttons.');
    }
    const panelId = crypto.randomUUID();
    const rows = [];
    let row = new ActionRowBuilder();
    const storedButtons = [];

    buttons.forEach((definition, index) => {
      if (index > 0 && index % perRow === 0) {
        rows.push(row);
        row = new ActionRowBuilder();
      }
      const style = definition.style || 'Primary';
      const button = new ButtonBuilder().setLabel(String(definition.label).slice(0, 80));
      if (definition.actionType === 'url') {
        button.setStyle(ButtonStyle.Link).setURL(definition.actionValue);
      } else {
        const customId = `pb:${crypto.randomBytes(10).toString('hex')}`;
        button.setStyle(styleMap[style] || ButtonStyle.Primary).setCustomId(customId);
        storedButtons.push({
          customId, label: definition.label, actionType: definition.actionType,
          actionValue: definition.actionValue, style, rowIndex: Math.floor(index / perRow),
        });
      }
      if (definition.emoji) button.setEmoji(definition.emoji);
      row.addComponents(button);
    });
    if (row.components.length) rows.push(row);

    const embed = new EmbedBuilder()
      .setColor(embedColor)
      .setTitle(String(title).slice(0, 256))
      .setDescription(String(description || 'Choose an option below.').slice(0, 4000))
      .setFooter({ text: 'Interactive server panel' });
    if (imageUrl) embed.setImage(imageUrl);

    const message = await interaction.channel.send({ embeds: [embed], components: rows });
    try {
      this.db.saveButtonPanel({
        id: panelId, guildId: interaction.guildId, channelId: interaction.channelId,
        messageId: message.id, title, description, singleSelect,
        createdBy: interaction.user.id,
      }, storedButtons);
    } catch (error) {
      await message.delete().catch(() => null);
      throw error;
    }
    return { message, panelId, count: buttons.length };
  }

  async handleButton(interaction) {
    const button = this.db.getPanelButton(interaction.customId);
    if (!button || button.guildId !== interaction.guildId) {
      return interaction.reply({ content: 'This panel is no longer configured.', flags: MessageFlags.Ephemeral });
    }

    if (button.action_type === 'message') {
      return interaction.reply({ content: button.action_value.slice(0, 1900), flags: MessageFlags.Ephemeral });
    }

    if (button.action_type !== 'role') {
      return interaction.reply({ content: 'This panel action is not supported.', flags: MessageFlags.Ephemeral });
    }

    const role = await interaction.guild.roles.fetch(button.action_value).catch(() => null);
    if (!role || role.managed || role.id === interaction.guild.id) {
      return interaction.reply({ content: 'That role no longer exists or cannot be assigned.', flags: MessageFlags.Ephemeral });
    }
    const botMember = await interaction.guild.members.fetchMe();
    if (botMember.roles.highest.position <= role.position) {
      return interaction.reply({ content: `I cannot manage **${role.name}**. Move my bot role above it.`, flags: MessageFlags.Ephemeral });
    }
    const member = await interaction.guild.members.fetch(interaction.user.id);

    if (member.roles.cache.has(role.id)) {
      await member.roles.remove(role, `Self-service role panel ${button.panelId}`);
      return interaction.reply({ content: `Removed **${role.name}**.`, flags: MessageFlags.Ephemeral });
    }

    if (button.singleSelect) {
      const panelRoles = this.db.getPanelButtons(button.panelId)
        .filter((entry) => entry.action_type === 'role')
        .map((entry) => entry.action_value)
        .filter((roleId) => member.roles.cache.has(roleId) && roleId !== role.id);
      if (panelRoles.length) await member.roles.remove(panelRoles, `Single-select role panel ${button.panelId}`);
    }
    await member.roles.add(role, `Self-service role panel ${button.panelId}`);
    return interaction.reply({ content: `Added **${role.name}**.`, flags: MessageFlags.Ephemeral });
  }

  async handleBuilderModal(interaction) {
    const [, , buttonColor = 'Primary', embedColor = '#2B2D31', singleSelectFlag = '0'] = interaction.customId.split(':');
    const title = interaction.fields.getTextInputValue('panel_title').trim();
    const description = interaction.fields.getTextInputValue('panel_description').trim();
    const imageUrl = interaction.fields.getTextInputValue('panel_image').trim() || null;
    if (imageUrl) {
      let parsedImage;
      try { parsedImage = new URL(imageUrl); } catch { /* invalid */ }
      if (!parsedImage || !['https:', 'http:'].includes(parsedImage.protocol)) {
        return interaction.reply({ content: 'The banner URL must begin with http:// or https://.', flags: MessageFlags.Ephemeral });
      }
    }
    const definitions = interaction.fields.getTextInputValue('panel_buttons').split('\n').map((line) => line.trim()).filter(Boolean);
    if (definitions.length < 1 || definitions.length > 25) {
      return interaction.reply({ content: 'Enter between 1 and 25 button lines.', flags: MessageFlags.Ephemeral });
    }

    const resolved = [];
    const failed = [];
    for (const [index, line] of definitions.entries()) {
      const [rawLabel, rawAction, ...rest] = line.split('|').map((part) => part.trim());
      const value = rest[0] || '';
      const style = rest[1] || buttonColor;
      if (!rawLabel || !rawAction || !value) {
        failed.push(`Line ${index + 1}: use Label | role/message/url | value | optional style`);
        continue;
      }
      if (!['role', 'message', 'url'].includes(rawAction.toLowerCase())) {
        failed.push(`Line ${index + 1}: action must be role, message or url`);
        continue;
      }
      if (!styleMap[style]) {
        failed.push(`Line ${index + 1}: style must be Primary, Secondary, Success or Danger`);
        continue;
      }
      if (rawAction.toLowerCase() === 'url') {
        let parsed;
        try { parsed = new URL(value); } catch { /* invalid */ }
        if (!parsed || !['https:', 'http:'].includes(parsed.protocol)) {
          failed.push(`Line ${index + 1}: URL must begin with http:// or https://`);
          continue;
        }
        resolved.push({ label: rawLabel, actionType: 'url', actionValue: value, style: 'Link' });
      } else if (rawAction.toLowerCase() === 'message') {
        resolved.push({ label: rawLabel, actionType: 'message', actionValue: value, style });
      } else {
        const clean = value.replace(/[<@&>]/g, '');
        let role = interaction.guild.roles.cache.get(clean)
          || interaction.guild.roles.cache.find((candidate) => candidate.name.toLowerCase() === value.toLowerCase());
        if (!role && !/^\d{17,20}$/.test(clean)) {
          try {
            role = await interaction.guild.roles.create({ name: value.slice(0, 100), reason: `Created by button builder: ${interaction.user.tag}` });
          } catch (error) {
            failed.push(`Line ${index + 1}: could not create role "${value}" (${error.message})`);
            continue;
          }
        }
        if (!role) role = await interaction.guild.roles.fetch(clean).catch(() => null);
        if (!role || role.managed || role.id === interaction.guild.id) {
          failed.push(`Line ${index + 1}: role "${value}" could not be resolved`);
          continue;
        }
        const botMember = await interaction.guild.members.fetchMe();
        if (botMember.roles.highest.position <= role.position) {
          failed.push(`Line ${index + 1}: bot role must be above "${role.name}"`);
          continue;
        }
        resolved.push({ label: rawLabel, actionType: 'role', actionValue: role.id, style });
      }
    }
    if (!resolved.length) {
      return interaction.reply({ content: `No valid buttons were created.\n${failed.slice(0, 8).join('\n')}`, flags: MessageFlags.Ephemeral });
    }

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const published = await this.publish(interaction, {
      title, description, embedColor, buttons: resolved,
      singleSelect: singleSelectFlag === '1', perRow: 5, imageUrl,
    });
    const warning = failed.length ? `\n\nSkipped ${failed.length} line(s):\n${failed.slice(0, 6).join('\n')}` : '';
    return interaction.editReply({ content: `Created your button panel with **${published.count}** button(s).${warning}` });
  }
}

module.exports = PanelService;

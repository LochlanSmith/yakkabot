const {
  SlashCommandBuilder, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder,
  PermissionFlagsBits,
} = require('discord.js');

const buttonColors = [
  { name: 'Blue / Primary', value: 'Primary' },
  { name: 'Green / Success', value: 'Success' },
  { name: 'Grey / Secondary', value: 'Secondary' },
  { name: 'Red / Danger', value: 'Danger' },
];
const embedColors = [
  { name: 'Dark Charcoal', value: '#2B2D31' },
  { name: 'Blurple', value: '#5865F2' },
  { name: 'Emerald', value: '#57F287' },
  { name: 'Gold', value: '#FEE75C' },
  { name: 'Crimson', value: '#ED4245' },
  { name: 'Pink', value: '#EB459E' },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('buttonbuilder')
    .setDescription('Build a custom interactive button panel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addStringOption((option) => option.setName('button_color').setDescription('Default button style')
      .addChoices(...buttonColors).setRequired(false))
    .addStringOption((option) => option.setName('embed_color').setDescription('Embed accent colour')
      .addChoices(...embedColors).setRequired(false))
    .addBooleanOption((option) => option.setName('single_select').setDescription('Role buttons allow one selected role at a time').setRequired(false)),

  async execute(interaction) {
    const buttonColor = interaction.options.getString('button_color') || 'Primary';
    const embedColor = interaction.options.getString('embed_color') || '#2B2D31';
    const singleSelect = interaction.options.getBoolean('single_select') ?? false;

    const modal = new ModalBuilder()
      .setCustomId(`buttonbuilder:modal:${buttonColor}:${embedColor}:${singleSelect ? 1 : 0}`)
      .setTitle('Create a button panel');

    const title = new TextInputBuilder()
      .setCustomId('panel_title').setLabel('Panel title')
      .setStyle(TextInputStyle.Short).setMaxLength(120).setRequired(true)
      .setPlaceholder('Select your roles');
    const description = new TextInputBuilder()
      .setCustomId('panel_description').setLabel('Panel description')
      .setStyle(TextInputStyle.Paragraph).setMaxLength(1000).setRequired(false)
      .setPlaceholder('Choose the options you want below.');
    const buttons = new TextInputBuilder()
      .setCustomId('panel_buttons').setLabel('Buttons: one per line')
      .setStyle(TextInputStyle.Paragraph).setMaxLength(4000).setRequired(true)
      .setPlaceholder('Red | role | Red\nRules | message | Please read #rules\nWebsite | url | https://example.com');
    const image = new TextInputBuilder()
      .setCustomId('panel_image').setLabel('Optional banner image URL')
      .setStyle(TextInputStyle.Short).setMaxLength(500).setRequired(false)
      .setPlaceholder('https://...');

    modal.addComponents(
      new ActionRowBuilder().addComponents(title),
      new ActionRowBuilder().addComponents(description),
      new ActionRowBuilder().addComponents(buttons),
      new ActionRowBuilder().addComponents(image),
    );
    return interaction.showModal(modal);
  },
};

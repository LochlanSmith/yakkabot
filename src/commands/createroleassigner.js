const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const styleNames = ['Primary', 'Success', 'Secondary', 'Danger'];
const colorChoices = [
  { name: 'Blue (Primary)', value: 'Primary' },
  { name: 'Green (Success)', value: 'Success' },
  { name: 'Grey (Secondary)', value: 'Secondary' },
  { name: 'Red (Danger)', value: 'Danger' },
];
const embedChoices = [
  { name: 'Dark Charcoal', value: '#2B2D31' },
  { name: 'Blurple', value: '#5865F2' },
  { name: 'Emerald Green', value: '#57F287' },
  { name: 'Golden Yellow', value: '#FEE75C' },
  { name: 'Crimson Red', value: '#ED4245' },
  { name: 'Hot Pink', value: '#EB459E' },
];

module.exports = {
  data: new SlashCommandBuilder()
    .setName('createroleassigner')
    .setDescription('Create an interactive role-assignment panel.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addStringOption((option) => option.setName('title').setDescription('Panel title').setRequired(true).setMaxLength(120))
    .addStringOption((option) => option.setName('roles').setDescription('Comma-separated roles; use Label:Role').setRequired(true).setMaxLength(3000))
    .addStringOption((option) => option.setName('description').setDescription('Panel description').setRequired(false).setMaxLength(1000))
    .addBooleanOption((option) => option.setName('single_select').setDescription('Only allow one selected role').setRequired(false))
    .addStringOption((option) => option.setName('button_color').setDescription('Button style').addChoices(...colorChoices).setRequired(false))
    .addStringOption((option) => option.setName('embed_color').setDescription('Embed accent colour').addChoices(...embedChoices).setRequired(false))
    .addIntegerOption((option) => option.setName('per_row').setDescription('Buttons per row').setMinValue(1).setMaxValue(5).setRequired(false))
    .addStringOption((option) => option.setName('image_url').setDescription('Optional banner image URL').setRequired(false).setMaxLength(500)),

  async execute(interaction, services) {
    await interaction.deferReply({ ephemeral: true });
    const roleInputs = interaction.options.getString('roles').split(',').map((value) => value.trim()).filter(Boolean);
    if (roleInputs.length > 25) return interaction.editReply('Discord panels support a maximum of 25 buttons.');

    const guildRoles = await interaction.guild.roles.fetch();
    const botMember = await interaction.guild.members.fetchMe();
    const valid = [];
    const created = [];
    const failed = [];
    const unassignable = [];

    for (const raw of roleInputs) {
      const divider = raw.indexOf(':');
      const label = divider >= 0 ? raw.slice(0, divider).trim() : raw;
      const query = divider >= 0 ? raw.slice(divider + 1).trim() : raw;
      const clean = query.replace(/[<@&>]/g, '');
      let role = guildRoles.get(clean) || guildRoles.find((entry) => entry.name.toLowerCase() === query.toLowerCase());
      if (!role && !/^\d{17,20}$/.test(clean)) {
        try {
          role = await interaction.guild.roles.create({ name: query.slice(0, 100), reason: `Role panel created by ${interaction.user.tag}` });
          created.push(role.name);
        } catch {
          failed.push(query);
          continue;
        }
      }
      if (!role) role = await interaction.guild.roles.fetch(clean).catch(() => null);
      if (!role || role.managed || role.id === interaction.guild.id) {
        failed.push(query);
        continue;
      }
      if (botMember.roles.highest.position <= role.position) {
        unassignable.push(role.name);
        continue;
      }
      valid.push({ label: (label || role.name).slice(0, 80), actionType: 'role', actionValue: role.id, style: interaction.options.getString('button_color') || 'Primary' });
    }

    if (!valid.length) return interaction.editReply('No assignable roles were found. Check role names and the bot role hierarchy.');
    const imageUrl = interaction.options.getString('image_url');
    if (imageUrl && !/^https?:\/\//i.test(imageUrl)) return interaction.editReply('The image URL must start with http:// or https://.');

    const result = await services.panels.publish(interaction, {
      title: interaction.options.getString('title'),
      description: interaction.options.getString('description') || 'Select a role below to add or remove it.',
      singleSelect: interaction.options.getBoolean('single_select') ?? false,
      embedColor: interaction.options.getString('embed_color') || '#2B2D31',
      imageUrl,
      perRow: interaction.options.getInteger('per_row') || 3,
      buttons: valid,
    });

    const notes = [];
    if (created.length) notes.push(`Created roles: ${created.join(', ')}`);
    if (failed.length) notes.push(`Could not resolve: ${failed.join(', ')}`);
    if (unassignable.length) notes.push(`Move the bot role above: ${unassignable.join(', ')}`);
    const mode = interaction.options.getBoolean('single_select') ? 'Single-select' : 'Multi-select';
    return interaction.editReply(`✅ Created a **${mode}** role panel with **${result.count}** buttons.${notes.length ? `\n${notes.join('\n')}` : ''}`);
  },
};

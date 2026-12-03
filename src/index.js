require('dotenv').config();

const { Client, Events, GatewayIntentBits, MessageFlags } = require('discord.js');
const config = require('./config');
const services = require('./container');
const commands = require('./commands');
const shopCommand = commands.get('shop');
const fishCommand = commands.get('fish');
const recordsCommand = commands.get('records');

if (!config.token || !config.clientId) {
  console.error('Missing DISCORD_TOKEN or DISCORD_CLIENT_ID. Copy .env.example to .env and fill in your bot credentials.');
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Ready: ${readyClient.user.tag}`);
  console.log(`Loaded ${commands.size} slash commands.`);
  console.log(`Database: ${config.databasePath}`);
  console.log(`Regulation profile: ${config.regulationProfile}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  try {
    if (interaction.isModalSubmit() && interaction.customId.startsWith('buttonbuilder:modal:')) {
      await services.panels.handleBuilderModal(interaction);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith('fishcatch:')) {
      await fishCommand.handleCatchChoice(interaction, services);
      return;
    }

    if (interaction.isButton() && interaction.customId.startsWith('pb:')) {
      await services.panels.handleButton(interaction);
      return;
    }

    if ((interaction.isButton() || interaction.isStringSelectMenu()) && interaction.customId.startsWith('shop:')) {
      await shopCommand.handleComponent(interaction, services);
      return;
    }

    if ((interaction.isButton() || interaction.isStringSelectMenu()) && interaction.customId.startsWith('records:')) {
      await recordsCommand.handleComponent(interaction, services);
      return;
    }

    if (interaction.isAutocomplete()) {
      const command = commands.get(interaction.commandName);
      if (command?.autocomplete) {
        await command.autocomplete(interaction, services);
      } else {
        await interaction.respond([]);
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;
    const command = commands.get(interaction.commandName);
    if (!command) return;

    await command.execute(interaction, services);
  } catch (error) {
    // Discord 10062 means the interaction token has expired or was already
    // acknowledged elsewhere. Trying to reply again only creates a second
    // Unknown interaction error, so log it once and stop here.
    if (error?.code === 10062 || error?.rawError?.code === 10062) {
      console.warn(`[Interaction expired] ${interaction.commandName || interaction.customId || 'unknown'} was not acknowledged in time.`);
      return;
    }

    console.error(`Command error (${interaction.commandName || 'unknown'}):`, error);
    const message = 'Something went wrong while running that command. The error has been logged.';
    try {
      if (interaction.deferred) {
        // Replace the deferred/loading response instead of posting a second
        // message. This also works for deferred component updates.
        await interaction.editReply({ content: message, embeds: [], components: [] });
      } else if (interaction.replied) {
        await interaction.followUp({ content: message, flags: MessageFlags.Ephemeral });
      } else {
        await interaction.reply({ content: message, flags: MessageFlags.Ephemeral });
      }
    } catch (replyError) {
      if (replyError?.code === 10062 || replyError?.rawError?.code === 10062) return;
      console.error('Could not send command error response:', replyError);
    }
  }
});

client.on(Events.Error, (error) => console.error('[Discord client error]', error));
process.on('unhandledRejection', (error) => console.error('[Unhandled rejection]', error));

async function shutdown(signal) {
  console.log(`Received ${signal}; shutting down.`);
  client.destroy();
  services.db.close();
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

client.login(config.token);

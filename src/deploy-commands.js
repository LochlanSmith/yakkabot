require('dotenv').config();

const { REST, Routes } = require('discord.js');

const config = require('./config');
const commands = require('./commands');

async function deployCommands() {
  if (!config.token || !config.clientId) {
    throw new Error(
      'DISCORD_TOKEN and DISCORD_CLIENT_ID must be set in .env.'
    );
  }

  const entries = [...commands.entries()];

  const invalid = entries
    .filter(([, command]) =>
      !command?.data ||
      typeof command.data.toJSON !== 'function'
    )
    .map(([name]) => name);

  if (invalid.length) {
    throw new Error(
      `Invalid slash command modules: ${invalid.join(', ')}`
    );
  }

  const body = entries.map(([, command]) =>
    command.data.toJSON()
  );

  const rest = new REST({ version: '10' })
    .setToken(config.token);

  if (config.guildId) {
    await rest.put(
      Routes.applicationGuildCommands(
        config.clientId,
        config.guildId
      ),
      { body }
    );

    console.log(
      `[Commands] Registered ${body.length} guild commands in ${config.guildId}.`
    );

  } else {
    await rest.put(
      Routes.applicationCommands(config.clientId),
      { body }
    );

    console.log(
      `[Commands] Registered ${body.length} global commands.`
    );

    console.log(
      '[Commands] Global command updates may take time to appear.'
    );
  }

  return body.length;
}

// Still supports npm run deploy when running locally.
if (require.main === module) {
  deployCommands().catch((error) => {
    console.error('Command deployment failed:', error);
    process.exitCode = 1;
  });
}

module.exports = deployCommands;
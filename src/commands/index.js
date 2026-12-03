const fs = require('node:fs');
const path = require('node:path');

const commands = new Map();
const commandDirectory = __dirname;
for (const file of fs.readdirSync(commandDirectory).filter((name) => name.endsWith('.js') && name !== 'index.js')) {
  const command = require(path.join(commandDirectory, file));
  if (command?.data?.name) commands.set(command.data.name, command);
}

module.exports = commands;

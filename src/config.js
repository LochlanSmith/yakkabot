const path = require('node:path');

module.exports = {
  token: process.env.DISCORD_TOKEN,
  clientId: process.env.DISCORD_CLIENT_ID,
  guildId: process.env.DISCORD_GUILD_ID || null,
  databasePath: process.env.DATABASE_PATH
    ? path.resolve(process.env.DATABASE_PATH)
    : path.join(__dirname, '..', 'data', 'fishing.sqlite'),
  fishingCooldownMs: Math.max(0, Number(process.env.FISHING_COOLDOWN_MS ?? 3000)),
  regulationProfile: process.env.REGULATION_PROFILE || 'none',
  currencySymbol: '$',
};

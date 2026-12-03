# Legacy gambling command compatibility

The `src/database.js` facade keeps the common method names and the legacy argument order used by existing commands:

```js
const db = require('../database.js');
db.getBalance(userId, guildId);
db.addBalance(userId, guildId, amount);
db.subtractBalance(userId, guildId, amount);
db.setFishingStatus(userId, guildId, 1);
db.isUserBusy(userId, guildId);
db.trackGamblingStats(userId, guildId, netProfit);
```

For new or edited commands, prefer `db.subtractBalance` only as an atomic debit and check its boolean result. `db.addBalance` is retained for legacy game payouts. Use `db.tryDebitBalance(guildId, userId, amount)` and `db.creditBalance(guildId, userId, amount, entryType, description)` in new commands where possible.

Only the Blackjack command supplied with this project is included. The adapter covers common balance/session/inventory calls, but each other gambling command should be checked for any additional database methods it uses before being considered fully integrated.

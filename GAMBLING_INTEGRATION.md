# Gambling integration and legacy database compatibility

The project includes the Blackjack command rebuilt from the source supplied in the conversation. Other legacy gambling command files were not part of the supplied source bundle and must be added before their individual rules and database calls can be tested.

## Compatibility module

Legacy commands can continue to import:

```js
const db = require('../database.js');
```

This compatibility facade preserves the old argument order `(userId, guildId)` and maps it onto the new `better-sqlite3` database, whose internal order is `(guildId, userId)`.

The supported compatibility methods are:

| Method | Purpose |
|---|---|
| `ensureUser(userId, guildId, username?)` | Create the server-scoped player if missing (also grants the starter fishing kit). |
| `getBalance(userId, guildId)` | Read player balance. |
| `getGold(userId, guildId)` / `getCoins(userId, guildId)` | Legacy aliases for balance. |
| `addBalance(userId, guildId, amount)` | Credit a payout from the server house ledger. |
| `addGold(userId, guildId, amount)` / `addCoins(userId, guildId, amount)` | Legacy payout aliases. |
| `subtractBalance(userId, guildId, amount)` | Atomically debit a wager and move it to the house ledger. |
| `beginGamblingSession(userId, guildId, amount)` | Atomically verify funds, debit the initial stake and claim the player's busy state. |
| `trySetBusy(userId, guildId, reason?)` | Atomically claim an activity state. |
| `playerExists(userId, guildId)` | Check whether `/start` has been used. |
| `deductBalance`, `removeGold`, `removeCoins` | Atomic spend/debit aliases. |
| `setBalance(userId, guildId, amount)` | Legacy exact-balance setter; records the adjustment. |
| `setFishingStatus(userId, guildId, status)` / `setBusyStatus(...)` | Legacy busy-state aliases. |
| `isUserBusy(userId, guildId)` | Read whether a player is in an active session. |
| `trackGamblingStats(userId, guildId, netProfit)` | Record net result and wins/losses. |
| `getSkillXP(userId, guildId, skill)` | Returns fishing XP for the fishing skill. |
| `getEquipped(userId, guildId)` | Returns the equipped rod ID. |
| `getInventory(userId, guildId)` | Return inventory in a legacy-compatible shape. |
| `getUserInventoryItemById(...)` | Look up an inventory item. |
| `addItemToInventory(...)` / `saveCatch(...)` | Legacy inventory and catch helpers. |
| `recordExpenditure(...)` / `getBalanceRecord(...)` | Legacy ledger and player-record helpers. |

## Economy accounting

- Fishing and selling retained fish is the normal gameplay source of new player money.
- A wager moves money from a player balance into the guild house ledger.
- A payout moves money from the house ledger back to a player.
- The house ledger is allowed to go negative; this is recorded explicitly as a house liability, and `/economy-audit` exposes it. It is not hidden from the audit.
- Purchases, player-to-player transfers, wagers, payouts and admin adjustments are recorded in the database.
- `/give-money` and `/set-money` are privileged administrative overrides and are separately logged.

The adapter allows legacy gambling commands that use the supported function signatures to be brought over with relatively small changes. It cannot guarantee compatibility with commands that call other database methods, depend on tables from the old bot, or expect old inventory item structures. Add those files to `src/commands/`, run the test suite, and adapt any extra dependencies before deploying them.

## Important deployment note

Only run one bot process against a given local SQLite database file. SQLite serializes writes, and `better-sqlite3` transactions protect individual balance and inventory operations, but a multi-instance sharded deployment should use a shared server database such as PostgreSQL instead of several processes independently opening local SQLite files.

const estuary = require('./saltwater/estuary');
const coastal = require('./saltwater/coastal');
const reef = require('./saltwater/reef');
const offshore = require('./saltwater/offshore');
const cephalopods = require('./saltwater/cephalopods');
const legacyCephalopods = require('./saltwater/cephalopods-legacy');

// The groups are catalogue/biology tags only. No location is required to fish.
const saltwaterFish = [...estuary, ...coastal, ...reef, ...offshore, ...cephalopods];
// Active species drive catches, Fishdex pages and server record rankings. Retired
// squid IDs remain resolvable for previously saved catches, records and stored bait.
const byId = new Map([...legacyCephalopods, ...saltwaterFish].map((fish) => [fish.id, fish]));

module.exports = { saltwaterFish, byId, groups: { estuary, coastal, reef, offshore, cephalopods } };

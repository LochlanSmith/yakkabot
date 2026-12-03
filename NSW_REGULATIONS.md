# NSW General Saltwater Regulations Profile

**Profile key:** `nsw`  
**Time zone for daily limits:** `Australia/Sydney`  
**Last checked against official NSW DPIRD pages:** 29 November 2026

Enable it in `.env`:

```env
REGULATION_PROFILE=nsw
```

Restart the bot after changing `.env`.

## What the profile enforces

- Listed minimum legal lengths and slot limits.
- Release-only / protected species configured in the fish catalogue.
- Daily bag limits for mapped individual species and grouped species, including a 10-fish combined trevally limit and a 5-shark combined limit with an additional one-whaler/blue-shark cap.
- The general NSW default daily bag limit of 20 for catalogue species not mapped to a specific row in the saltwater tables.
- Daily bag totals roll over at midnight in `Australia/Sydney`, including daylight-saving changes.
- Fish already retained earlier in the day still count after `/sell`; selling in the game does not reset a real-world daily bag limit.
- Eastern Blue Groper is removed from the NSW line-fishing catch pool because line fishing for this species is prohibited.

## Important limitations

This is a game rules profile based on the general NSW statewide saltwater rules, not legal advice and not a complete compliance system.

The bot has no fishing-location, waterway, marine-park or fishing-method selection. Therefore it cannot correctly apply location-specific closures, marine park sanctuary zones, estuary-only seasonal closures, or location/method restrictions. The NSW Australian Bass and Estuary Perch river/estuary closed season (May–August inclusive) is not currently represented; neither species is presently in the bot's fish catalogue. Other temporary or area-specific closures are also not represented.

Possession limits and boat limits are not enforced. The current system tracks daily retained catches, but it does not model the fisher's stored catch across multiple days, other people on a boat, or a boat trip. Some special conditional limits are represented (such as the one Mahi Mahi over 110 cm and tuna length groups), but not every complex rule can be represented until the game has more location, method and trip context.

The catalogue includes Australian species from outside NSW. Selecting this profile applies NSW limits to those species when they appear in the game; it does not filter the species catalogue to NSW distribution. For species without a sourced length convention, the game's size value is treated as total length (TL) as a simulation convention, not as a verified biological conversion. Species whose weight model explicitly uses fork length (FL) are labelled as FL and converted to estimated TL where a species-specific relationship is available; where no reliable conversion is available, the size check is deliberately conservative.

**Game economy warning:** `/sell` is a gameplay mechanic. NSW recreational fishers cannot sell their recreational catch. Enabling this profile does not make in-game fish sales lawful in real life.

Always check the current NSW DPIRD rules before actual fishing. Regulations can change, and local closures may apply even when a statewide size/bag rule appears to permit retention.

## Mapped rules

| Species/group | NSW rule implemented |
|---|---|
| Yellowfin Bream, Black Bream and Tarwhine | Bream minimum 25 cm; Tarwhine minimum 20 cm; 10 combined per day |
| Dusky Flathead | 36–70 cm slot; 5 per day |
| Other mapped Flathead | Bluespotted Flathead minimum 33 cm; 10 combined for mapped non-Dusky flathead |
| Sand Whiting and other catalogue whiting | Sand Whiting minimum 27 cm; 20 combined |
| Australian Salmon | 5 per day |
| Australian Bonito | 10 per day |
| Eastern Sea Garfish | 20 per day |
| Other Garfish in the catalogue | 50 per day |
| Blue Mackerel, Jack Mackerel and Yellowtail Scad | 50 each per day |
| Luderick | 27 cm minimum; 10 per day |
| Mangrove Jack | 5 per day |
| Spanish and Spotted Mackerel | 75 cm / 60 cm minimum respectively; 5 combined |
| Grey and Jackass Morwong | 30 cm minimum; 10 per day each |
| Banded Morwong | 5 per day |
| Moses Perch | 5 per day |
| Mulloway | 70 cm minimum; 1 per day |
| Pearl Perch | 30 cm minimum; 5 per day |
| Eastern Red Scorpionfish | 5 per day |
| Redfish | 25 cm minimum; 1 per day |
| Rock Blackfish | 30 cm minimum; 10 per day |
| Trevallies | 10 combined per day across mapped trevally species; Silver Trevally minimum 30 cm |
| Sharks | 5 combined per day across mapped shark species; Bronze Whaler and Australian Blacktip share a one-fish cap |
| Cobia | 5 per day |
| Mahi Mahi | 60 cm minimum; 10 per day; only 1 over 110 cm |
| Hapuku, Bar Cod, Blue-eye Trevalla and Gemfish | 5 combined; Gemfish also limited to 2 |
| Snapper | 30 cm minimum; 10 per day |
| Tailor | 30 cm minimum; 10 per day |
| Teraglin | 38 cm minimum; 5 per day |
| Yellowtail Kingfish | 65 cm minimum; 5 per day |
| Samsonfish | 5 per day |
| Sailfish, each Marlin species and Swordfish | 1 per day each |
| Wahoo | 5 per day |
| Southern Bluefin Tuna | 1 per day |
| Spotted Wobbegong | Release only |
| Eastern Blue Groper | Excluded from the line-fishing catch pool |

Species without an explicit row-specific entry use the NSW general default daily bag limit of 20. This fallback does not mean the species has been individually reviewed for every other NSW restriction.

## Length measurement conventions

NSW legal size is measured from the snout on the upper jaw to the end of the tail (total length). The game explicitly marks records based on a fork-length weight model as FL. Yellowfin Bream, Snapper and Silver Trevally use the NSW Fisheries FRDC 98/138 conversion table; Tailor uses the east-coast tailor stock-assessment relationship; and Yellowtail Kingfish uses the NSW tagging-study relationship. Sand Whiting uses the published 25 cm FL equivalent for its 27 cm TL legal minimum. Jackass Morwong is checked against a conservative 30 cm FL threshold because a suitable conversion was not confirmed. Albacore is conservatively counted in the 90 cm-and-over tuna bag category until a species-specific conversion is added. These conservative checks may cause a legally retainable fish to be released in-game; they are designed not to incorrectly approve a potentially undersized fish.

The profile applies only the general statewide rules that can be represented with the current game data. It does not cover every regulation affecting fishing in NSW.

**Real-world reminders:** recreational fish catch cannot be sold, bartered, exchanged or supplied for profit in NSW. The in-game `/sell` system is fictional. A NSW recreational fishing fee is generally required unless an exemption applies, and the current fee receipt must be in the fisher's immediate possession.

## Official sources

- [NSW DPIRD – Saltwater bag and size limits](https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/saltwater-bag-and-size-limits)
- [NSW DPIRD – Recreational fishing rule definitions](https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/rule-definitions)
- [NSW DPIRD – Permitted and prohibited saltwater methods](https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/perm-prohib-saltwater)
- [NSW DPIRD – Threatened and protected species](https://www.dpird.nsw.gov.au/fishing/species-protection)
- [NSW DPIRD – Dusky Flathead rule changes FAQ](https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/dusky-flathead-and-lobster-faqs)
- [NSW DPIRD – How to measure fish](https://www.dpird.nsw.gov.au/fishing/recreational/fishing-rules-and-regs/measure)
- [NSW DPIRD – Saltwater recreational fishing rules summary (October 2025)](https://www.dpird.nsw.gov.au/__data/assets/pdf_file/0008/711890/18842-NSW-Rec-Fishing-Guide-DL-Saltwater-20250813v1.pdf)
- [NSW Fisheries – Stewart & Ferrell (2001), FRDC 98/138, Table 5.1](https://www.dpi.nsw.gov.au/__data/assets/pdf_file/0003/545619/FFRS-35_Stewart-and-Ferrell-2001.pdf)
- [East coast Tailor stock assessment 2020 – length conversion equation](https://era.dpi.qld.gov.au/id/eprint/7870/1/Tailor%20stock%20assessment%20report%202020.pdf)
- [NSW Sand Whiting Stock Status Summary 2023–24](https://www.dpi.nsw.gov.au/__data/assets/pdf_file/0004/1558057/Stock-Status-Summary-2023-24-Sand-Whiting.pdf)
- [Gillanders, Ferrell & Andrew (1999) – Yellowtail Kingfish length conversion](https://www.fish.gov.au/Archived-Reports/2014/Documents/2014_refs/07gillan.pdf)

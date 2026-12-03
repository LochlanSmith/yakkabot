# Fish length and weight model audit

The bot estimates an average weight from the generated fish length. This is a population-level estimate, not a measurement of an individual fish. Length-weight relationships vary with region, season, sex, age and body condition.

## Current model coverage

- 120 saltwater fish entries are in the catalogue.
- 27 entries currently use a documented Australian fisheries relationship or a documented reference-point calibration.
- The other 93 retain the original provisional game estimate. They are explicitly marked `Unreferenced catalogue estimate` in the fish data and should not be described as scientifically verified.

The 27 modelled entries are:

| Fish entry | Model source / method | Length basis |
|---|---|---|
| Yellowfin Bream | Queensland Fisheries/O'Neill length-weight relationship | Fork length (FL) |
| Black Bream | Victorian Fisheries Authority 35 cm ≈ 770 g worked reference point; cubic curve calibrated to that point only | Reference length as published by VFA |
| Dusky Flathead | Power curve fitted to NSW DPIRD length-weight table | Total length (TL) |
| Mulloway | Power curve fitted to NSW DPIRD length-weight table | Total length (TL) |
| Snapper | Power curve fitted to NSW DPIRD length-weight table | Fork length (FL) |
| Yellowtail Kingfish | Power curve fitted to NSW DPIRD length-weight table | Fork length (FL) |
| Tailor | Power curve fitted to NSW DPIRD length-weight table | Fork length (FL) |
| Sand Whiting | Power curve fitted to NSW DPIRD length-weight table | Fork length (FL) |
| Eastern and Western Australian Salmon | IMAS recreational-catch relationship for Australian salmon; western entry uses the same group relationship | Fork length (FL) |
| Barracouta | IMAS recreational-catch relationship | Fork length (FL) |
| Common Jack Mackerel | IMAS recreational-catch relationship | Fork length (FL) |
| Yelloweye Mullet | IMAS recreational-catch relationship | Fork length (FL) |
| Silver Trevally | IMAS recreational-catch relationship | Fork length (FL) |
| Eastern School Whiting | IMAS recreational-catch relationship | Fork length (FL) |
| Southern Sand Flathead | IMAS recreational-catch relationship for sand flathead | Fork length (FL) |
| Tiger Flathead | IMAS recreational-catch relationship | Fork length (FL) |
| Jackass Morwong | IMAS recreational-catch relationship | Fork length (FL) |
| Bastard Trumpeter | IMAS recreational-catch relationship | Fork length (FL) |
| Blue Warehou | IMAS recreational-catch relationship | Fork length (FL) |
| Ocean Jacket | IMAS leatherjacket-family relationship applied to this entry | Fork length (FL) |
| Eastern Blue Groper, Western Blue Groper, Baldchin Groper, Blackspot Tuskfish and Venus Tuskfish | IMAS Labridae (wrasse-family) relationship applied to these entries; these are family-level, not species-specific equations | Total length (TL) |
| Albacore | IMAS recreational-catch relationship | Fork length (FL) |

## Important examples

The Yellowfin Bream model returns about 0.60 kg at 30 cm FL using the Queensland relationship. The NSW DPIRD ruler guide's bream table is around 0.7 kg at 30 cm FL. Those are population estimates from different references, so the bot uses the Queensland equation and treats the result as approximate; it is not intended to imply every 30 cm bream weighs exactly 600 g.

The Black Bream model is deliberately marked as a single-reference-point calibration, not a fitted scientific equation. Family-level equations are likewise marked in their source descriptions rather than represented as species-specific research.

## Measurement convention

The IMAS appendix states that lengths are fork lengths except for entries marked as total length or dorsal mantle length; the wrasse equation is specifically marked as total length. The models follow those conventions.

A fish's length basis matters. Where the source specifies fork length (FL) or total length (TL), the catch, inventory and PB display labels that basis. Other catalogue entries retain an unqualified centimetre length until a reliable source and measurement convention are added.

## Existing catches

Existing catches in `data/fishing.sqlite` keep their originally stored weights. The revised relationships affect new catches only. Historical catches are not silently recalculated because the original length basis and individual data may not be known.

## References

- Queensland Fisheries / O'Neill relationship for Yellowfin Bream: https://era.dpi.qld.gov.au/id/eprint/7041/1/BWF_StockAssessmentReport_2019.pdf
- NSW DPIRD, *How to weigh your fish with a ruler*: https://www.dpird.nsw.gov.au/dpi/fishing/recreational-fishing/responsible-fishing/catch-and-release/weigh
- Victorian Fisheries Authority, *Age and weight estimator for fish*: https://vfa.vic.gov.au/science-in-fisheries/age-and-weight-estimator-for-fish
- Tasmanian Institute for Marine and Antarctic Studies, *Species and size composition of recreational catches based on 2000–01 creel surveys* (Appendix 2 contains the length-weight equations and length-basis footnotes): https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf

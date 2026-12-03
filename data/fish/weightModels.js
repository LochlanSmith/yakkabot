/**
 * Species-specific length/weight equations sourced from Australian fisheries
 * reference material. Equations return kilograms when length is in centimetres.
 *
 * The underlying studies do not all use the same measurement convention:
 * `basis` records whether the source used fork length (FL) or total length (TL).
 * These are population-average estimates, not exact weights for an individual fish.
 */
const models = {
  // O’Neill's Queensland Fisheries relationship converted to fork length:
  // W(kg) = 4.456e-5 * FL(cm)^2.7952 (30 cm FL is about 600 g).
  yellowfin_bream: {
    coefficient: 4.456e-5, exponent: 2.7952, basis: 'FL',
    source: 'Queensland Fisheries yellowfin bream length/weight regression (O’Neill relationship)',
    sourceUrl: 'https://era.dpi.qld.gov.au/id/eprint/7041/1/BWF_StockAssessmentReport_2019.pdf',
  },

  // Victoria Fisheries Authority's published worked example: 35 cm black bream
  // averages 770 g. The cubic model is calibrated to that reference point.
  black_bream: {
    coefficient: 1.795e-5, exponent: 3, basis: 'reference-calibrated',
    source: 'Victorian Fisheries Authority estimator: 35 cm black bream ≈ 770 g (single-point calibration)',
    sourceUrl: 'https://vfa.vic.gov.au/science-in-fisheries/age-and-weight-estimator-for-fish',
  },

  // Fitted to the NSW DPIRD length/weight tables (TL for these two species).
  dusky_flathead: {
    coefficient: 2.0955120617186347e-6, exponent: 3.2854022188622487, basis: 'TL',
    source: 'NSW DPIRD length-to-weight table; power curve fitted to tabulated values',
    sourceUrl: 'https://www.dpird.nsw.gov.au/dpi/fishing/recreational-fishing/responsible-fishing/catch-and-release/weigh',
  },
  mulloway: {
    coefficient: 1.098286402081714e-5, exponent: 2.9860608090421263, basis: 'TL',
    source: 'NSW DPIRD length-to-weight table; power curve fitted to tabulated values',
    sourceUrl: 'https://www.dpird.nsw.gov.au/dpi/fishing/recreational-fishing/responsible-fishing/catch-and-release/weigh',
  },

  // Fitted to NSW DPIRD tables, which use fork length for these species.
  snapper: {
    coefficient: 4.816153980189097e-5, exponent: 2.7725895038969277, basis: 'FL',
    source: 'NSW DPIRD length-to-weight table; power curve fitted to tabulated values',
    sourceUrl: 'https://www.dpird.nsw.gov.au/dpi/fishing/recreational-fishing/responsible-fishing/catch-and-release/weigh',
  },
  yellowtail_kingfish: {
    coefficient: 1.434636940851345e-5, exponent: 2.9752339801196928, basis: 'FL',
    source: 'NSW DPIRD length-to-weight table; power curve fitted to tabulated values',
    sourceUrl: 'https://www.dpird.nsw.gov.au/dpi/fishing/recreational-fishing/responsible-fishing/catch-and-release/weigh',
  },
  tailor: {
    coefficient: 3.889426265741302e-6, exponent: 3.3086218862466743, basis: 'FL',
    source: 'NSW DPIRD length-to-weight table; power curve fitted to tabulated values',
    sourceUrl: 'https://www.dpird.nsw.gov.au/dpi/fishing/recreational-fishing/responsible-fishing/catch-and-release/weigh',
  },
  sand_whiting: {
    coefficient: 2.270616608678972e-6, exponent: 3.3219280948873626, basis: 'FL',
    source: 'NSW DPIRD length-to-weight table; power curve fitted to tabulated values',
    sourceUrl: 'https://www.dpird.nsw.gov.au/dpi/fishing/recreational-fishing/responsible-fishing/catch-and-release/weigh',
  },

  // Equations in the Tasmanian Institute for Marine and Antarctic Studies
  // recreational catch report are expressed in grams; coefficients below are
  // converted to kilograms. These entries use the report's default fork-length
  // convention unless otherwise noted in the report.
  eastern_australian_salmon: {
    coefficient: 1.17e-5, exponent: 3.09, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (Australian salmon)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  western_australian_salmon: {
    coefficient: 1.17e-5, exponent: 3.09, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (Australian salmon; applied to the western Australian salmon entry as the same genus-level group)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  barracouta: {
    coefficient: 1.06e-4, exponent: 2.238, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (barracouta)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  common_jack_mackerel: {
    coefficient: 1.15e-5, exponent: 3.061, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (jack mackerel)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  yelloweye_mullet: {
    coefficient: 3.78e-6, exponent: 3.34, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (yelloweye mullet)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  silver_trevally: {
    coefficient: 3.35e-5, exponent: 2.846, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (silver trevally)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  eastern_school_whiting: {
    coefficient: 6.2e-6, exponent: 3.15, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (eastern school whiting)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  southern_sand_flathead: {
    coefficient: 1.89e-6, exponent: 3.381, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (sand flathead)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  tiger_flathead: {
    coefficient: 4.1e-6, exponent: 3.163, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (tiger flathead)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  jackass_morwong: {
    coefficient: 1.4e-5, exponent: 3.086, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (jackass morwong)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  bastard_trumpeter: {
    coefficient: 1.12e-5, exponent: 3.14, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (bastard trumpeter)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  blue_warehou: {
    coefficient: 1.7e-5, exponent: 3.037, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (blue warehou)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  ocean_jacket: {
    coefficient: 1.65e-5, exponent: 3.014, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (leatherjacket family)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  eastern_blue_groper: {
    coefficient: 5.35e-5, exponent: 2.71, basis: 'TL',
    source: 'IMAS recreational catch length-weight appendix (Labridae family-level wrasse relationship; report marks wrasse length as total length)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  western_blue_groper: {
    coefficient: 5.35e-5, exponent: 2.71, basis: 'TL',
    source: 'IMAS recreational catch length-weight appendix (Labridae family-level wrasse relationship; report marks wrasse length as total length)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  baldchin_groper: {
    coefficient: 5.35e-5, exponent: 2.71, basis: 'TL',
    source: 'IMAS recreational catch length-weight appendix (Labridae family-level wrasse relationship; report marks wrasse length as total length)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  blackspot_tuskfish: {
    coefficient: 5.35e-5, exponent: 2.71, basis: 'TL',
    source: 'IMAS recreational catch length-weight appendix (Labridae family-level wrasse relationship; report marks wrasse length as total length)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  venus_tuskfish: {
    coefficient: 5.35e-5, exponent: 2.71, basis: 'TL',
    source: 'IMAS recreational catch length-weight appendix (Labridae family-level wrasse relationship; report marks wrasse length as total length)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
  albacore: {
    coefficient: 1.09e-5, exponent: 3.14, basis: 'FL',
    source: 'IMAS recreational catch length-weight appendix (albacore)',
    sourceUrl: 'https://www.imas.utas.edu.au/__data/assets/pdf_file/0008/1660661/Species-and-size-composition-of-recreational-catches-based-on-2000-01-creel-surveys.pdf',
  },
};

module.exports = models;

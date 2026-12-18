export const BASE_LANGUAGE_PROFILES = Object.freeze({
  "en": {
    label: "English", dateOrder: "DMY", dateFormat: "DD/MM/YYYY", dateSeparator: "/", decimal: ".", grouping: ",", percentSpace: false,
    quoteStyle: "uk-single", currencyPlacement: "prefix", currencySpace: "", defaultTimezone: null,
    currencyRules: { "MNT": { placement: "suffix", space: " " }, "UAH": { placement: "suffix", space: " " }, "UZS": { placement: "suffix", space: " " }, "BYN": { placement: "suffix", space: " " }, "KR.": { placement: "suffix", space: " " } }
  },
  "ru": {
    label: "Russian", dateOrder: "DMY", dateFormat: "DD.MM.YYYY", dateSeparator: ".", decimal: ",", grouping: "nbsp", percentSpace: false,
    quoteStyle: "guillemets", currencyPlacement: "suffix", currencySpace: " ", defaultTimezone: null
  },
  "es": {
    label: "Spanish", dateOrder: "DMY", dateFormat: "DD/MM/YYYY", dateSeparator: "/", decimal: ",", grouping: ".", percentSpace: false,
    quoteStyle: null, currencyPlacement: "suffix", currencySpace: "", defaultTimezone: null,
    currencyRules: { "AR$": { placement: "suffix", space: "" }, "₼": { placement: "suffix", space: "" }, "US$": { placement: "prefix", space: "" }, "USD": { placement: "suffix", space: " " }, "EUR": { placement: "suffix", space: " " }, "CLP": { placement: "suffix", space: " " } }
  },
  "es-AR": {
    label: "Argentine Spanish", dateOrder: "DMY", dateFormat: "DD/MM/YYYY", dateSeparator: "/", decimal: ",", grouping: ".", percentSpace: false,
    quoteStyle: null, currencyPlacement: "prefix", currencySpace: "", defaultTimezone: null, preferredTimezoneOffsetMinutes: -180,
    currencyRules: { "AR$": { placement: "prefix", space: "" }, "US$": { placement: "prefix", space: "" }, "$": { placement: "prefix", space: "" }, "€": { placement: "prefix", space: "" }, "EUR": { placement: "suffix", space: " " }, "USD": { placement: "prefix", space: " " }, "ARS": { placement: "prefix", space: " " }, "MNT": { placement: "prefix", space: " " }, "UAH": { placement: "prefix", space: " " }, "UZS": { placement: "prefix", space: " " } }
  },
  "uz-Cyrl": {
    label: "Uzbek Cyrillic", dateOrder: "DMY", dateFormat: "DD.MM.YYYY", dateSeparator: ".", decimal: ".", grouping: "nbsp", percentSpace: false,
    quoteStyle: "guillemets", currencyPlacement: "suffix", currencySpace: " ", defaultTimezone: null,
    currencyRules: { "€": { placement: "suffix", space: "nbsp" }, "$": { placement: "suffix", space: "nbsp" }, "₽": { placement: "suffix", space: "nbsp" } }
  },
  "uz-Latn": {
    label: "Uzbek Latin", dateOrder: "DMY", dateFormat: "DD.MM.YYYY", dateSeparator: ".", decimal: ".", grouping: "nbsp", percentSpace: false,
    quoteStyle: "double", currencyPlacement: "suffix", currencySpace: " ", defaultTimezone: null,
    currencyRules: { "€": { placement: "suffix", space: "nbsp" }, "$": { placement: "suffix", space: "nbsp" }, "₽": { placement: "suffix", space: "nbsp" } }
  },
  "uk": {
    label: "Ukrainian", dateOrder: "DMY", dateFormat: "DD.MM.YYYY", dateSeparator: ".", decimal: ",", grouping: "nbsp", percentSpace: false,
    quoteStyle: "guillemets", currencyPlacement: "prefix", currencySpace: "", defaultTimezone: null,
    currencyRules: { "UAH": { placement: "suffix", space: " " } }
  },
  "mn": {
    label: "Mongolian", dateOrder: "YMD", dateFormat: "YYYY/MM/DD", dateSeparator: "/", decimal: ",", grouping: "nbsp", percentSpace: false,
    quoteStyle: null, currencyPlacement: "prefix", currencySpace: "", defaultTimezone: null,
    currencyRules: { "MNT": { placement: "suffix", space: "" }, "UAH": { placement: "suffix", space: "" }, "UZS": { placement: "suffix", space: "" } }
  },
  "da": {
    label: "Danish", dateOrder: "DMY", dateFormat: "DD/MM/YYYY", dateSeparator: "/", decimal: ",", grouping: ".", percentSpace: true,
    quoteStyle: "double", currencyPlacement: "suffix", currencySpace: " ", defaultTimezone: null
  },
  "pt-BR": {
    label: "Brazilian Portuguese", dateOrder: "DMY", dateFormat: "DD/MM/YYYY", dateSeparator: "/", decimal: ",", grouping: ".", percentSpace: false,
    quoteStyle: "curly-double", currencyPlacement: "prefix", currencySpace: " ", defaultTimezone: null,
    currencyRules: { "BRL": { placement: "suffix", space: "nbsp" }, "MNT": { placement: "suffix", space: " " }, "UAH": { placement: "suffix", space: " " }, "UZS": { placement: "suffix", space: " " } }
  },
  "az": {
    label: "Azerbaijani", dateOrder: "DMY", dateFormat: "DD.MM.YYYY", dateSeparator: ".", decimal: ",", grouping: "nbsp", percentSpace: false,
    quoteStyle: "double", currencyPlacement: "suffix", currencySpace: " ", defaultTimezone: null,
    currencyRules: { "€": { placement: "suffix", space: "nbsp" }, "$": { placement: "suffix", space: "nbsp" }, "₽": { placement: "suffix", space: "nbsp" } }
  },
  "hr": {
    label: "Croatian", dateOrder: "DMY", dateFormat: "D. M. YYYY.", dateSeparator: ".", decimal: ",", grouping: ".", percentSpace: true,
    quoteStyle: "croatian", currencyPlacement: "suffix", currencySpace: " ", defaultTimezone: null, defaultTimezoneZone: "Europe/Zagreb",
    currencyRules: { "€": { placement: "suffix", space: "nbsp" }, "EUR": { placement: "suffix", space: " " }, "HRK": { placement: "suffix", space: " " }, "USD": { placement: "suffix", space: " " } }
  }
});

export const LANGUAGE_PROFILES = { ...BASE_LANGUAGE_PROFILES };
const PROFILE_FIELDS = ["label", "dateOrder", "dateFormat", "dateSeparator", "decimal", "grouping", "percentSpace", "quoteStyle", "currencyPlacement", "currencySpace", "defaultTimezone", "defaultTimezoneZone", "preferredTimezoneOffsetMinutes", "currencyRules"];

export function validLanguageProfile(profile) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile) || Object.keys(profile).some((key) => !PROFILE_FIELDS.includes(key))) return false;
  if (typeof profile.label !== "string" || !profile.label.trim() || profile.label.length > 80 ||
    !["DMY", "MDY", "YMD"].includes(profile.dateOrder) || typeof profile.dateFormat !== "string" || profile.dateFormat.length > 30 ||
    !["/", ".", "-"].includes(profile.dateSeparator) || ![".", ","].includes(profile.decimal) ||
    ![".", ",", "nbsp", " "].includes(profile.grouping) || profile.grouping === profile.decimal ||
    typeof profile.percentSpace !== "boolean" || ![null, "guillemets", "uk-single", "double", "curly-double", "croatian"].includes(profile.quoteStyle) ||
    !["prefix", "suffix"].includes(profile.currencyPlacement) || !["", " ", "nbsp"].includes(profile.currencySpace) ||
    !(profile.defaultTimezone === null || typeof profile.defaultTimezone === "string" && profile.defaultTimezone.length <= 30) ||
    !(profile.defaultTimezoneZone == null || typeof profile.defaultTimezoneZone === "string" && /^[A-Za-z_]+\/[A-Za-z_]+(?:\/[A-Za-z_]+)?$/u.test(profile.defaultTimezoneZone)) ||
    !(profile.preferredTimezoneOffsetMinutes == null || Number.isInteger(profile.preferredTimezoneOffsetMinutes) && Math.abs(profile.preferredTimezoneOffsetMinutes) <= 840)) return false;
  return profile.currencyRules == null || typeof profile.currencyRules === "object" && !Array.isArray(profile.currencyRules) &&
    Object.entries(profile.currencyRules).length <= 50 && Object.entries(profile.currencyRules).every(([marker, rule]) =>
      marker.length <= 10 && ["prefix", "suffix"].includes(rule?.placement) && ["", " ", "nbsp"].includes(rule?.space));
}

export function setSharedLanguageRules(data) {
  if (data?.schema !== "checkform-shared-language-rules-v1" || !Number.isInteger(data.version) ||
    !data.profiles || typeof data.profiles !== "object" || Array.isArray(data.profiles) ||
    Object.entries(data.profiles).length > 100 || Object.entries(data.profiles).some(([code, profile]) =>
      !/^[a-z]{2,3}(?:-[A-Za-z]{2,4})?$/u.test(code) || !validLanguageProfile(profile))) return false;
  for (const code of Object.keys(LANGUAGE_PROFILES)) if (!(code in BASE_LANGUAGE_PROFILES)) delete LANGUAGE_PROFILES[code];
  Object.assign(LANGUAGE_PROFILES, BASE_LANGUAGE_PROFILES, data.profiles);
  return true;
}

export function getProfile(code) {
  return LANGUAGE_PROFILES[code] ?? LANGUAGE_PROFILES.en;
}

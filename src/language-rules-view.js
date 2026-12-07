import { LANGUAGE_PROFILES } from "./profiles.js";
import { profileLabel, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const GUIDE = {
  en: "English Language Style Guide", ru: "Russian Language Style Guide",
  es: "Spanish Language Style Guide", "es-AR": "Spanish Language Style Guide · Argentina terms",
  "uz-Cyrl": "Uzbek Language Style Guide Cyrillic", "uz-Latn": "Uzbek Language Style Guide Latin",
  uk: "Ukrainian Language Style Guide", mn: "Mongolian Language Style Guide",
  da: "Danish Language Style Guide", "pt-BR": "Brazilian Portuguese Language Style Guide",
  az: "Azerbaijani Language Style Guide"
};
const CURRENCY_EXAMPLES = {
  en: "$100", ru: "100 ₽", es: "100€ · US$20", "es-AR": "AR$100 · US$20",
  "uz-Cyrl": "100 USD · 100\u00a0€", "uz-Latn": "100 USD · 100\u00a0€", uk: "€100 · 100 UAH",
  mn: "€100 · 100MNT", da: "100 kr. · 100 DKK",
  "pt-BR": "R$ 100 · 100\u00a0BRL", az: "100 ₼ · 850\u00a0$"
};
const NOTES = {
  en: { en: "UK English conventions.", ru: "Правила британского английского." },
  ru: { en: "Promotion T&Cs use HH:mm МСК DD.MM.YYYY; grouping starts at five digits.", ru: "В условиях акции: ЧЧ:ММ МСК ДД.ММ.ГГГГ; группы цифр — от пяти знаков." },
  es: { en: "Symbols usually follow the amount; US$/AR$ precede it. ISO codes have separate rules.", ru: "Символ обычно после суммы; US$/AR$ перед ней. Для кодов ISO — отдельные правила." },
  "es-AR": { en: "€ and AR$ precede amounts. Distinguish US$ and AR$; do not change currency or amount without instruction.", ru: "€ и AR$ перед суммой. Различайте US$ и AR$; не меняйте валюту или сумму без указания." },
  "uz-Cyrl": { en: "24-hour time; numeric dates use dots; five-digit grouping uses NBSP.", ru: "24-часовое время; даты через точку; разряды от пяти цифр — неразрывный пробел." },
  "uz-Latn": { en: "24-hour time; numeric dates use dots; five-digit grouping uses NBSP.", ru: "24-часовое время; даты через точку; разряды от пяти цифр — неразрывный пробел." },
  uk: { en: "UAH follows the amount with a space in the supplied currency table; €, $ and ₽ precede it without a space.", ru: "В таблице валют UAH после суммы через пробел; €, $ и ₽ перед суммой без пробела." },
  mn: { en: "MNT follows the number without a space; $, € and ₽ precede it.", ru: "MNT после числа без пробела; $, € и ₽ перед числом." },
  da: { en: "Dynamic content, markets and odds may retain English decimal conventions.", ru: "В динамическом контенте, рынках и коэффициентах может сохраняться английский формат дробей." },
  "pt-BR": { en: "GMT-3 in promotions; convert date too. The supplied currency table uses R$ 100; ISO BRL follows the amount with NBSP. Odds keep a decimal point.", ru: "В акциях GMT-3 с пересчётом даты. В таблице валют — R$ 100; код BRL после суммы через неразрывный пробел. Коэффициенты с точкой." },
  az: { en: "₼ follows the amount with a space; $/€/₽ use NBSP. Keep the source currency unless conversion is required.", ru: "₼ после суммы через обычный пробел; $/€/₽ — через неразрывный. Не заменяйте валюту оригинала без указания на конвертацию." }
};

function exampleDate(profile) {
  const separator = profile.dateSeparator ?? "/";
  return profile.dateOrder === "YMD" ? `2026${separator}03${separator}17` : `17${separator}03${separator}2026`;
}

function quoteExample(style) {
  return style === "guillemets" ? "«…»" : style === "uk-single" ? "‘…’" : style === "double" ? '"…"' : style === "curly-double" ? "“…”" : "—";
}

export function initLanguageRulesView({ getLocale }) {
  function refresh() {
    const locale = getLocale();
    for (const [id, key] of [
      ["language-rules-tab", "rulesTab"], ["language-rules-title", "rulesTitle"],
      ["language-rules-intro", "rulesIntro"], ["language-rules-note", "rulesNote"],
      ["rules-language-heading", "rulesLanguage"], ["rules-date-heading", "rulesDate"],
      ["rules-number-heading", "rulesNumber"], ["rules-currency-heading", "rulesCurrency"],
      ["rules-percent-heading", "rulesPercent"], ["rules-quotes-heading", "rulesQuotes"],
      ["rules-notes-heading", "rulesNotes"], ["language-rules-checks-title", "rulesChecksTitle"],
      ["language-rules-checks-copy", "rulesChecksCopy"]
    ]) $(id).textContent = t(locale, key);
    const body = $("language-rules-body"); body.replaceChildren();
    for (const [code, profile] of Object.entries(LANGUAGE_PROFILES)) {
      const row = document.createElement("tr");
      const numberExample = `12${profile.decimal}35 · 12${profile.grouping === "nbsp" ? "\u00a0" : profile.grouping}345`;
      const cells = [
        `${profileLabel(locale, code, profile.label)} (${code})`,
        `${profile.dateFormat}\n${exampleDate(profile)}`,
        numberExample,
        CURRENCY_EXAMPLES[code],
        `25${profile.percentSpace ? " " : ""}%`,
        quoteExample(profile.quoteStyle),
        `${NOTES[code][locale]}\n${GUIDE[code]}`
      ];
      for (const value of cells) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      body.append(row);
    }
  }
  refresh();
  return { refresh };
}

import { cardinalWords, hundreds } from "./cardinal-words.js";
import { maskLinks } from "./text-masking.js";

const aliases = {
  ru: { одна: 1, одно: 1, две: 2 },
  uk: { одна: 1, одне: 1, дві: 2, трьох: 3 },
  es: { un: 1, una: 1, veintiún: 21, veintiuna: 21 },
  "pt-BR": { uma: 1, duas: 2 },
  az: { yüz: 100 },
  hr: { jedna: 1, jedno: 1, dvije: 2, dva: 2 },
  da: { et: 1 },
  mn: { гурван: 3, дөрвөн: 4, таван: 5, зургаан: 6, долоон: 7, найман: 8, есөн: 9 }
};

const dictionaries = new Map();
const normalize = text => text.toLowerCase().replace(/[’ʻʼ‘]/gu, "'").replace(/[\s‐‑-]+/gu, " ");

function dictionary(locale) {
  const language = locale === "es-AR" ? "es" : locale;
  if (dictionaries.has(language)) return dictionaries.get(language);
  const values = new Map((cardinalWords[language] ?? []).map((word, index) => [normalize(word), index]));
  for (const [word, value] of Object.entries(aliases[language] ?? {})) values.set(word, value);
  const join = language === "pt-BR" ? " e " : language === "da" ? " og " : " ";
  for (const [index, hundred] of (hundreds[language] ?? []).entries()) {
    const base = (index + 1) * 100;
    values.set(normalize(hundred), base);
    let prefix = hundred;
    if (language === "es" && base === 100) prefix = "ciento";
    if (language === "pt-BR" && base === 100) prefix = "cento";
    if (language === "mn") prefix = hundred + "н";
    for (let rest = 1; rest < 100; rest++) {
      const suffix = cardinalWords[language][rest];
      values.set(normalize(prefix + join + suffix), base + rest);
      if (language === "en") values.set(normalize(prefix + " and " + suffix), base + rest);
      if (base === 100 && ["uz-Cyrl", "uz-Latn", "az"].includes(language)) {
        values.set(normalize(hundred.split(" ").at(-1) + " " + suffix), base + rest);
      }
    }
  }
  dictionaries.set(language, values);
  return values;
}

// Scale words bind to their coefficient, so “six thousand” cannot satisfy 6.
const scaleNames = {
  en: ["thousand", "million"], ru: ["тысяча тысячи тысяч тысячу", "миллион миллиона миллионов"],
  uk: ["тисяча тисячі тисяч тисячу", "мільйон мільйони мільйонів"],
  es: ["mil", "millón millones"], "pt-BR": ["mil", "milhão milhões"],
  hr: ["tisuća tisuće tisuću", "milijun milijuna"], da: ["tusind tusinde", "million millioner"],
  az: ["min", "milyon"], mn: ["мянга мянган", "сая"],
  "uz-Latn": ["ming", "million"], "uz-Cyrl": ["минг", "миллион"]
};

export function spelledQuantities(text, locale) {
  const values = dictionary(locale);
  const tokens = [...maskLinks(text).matchAll(/[\p{L}\p{M}\d]+(?:['’ʻʼ‘][\p{L}\p{M}]+)*/gu)];
  const counts = new Map();
  const scales = scaleNames[locale === "es-AR" ? "es" : locale] ?? [];
  const parts = [];
  for (let i = 0; i < tokens.length; i++) {
    let value;
    let end = i;
    for (let j = i; j < Math.min(i + 8, tokens.length); j++) {
      const phrase = text.slice(tokens[i].index, tokens[j].index + tokens[j][0].length);
      if (j > i && !/^[\s‐‑-]+$/u.test(text.slice(tokens[j - 1].index + tokens[j - 1][0].length, tokens[j].index))) break;
      const number = values.get(normalize(phrase));
      if (number !== undefined) { value = String(number); end = j; }
    }
    const scaleIndex = scales.findIndex(names => names.split(" ").includes(normalize(tokens[i][0])));
    if (value !== undefined || scaleIndex >= 0) {
      parts.push({ value: value === undefined ? 1000 ** (scaleIndex + 1) : Number(value),
        scale: value === undefined, start: tokens[i].index, end: tokens[end].index + tokens[end][0].length });
    }
    i = end;
  }
  const adjacent = (a, b) => a && b && /^[\s‐‑-]+$/u.test(text.slice(a.end, b.start));
  for (let i = 0; i < parts.length; i++) {
    let value = parts[i].value;
    let lastScale = parts[i].scale ? value : Infinity;
    if (!parts[i].scale && parts[i + 1]?.scale && adjacent(parts[i], parts[i + 1])) {
      lastScale = parts[++i].value;
      value *= lastScale;
    }
    while (lastScale < Infinity && !parts[i + 1]?.scale && adjacent(parts[i], parts[i + 1])) {
      const tail = parts[++i].value;
      if (parts[i + 1]?.scale && parts[i + 1].value < lastScale && adjacent(parts[i], parts[i + 1])) {
        lastScale = parts[++i].value;
        value += tail * lastScale;
      } else {
        value += tail;
        break;
      }
    }
    const key = String(value);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return counts;
}

export function unmatchedQuantities(tokens, oppositeCounts) {
  return tokens.filter(token => {
    const count = oppositeCounts.get(token.normalized) ?? 0;
    if (!count) return true;
    oppositeCounts.set(token.normalized, count - 1);
    return false;
  });
}

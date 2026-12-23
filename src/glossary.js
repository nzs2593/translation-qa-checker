import { GLOSSARY_DEFAULTS } from "./glossary-defaults.js";
import { createIssue, location } from "./domain.js";
import { CURATED_GLOSSARY_ROOTS, deriveGlossaryRoot, glossaryRootPattern } from "./glossary-roots.js";
import { maskLinks } from "./text-masking.js";

export const GLOSSARY_LANGUAGES = Object.freeze({
  en: "en-GB", az: "az", da: "da", mn: "mn", "pt-BR": "pt-BR",
  ru: "ru", es: "es", "es-AR": "es-AR", uk: "uk",
  "uz-Latn": "uz", "uz-Cyrl": "uzb", hr: "hr"
});

const STORAGE_KEY = "checkform-glossary-edits-v1";
let overrides = {};
let rootOverrides = {};
let customRows = [];
let sharedGlossary = { overrides: {}, rootOverrides: {}, customRows: [] };
const compiledGlossaries = new WeakMap();

function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function glossarySourceLanguage(targetLanguage) {
  return targetLanguage === "uk" ? "ru" : "en";
}

export function loadGlossaryEdits(storage = browserStorage()) {
  try {
    const saved = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "{}");
    overrides = saved.overrides && typeof saved.overrides === "object" ? saved.overrides : {};
    rootOverrides = saved.rootOverrides && typeof saved.rootOverrides === "object" ? saved.rootOverrides : {};
    customRows = Array.isArray(saved.customRows) ? saved.customRows : [];
  } catch {
    overrides = {};
    rootOverrides = {};
    customRows = [];
  }
  return getGlossaryRows();
}

export function getGlossaryRows() {
  const sharedRows = Array.isArray(sharedGlossary.customRows) ? sharedGlossary.customRows : [];
  return [...GLOSSARY_DEFAULTS, ...sharedRows, ...customRows].map((row) => {
    const terms = { ...row.terms, ...(sharedGlossary.overrides?.[row.id] ?? {}), ...(overrides[row.id] ?? {}) };
    const suggestedRoots = Object.fromEntries(Object.entries(terms).map(([language, term]) =>
      [language, term === row.terms[language] && CURATED_GLOSSARY_ROOTS[row.id]?.[language]
        ? CURATED_GLOSSARY_ROOTS[row.id][language] : deriveGlossaryRoot(term, language)]));
    return {
      ...row, terms,
      roots: { ...suggestedRoots, ...row.roots, ...(sharedGlossary.rootOverrides?.[row.id] ?? {}), ...(rootOverrides[row.id] ?? {}) }
    };
  });
}

export function setSharedGlossary(data, storage = null) {
  if (!data || data.schema !== "checkform-shared-glossary-v1" || !Number.isInteger(data.version) ||
      !data.overrides || typeof data.overrides !== "object" || Array.isArray(data.overrides) ||
      !data.rootOverrides || typeof data.rootOverrides !== "object" || Array.isArray(data.rootOverrides) ||
      !Array.isArray(data.customRows)) return false;
  sharedGlossary = { overrides: data.overrides, rootOverrides: data.rootOverrides, customRows: data.customRows };
  // Published decisions take precedence over older edits stored in one browser.
  for (const [id, languages] of Object.entries(data.overrides)) {
    for (const language of Object.keys(languages)) delete overrides[id]?.[language];
    if (overrides[id] && !Object.keys(overrides[id]).length) delete overrides[id];
  }
  for (const [id, languages] of Object.entries(data.rootOverrides)) {
    for (const language of Object.keys(languages)) delete rootOverrides[id]?.[language];
    if (rootOverrides[id] && !Object.keys(rootOverrides[id]).length) delete rootOverrides[id];
  }
  if (storage) persist(storage);
  return true;
}

function persist(storage = browserStorage()) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ overrides, rootOverrides, customRows }));
    return true;
  } catch {
    return false;
  }
}

export function updateGlossaryTerm(rowId, language, value, storage = browserStorage()) {
  if (!Object.values(GLOSSARY_LANGUAGES).includes(language)) return false;
  const clean = String(value ?? "").trim();
  const custom = customRows.find((row) => String(row.id) === String(rowId));
  if (custom) {
    custom.terms[language] = clean;
    delete custom.roots?.[language];
  }
  else {
    const original = GLOSSARY_DEFAULTS.find((row) => String(row.id) === String(rowId));
    if (!original) return false;
    overrides[rowId] ??= {};
    if ((original.terms[language] ?? "") === clean) delete overrides[rowId][language];
    else overrides[rowId][language] = clean;
    if (!Object.keys(overrides[rowId]).length) delete overrides[rowId];
  }
  if (rootOverrides[rowId]) {
    delete rootOverrides[rowId][language];
    if (!Object.keys(rootOverrides[rowId]).length) delete rootOverrides[rowId];
  }
  return persist(storage);
}

export function updateGlossaryRoot(rowId, language, value, storage = browserStorage()) {
  if (!Object.values(GLOSSARY_LANGUAGES).includes(language)) return false;
  const row = getGlossaryRows().find((item) => String(item.id) === String(rowId));
  if (!row || !row.terms[language]) return false;
  const root = value == null ? null : String(value).trim();
  if (root != null && root && !/^[\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*(?:[ \u00a0-][\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*){0,3}$/u.test(root)) return false;
  const custom = customRows.find((item) => String(item.id) === String(rowId));
  if (custom) {
    custom.roots ??= {};
    if (root == null) delete custom.roots[language];
    else custom.roots[language] = root;
  } else {
    rootOverrides[rowId] ??= {};
    const original = GLOSSARY_DEFAULTS.find((item) => String(item.id) === String(rowId));
    const suggested = original?.terms[language] === row.terms[language] && CURATED_GLOSSARY_ROOTS[rowId]?.[language]
      ? CURATED_GLOSSARY_ROOTS[rowId][language] : deriveGlossaryRoot(row.terms[language], language);
    if (root == null || root === suggested) delete rootOverrides[rowId][language];
    else rootOverrides[rowId][language] = root;
    if (!Object.keys(rootOverrides[rowId]).length) delete rootOverrides[rowId];
  }
  return persist(storage);
}

export function addGlossaryRow(sourceLanguage, targetLanguage, sourceTerm, targetTerm, storage = browserStorage()) {
  const from = GLOSSARY_LANGUAGES[sourceLanguage];
  const to = GLOSSARY_LANGUAGES[targetLanguage];
  if (!from || !to || !String(sourceTerm).trim()) return null;
  const row = { id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, terms: { [from]: String(sourceTerm).trim(), [to]: String(targetTerm).trim() } };
  customRows.push(row);
  persist(storage);
  return row;
}

export function glossaryEntryCount() {
  return GLOSSARY_DEFAULTS.length + (sharedGlossary.customRows?.length ?? 0) + customRows.length;
}

function phrasePattern(term, matchCase = false) {
  const escaped = term.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  return new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, matchCase ? "gu" : "giu");
}

// Attested alternatives in approved translations. Keep the workbook term as
// the primary display value, but do not flag an accepted full form as missing.
const ACCEPTED_VARIANTS = Object.freeze({
  31: { "pt-BR": ["aplicativo", "aplicativos"] },
  50: { uzb: ["балансингиз", "балансингизга", "ҳисоб"] },
  86: { uzb: ["бонусингиз", "бонуслар", "бонусларни"] },
  87: { uzb: ["Бонус балансингиз", "Бонус балансингизга"] },
  110: { az: ["klikləyin"], uz: ["bosing", "bosgan"], uzb: ["босинг", "босган"] },
  200: { es: ["Giro Gratis", "Giros Gratis"], "pt-BR": ["Giro Grátis", "Giros Grátis"] },
  304: { "pt-BR": ["celular", "celulares"] },
  318: { "pt-BR": ["número"], "es-AR": ["cantidad"] },
  360: { uk: ["гравці", "гравців"] },
  382: { es: ["válido", "válidos"], "pt-BR": ["classificatório", "classificatórios"] },
  431: { es: ["slots"], "pt-BR": ["jogos de caça-níqueis"] },
  441: { es: ["giro", "giros"], "pt-BR": ["giro", "giros"] },
  487: { az: ["tranzaksiya"], uk: ["транзакції"], "pt-BR": ["transações"] },
  521: { uzb: ["ставка қўйиш", "гаров тикиш"], uk: ["відіграти"], es: ["apuestas", "apuesta"], "pt-BR": ["apostar", "aposta"] },
  525: { "pt-BR": ["site", "sites"], es: ["sitios web"] },
  536: { "pt-BR": ["ganhos"], uzb: ["ютуқлар", "ютуқларни"] },
  518: { uz: ["bekor qilinadi", "bekor qilinishi"], uzb: ["бекор қилинади", "бекор қилиниши"] },
  539: { az: ["pul çıxarılması"], uz: ["yechib olish"], es: ["retiradas"], uzb: ["ечиб олиш"] },
  204: { uz: ["mablag'lar", "mablag'larni"] },
  269: { uz: ["joy"] },
  498: { uz: ["qayta qozonish sharti"] },
  538: { uz: ["mablag'larni yechib olsangiz"] },
  199: { "es-AR": ["Apuesta Gratis"], az: ["fribet"], uzb: ["фрибет"] },
  356: { "es-AR": ["puesto"] },
  376: { "es-AR": ["pozo de premios"] },
  425: { "es-AR": ["liquidarse"] },
  445: { "es-AR": ["importe"], uzb: ["ставка"] },
  496: { az: ["mərc üçün istifadə edilməlidir"], uz: ["qayta qozonilishi kerak"] }
});
const DEFAULT_TERMS_BY_ID = new Map(GLOSSARY_DEFAULTS.map((row) => [row.id, row.terms]));

function targetTermMatch(target, entry, language, matchCase) {
  // A published replacement must supersede the alternatives curated for the
  // original workbook entry; otherwise a removed translation could still pass.
  const usesDefaultTerm = DEFAULT_TERMS_BY_ID.get(entry.id)?.[language] === entry.targetTerm;
  if (language === "es-AR" && [293, 819].includes(entry.id) && /^(?:manga|partida)$/iu.test(entry.targetTerm)) {
    const form = [...target.matchAll(phrasePattern("partido", matchCase))][0] ||
      [...target.matchAll(phrasePattern("partidos", matchCase))][0];
    if (form) return form;
  }
  if (language === "es-AR" && entry.id === 68 && /importe de la apuesta/iu.test(entry.targetTerm) &&
      /importes? de las? apuestas?/iu.test(target)) return target.match(/importes? de las? apuestas?/iu);
  if (language === "es-AR" && entry.id === 304 && /^móvil$/iu.test(entry.targetTerm)) {
    const form = [...target.matchAll(phrasePattern("celulares", matchCase))][0];
    if (form) return form;
  }
  if (language === "es-AR" && entry.id === 117 && /^competición$/iu.test(entry.targetTerm)) {
    const form = [...target.matchAll(phrasePattern("competencias", matchCase))][0];
    if (form) return form;
  }
  if (language === "es-AR" && entry.id === 258 && /^liga$/iu.test(entry.targetTerm)) {
    const form = [...target.matchAll(phrasePattern("ligas", matchCase))][0];
    if (form) return form;
  }
  if (language === "es-AR" && entry.id === 335 && /^PR$/u.test(entry.targetTerm)) {
    const form = [...target.matchAll(phrasePattern("prórroga", matchCase))][0];
    if (form) return form;
  }
  // Azerbaijani case suffixes attach to proper terms: Kazino → Kazinoda.
  // The glossary intentionally leaves the root blank for this capitalized name.
  if (usesDefaultTerm && entry.id === 104 && language === "az") {
    const form = /(?<![\p{L}\p{N}])Kazino(?:-?(?:su(?:nda|ndan|na|nun|nu)?|da|də|dan|dən|ya|yə|nun|nu|nı))?(?![\p{L}\p{N}])/u;
    const inflected = [...target.matchAll(new RegExp(form.source, matchCase ? "gu" : "giu"))][0];
    if (inflected) return inflected;
  }
  if (usesDefaultTerm && ["uz", "uzb"].includes(language) && [87, 104, 279].includes(entry.id)) {
    const root = language === "uz"
      ? { 87: "Bonus balans", 104: "Kazino", 279: "Sodiqlik dastur" }[entry.id]
      : { 87: "Бонус баланс", 104: "Казино", 279: "Содиқлик дастур" }[entry.id];
    const inflected = glossaryRootPattern(root, entry.targetTerm, language, matchCase);
    const found = inflected ? [...target.matchAll(inflected)][0] : null;
    if (found) return found;
  }
  if (usesDefaultTerm && language === "uz" && entry.id === 269) {
    const form = glossaryRootPattern("joy", "joy", language, matchCase);
    const found = form ? [...target.matchAll(form)][0] : null;
    if (found) return found;
  }
  for (const variant of usesDefaultTerm ? ACCEPTED_VARIANTS[entry.id]?.[language] ?? [] : []) {
    const exact = [...target.matchAll(phrasePattern(variant, matchCase))][0];
    if (exact) return exact;
    const root = deriveGlossaryRoot(variant, language);
    const pattern = glossaryRootPattern(root, variant, language, matchCase);
    const inflected = pattern ? [...target.matchAll(pattern)][0] : null;
    if (inflected) return inflected;
  }
  if (entry.id === 6 && language === "ru" && entry.targetTerm === "Страховка на экспресс") {
    const form = /(?<![\p{L}\p{N}])Страхов(?:ка|ки|ке|ку|кой|кою|кам|ками|ках|ок)\s+на\s+экспресс(?:а|у|ом|е|ы|ов|ам|ами|ах)?(?![\p{L}\p{N}])/giu;
    const irregular = [...target.matchAll(new RegExp(form.source, matchCase ? "gu" : "giu"))][0];
    if (irregular) return irregular;
  }
  const alternatives = entry.targetTerm.split(/\s*[\/|]\s*/u);
  const terms = alternatives.length > 1 && alternatives.every((part) => /^[\p{L} ]{3,}$/u.test(part))
    ? alternatives : [entry.targetTerm];
  const exact = terms.map((term) => [...target.matchAll(phrasePattern(term, matchCase))][0]).find(Boolean);
  if (exact) return exact;
  if (terms.length > 1) {
    for (const term of terms) {
      const match = glossaryRootPattern(deriveGlossaryRoot(term, language), term, language, matchCase)?.exec(target);
      if (match) return match;
    }
  }
  const root = entry.targetRoot === undefined ? deriveGlossaryRoot(entry.targetTerm, language) : entry.targetRoot;
  if (root && root !== entry.targetTerm) {
    const literalRoot = phrasePattern(root, matchCase).exec(target);
    if (literalRoot) return literalRoot;
  }
  const pattern = glossaryRootPattern(root, entry.targetTerm, language, matchCase);
  return pattern ? [...target.matchAll(pattern)][0] : null;
}

function glossarySenseApplies(entry, source, match, targetLanguage) {
  const before = source.slice(0, match.index ?? 0);
  const after = source.slice((match.index ?? 0) + match[0].length);
  if (targetLanguage === "es-AR") {
    // These workbook entries name narrow betting concepts. Their everyday
    // English senses in editorial copy must not become mandatory translations.
    if (entry.id === 176 && !/\b(?:even|odd)\s+(?:number|odds|total|score|goals?)\b/iu.test(source)) return false;
    if (entry.id === 365 && /\bsome\s+$/iu.test(before)) return false;
    if (entry.id === 210 && !/\b(?:casino|slot|table|video)\s+games?\b/iu.test(source)) return false;
    if (entry.id === 356 && /\btakes?\s+$/iu.test(before)) return false;
    if (entry.id === 165 && /\b(?:a|in)\s+$/iu.test(before) && /\b(?:basketball|football|match|game)\b/iu.test(source)) return false;
    if (entry.id === 410 && /^scores?$/iu.test(match[0]) && /\b(?:scores? are|scores? were|scores? remain)\b/iu.test(source)) return false;
    if (entry.id === 423 && /\bset\s+(?:a|to|at|the|of|on|by)\b/iu.test(source)) return false;
    if (entry.id === 226 && /^[- ]time\b/iu.test(after)) return false;
    if (entry.id === 67 && /\b(?:can|could|to|will|may|you)\s+$/iu.test(before)) return false;
  }
  if (["uz", "uzb"].includes(targetLanguage) && [67, 521].includes(entry.id) &&
      /\b(?:your|my|our|their|his|her|this|that|each|a|an|the|of)\s+$/iu.test(before)) return false;
  if (entry.sourceTerm?.toLowerCase() === "header" && /^\s*header\s*(?::|$)/iu.test(source)) return false;
  if (entry.sourceTerm?.toLocaleLowerCase() === "account" && /\b(?:take|takes|taking|taken|took)\s+into\s+$/iu.test(before)) return false;
  if (entry.id === 285 && /^\s+of\b/iu.test(after)) return false;
  if (entry.id === 641 && targetLanguage === "uk") return false;
  if (entry.id === 506 && targetLanguage === "uk") return false;
  if (entry.id === 196 && /\bBig Bass Football Bonanza\b/iu.test(source)) return false;
  if (entry.id === 485 && /\b(?:can|could|to|will|may)\s+track\b/iu.test(source)) return false;
  if (entry.id === 190 && /^\s+(?:in|higher\s+on)\b/iu.test(after)) return false;
  if (entry.id === 382 && /^\s+bets?\b/iu.test(after)) return false;
  if (entry.id === 172 && !/\b(curling|bowls)\b/iu.test(source)) return false;
  if (entry.id === 406 && !/\b(cricket|baseball|innings|batsman|bowler)\b/iu.test(source)) return false;
  if (entry.id === 353 && targetLanguage === "az" && !/\b(?:hockey|[123](?:st|nd|rd)\s+period)\b/iu.test(source)) return false;
  if (entry.id === 353 && ["uz", "uzb"].includes(targetLanguage) &&
      !/\b(?:ball hockey|beach soccer|floorball|ice hockey|[123](?:st|nd|rd)\s+period)\b/iu.test(source)) return false;
  if (entry.id === 210 && ["uz", "uzb"].includes(targetLanguage) && !/\btoto\b/iu.test(source)) return false;
  if (entry.id === 48 && /\bstraight\s+away\b/iu.test(source)) return false;
  if (entry.id === 177 && /\bin the event of\b/iu.test(source)) return false;
  if (entry.id === 356 && /^\s+(?:a|an|any|at least|single|pre-match|live|accumulators?|bets?|wagers?)\b/iu.test(after)) return false;
  if (entry.id === 334 && (/\bturn(?:ed|ing|s)?\s+$/iu.test(before) ||
      !/\bover\s*(?:\d+(?:[.,]\d+)?|\/\s*under)\b/iu.test(source))) return false;
  if (entry.id === 500 && !/(?:\bunder\s+\d+(?:[.,]\d+)?\b|\bover\s*\/\s*under\b|\btotal\s+under\b)/iu.test(source)) return false;
  if (entry.id === 521 && ["ru", "es", "es-AR", "uz", "uzb"].includes(targetLanguage) &&
      (/^wagers$/iu.test(match[0]) || /\b(?:a|the|void)\s+$/iu.test(before))) return false;
  if (entry.id === 392 && /\breserves?\s+the\s+right\b/iu.test(source)) return false;
  if (entry.id === 598 && /\btime\s+frames?\b/iu.test(source)) return false;
  if (entry.id === 130 && /\b(?:will|shall|be|is|are)\s+(?:be\s+)?credited\b/iu.test(source)) return false;
  return true;
}

function glossaryGroups(rows, from, to) {
  let languages = compiledGlossaries.get(rows);
  if (!languages) { languages = new Map(); compiledGlossaries.set(rows, languages); }
  const key = `${from}:${to}`;
  if (languages.has(key)) return languages.get(key);
  const groups = new Map();
  for (const row of rows) {
    const sourceTerm = row.terms?.[from]?.trim();
    const targetTerm = row.terms?.[to]?.trim();
    if (!sourceTerm) continue;
    const termKey = sourceTerm.toLocaleLowerCase();
    if (!groups.has(termKey)) groups.set(termKey, { sourceTerm, entries: [] });
    groups.get(termKey).entries.push({ id: row.id, sourceTerm, targetTerm,
      sourceRoot: row.roots?.[from], targetRoot: row.roots?.[to] });
  }
  const prepared = [...groups.values()].sort((a, b) => b.sourceTerm.length - a.sourceTerm.length).map((group) => ({
    ...group,
    needles: [...new Set([group.sourceTerm, ...group.entries.map((entry) => entry.sourceRoot || deriveGlossaryRoot(entry.sourceTerm, from)),
      ...(from === "en-GB" && /[^aeiou]y\b/iu.test(group.sourceTerm) ? [group.sourceTerm.replace(/y\b/iu, "")] : [])]
      .filter(Boolean).map((term) => term.split(/[ \u00a0-]/u)[0].toLocaleLowerCase()))],
    patterns: [phrasePattern(group.sourceTerm, /^[\p{Lu}\p{N}]{2,5}$/u.test(group.sourceTerm)),
      ...(from === "en-GB" && group.sourceTerm.toLocaleLowerCase() === "turn over"
        ? [/(?<![\p{L}\p{N}])turn(?:ed|ing|s)?\s+over(?![\p{L}\p{N}])/giu] : []),
      ...group.entries.map((entry) =>
      glossaryRootPattern(entry.sourceRoot === undefined ? deriveGlossaryRoot(entry.sourceTerm, from) : entry.sourceRoot,
        entry.sourceTerm, from)).filter(Boolean)]
  }));
  languages.set(key, prepared);
  return prepared;
}

export function checkGlossary(source, target, sourceLanguage, targetLanguage, rows = getGlossaryRows()) {
  if (sourceLanguage !== glossarySourceLanguage(targetLanguage) || !GLOSSARY_LANGUAGES[targetLanguage]) return [];
  const from = GLOSSARY_LANGUAGES[sourceLanguage];
  const to = GLOSSARY_LANGUAGES[targetLanguage];
  const matched = [];
  const occupied = [];
  const sourceProse = maskLinks(source);
  const targetProse = maskLinks(target);
  const foldedSource = sourceProse.toLocaleLowerCase();
  for (const group of glossaryGroups(rows, from, to)) {
    if (!group.needles.some((needle) => foldedSource.includes(needle))) continue;
    const sourceMatches = group.patterns.flatMap((pattern) => [...sourceProse.matchAll(pattern)])
      .sort((a, b) => a.index - b.index || b[0].length - a[0].length);
    for (const match of sourceMatches) {
      const start = match.index ?? 0;
      const end = start + match[0].length;
      // The sports noun "set" is unrelated to the phrasal verb "set up".
      if (group.sourceTerm.toLocaleLowerCase() === "set" && /^\s+up\b/iu.test(sourceProse.slice(end))) continue;
      if (occupied.some((range) => start < range.end && end > range.start)) continue;
      occupied.push({ start, end });
      const exactEntries = group.entries.filter((entry) => entry.sourceTerm === match[0]);
      const entries = (exactEntries.length ? exactEntries : group.entries)
        .filter((entry) => entry.targetTerm && glossarySenseApplies(entry, sourceProse, match, to));
      const expectedTerms = [...new Set(entries.map((entry) => entry.targetTerm).filter(Boolean))];
      if (!expectedTerms.length) continue;
      if (entries.some((entry) => targetTermMatch(targetProse, entry, to, true))) continue;
      const caseOnlyMatch = entries.map((entry) => targetTermMatch(targetProse, entry, to, false)).find(Boolean);
      const enforceCase = Boolean(exactEntries.length) && !entries.some((entry) => entry.id === 6) &&
        (/[\p{Lu}]/u.test(match[0]) || expectedTerms.some((term) => /[\p{Lu}]/u.test(term)));
      if (caseOnlyMatch) {
        if (to === "es-AR" && entries.some((entry) => entry.id === 367) &&
            /^[\p{Lu}]/u.test(match[0]) && /\bpopulares\b/u.test(caseOnlyMatch[0])) continue;
        // A capitalized source term can legitimately capitalize an inflected
        // translation even when the glossary lists its lowercase lemma.
        if (/^\p{Lu}/u.test(match[0]) && /^\p{Lu}/u.test(caseOnlyMatch[0]) &&
            expectedTerms.some((term) => /^\p{Ll}/u.test(term))) continue;
        const sentenceStartCapital = /(?:^|[.!?]\s*)$/u.test(target.slice(0, caseOnlyMatch.index).trimEnd()) &&
          /^[\p{Lu}][\p{Ll}]/u.test(caseOnlyMatch[0]) &&
          expectedTerms.some((term) => /^[\p{Ll}]/u.test(term));
        if (!enforceCase || sentenceStartCapital) continue;
        matched.push(createIssue({
          error_type: "GLOSSARY_CASE_MISMATCH", pool: "Terminology", severity: "Minor",
          location_in_source: location(start, end),
          location_in_target: location(caseOnlyMatch.index, caseOnlyMatch.index + caseOnlyMatch[0].length),
          glossary: { sourceTerm: match[0], expectedTerms, actualTerm: caseOnlyMatch[0], rows: entries.map((entry) => entry.id) },
          explanation: `Glossary translation has the wrong letter case. Expected: ${expectedTerms.join(" / ")}; found: ${caseOnlyMatch[0]}.`
        }));
        continue;
      }
      matched.push(createIssue({
        error_type: "GLOSSARY_TRANSLATION_MISSING", pool: "Terminology", severity: "Major",
        location_in_source: location(start, end),
        // There is no reliable target span when the expected term is absent.
        // Never select an unrelated word based on its approximate position.
        location_in_target: location(0, 0),
        glossary: { sourceTerm: match[0], expectedTerms, rows: entries.map((entry) => entry.id) },
        explanation: `Glossary term “${match[0]}” has no listed translation in this target passage. Expected: ${expectedTerms.join(" / ")}.`
      }));
    }
  }
  return matched;
}

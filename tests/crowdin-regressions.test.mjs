import assert from "node:assert/strict";
import { runRuleEngine } from "../src/engine.js";
import { checkGlossary, getGlossaryRows } from "../src/glossary.js";

const rows = getGlossaryRows();
const check = (source, target, options = {}) => runRuleEngine({
  source, target, sourceLanguage: "en", targetLanguage: "az", glossaryRows: rows, ...options
});
const kinds = (issues) => issues.map((issue) => issue.error_type);

const clockSource = "Runs today until 23:59 GMT";
const clockTarget = "Bu gün saat 03:59-dək GMT+4 (23:59 GMT) davam edir";
const clockIssues = check(clockSource, clockTarget);
assert.deepEqual(kinds(clockIssues), ["RELATIVE_DAY_MISMATCH"]);
assert.equal(clockTarget.slice(clockIssues[0].location_in_target.start, clockIssues[0].location_in_target.end), "Bu gün");
assert.equal(check(clockSource, "Sabah saat 03:59-dək GMT+4 (23:59 GMT) davam edir")
  .some((issue) => issue.error_type === "RELATIVE_DAY_MISMATCH"), false);

assert.deepEqual(checkGlossary("under these Rules", "bu Qaydalar çərçivəsində", "en", "az", rows), []);
assert.equal(checkGlossary("Under 2.5", "2.5 aşağı", "en", "az", rows)
  .some((issue) => issue.glossary?.sourceTerm?.toLowerCase() === "under"), true);
assert.deepEqual(checkGlossary("Play slot games in the Casino", "Kazinoda slot oyunlar oynayın", "en", "az", rows), []);
assert.deepEqual(checkGlossary("another active Bonus in the Casino", "Kazinoda başqa aktiv bonusunuz", "en", "az", rows), []);
assert.equal(checkGlossary("Winnings must be turned over 35 times", "Uduşlar 35 dəfə mərc üçün istifadə edilməlidir", "en", "az", rows)
  .some((issue) => ["over", "turn over"].includes(issue.glossary?.sourceTerm?.toLowerCase())), false);

const missing = checkGlossary("Casino", "başqa söz", "en", "az", rows)
  .find((issue) => issue.error_type === "GLOSSARY_TRANSLATION_MISSING");
assert.deepEqual(missing.location_in_target, { start: 0, end: 0 });

assert.deepEqual(check("https://example.com/account/deposit", "https://example.com/az/account/deposit"), []);
assert.deepEqual(check("file:///C:\\casino\\launch\\53254%3fmode=real", "file:///C:\\casino\\launch\\53254%3fmode=real"), []);
assert.equal(check("Open https://example.com/account/deposit", "Açın https://example.com/az/account/deposit")
  .some((issue) => ["account", "deposit"].includes(issue.glossary?.sourceTerm?.toLowerCase())), false);

const spacedAmount = check("Receive €5", "10\u00a0₼ alın");
assert.equal(spacedAmount.some((issue) => issue.error_type === "CURRENCY_FORMAT"), false);
assert.equal(spacedAmount.some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), true);
assert.equal(check("Receive €5", "10₼ alın").some((issue) => issue.error_type === "CURRENCY_FORMAT"), true);

const crossLanguage = (source, target, sourceLanguage, targetLanguage) =>
  runRuleEngine({ source, target, sourceLanguage, targetLanguage, glossaryRows: rows });
assert.equal(crossLanguage("Runs from 3<0>rd</0> until 19<1>th</1> July*",
  "Acontece de 2<0></0> a 19<1></1> de julho.*", "en", "pt-BR")
  .some((issue) => issue.error_type === "NUMBER_MISMATCH"), true);
assert.equal(crossLanguage("Prize pool:<0> €1,750 and 2,700 Free Spins</0>",
  "Bote de premios:<0> 1.750.000 CLP y 2.700 GG</0>", "en", "es")
  .some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);
assert.equal(crossLanguage("Prize pool:<0> €1,750 and 2,700 Free Spins</0>",
  "Bote de premios:<0> 1.750.000 CLP y 2.700 GG</0>", "en", "es")
  .some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), true);
assert.deepEqual(checkGlossary("The Free Spins will be awarded in Big Bass Football Bonanza",
  "Los Giros Gratis se premiarán en Big Bass Football Bonanza", "en", "es", rows), []);
assert.deepEqual(checkGlossary("Winnings from Free Spins are available",
  "Os ganhos dos Giros Grátis estão disponíveis", "en", "pt-BR", rows), []);
assert.deepEqual(checkGlossary("Игроки получат бонус от акции",
  "Гравці отримають бонус від акції", "ru", "uk", rows), []);
assert.deepEqual(checkGlossary("Mbet проверяет данные о транзакциях",
  "Mbet перевіряє дані про транзакції", "ru", "uk", rows), []);
assert.equal(crossLanguage("Акция действует 3 дня.", "Акція діє протягом трьох днів.", "ru", "uk")
  .some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);
assert.equal(crossLanguage("Акция действует 4 дня.", "Акція діє протягом трьох днів.", "ru", "uk")
  .some((issue) => issue.error_type === "NUMBER_MISMATCH"), true);
assert.deepEqual(checkGlossary("another active Bonus in the Casino",
  "Казинода бошқа фаол бонусингиз", "en", "uz-Cyrl", rows), []);

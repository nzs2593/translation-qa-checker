import assert from "node:assert/strict";
import { runRuleEngine } from "../src/engine.js";
import { checkGlossary } from "../src/glossary.js";

const check = (source, target, sourceLanguage, targetLanguage) =>
  runRuleEngine({ source, target, sourceLanguage, targetLanguage, glossaryRows: [] });
const numbers = (...args) => check(...args).filter(issue => ["NUMBER_MISMATCH", "NUMBER_WORD_JOINED"].includes(issue.error_type));

for (const [digits, words, locale] of [
  ["6", "Six", "en"], ["5", "five", "en"], ["6", "шесть", "ru"], ["6", "шість", "uk"],
  ["6", "seis", "es"], ["6", "seis", "es-AR"], ["6", "seis", "pt-BR"], ["6", "šest", "hr"],
  ["6", "altı", "az"], ["6", "seks", "da"], ["6", "зургаа", "mn"],
  ["6", "olti", "uz-Latn"], ["6", "олти", "uz-Cyrl"], ["250", "two hundred and fifty", "en"],
  ["27000", "veintisiete mil", "es"], ["65", "шестьдесят пять", "ru"]
]) {
  assert.deepEqual(numbers(digits, words, "ru", locale), [], words);
  assert.deepEqual(numbers(words, digits, locale, "ru"), [], words);
}
assert.deepEqual(numbers("6 приставок PlayStation 5 Pro", "Six PlayStation 5 Pro consoles", "ru", "en"), []);
assert.deepEqual(numbers("золотой слиток 250 г", "250g gold bar", "ru", "en"), []);
assert.equal(numbers("250 г", "260g", "ru", "en")[0].error_type, "NUMBER_MISMATCH");
assert.equal(numbers("6", "six thousand", "ru", "en").length, 1);
assert.equal(numbers("6 и 6", "six", "ru", "en").length, 1);
const wrong = numbers("6 приставок PlayStation 5", "7 PlayStation 5 consoles", "ru", "en")[0];
assert.deepEqual(wrong.location_in_target, { start: 0, end: 1 });
assert.deepEqual(numbers("07:00 GMT on 27 November", "27 ноябрь соат 12:00 GMT+5 (07:00 GMT)", "en", "uz-Cyrl"), []);
assert.equal(numbers("07:00 GMT on 27 November", "28 ноябрь соат 12:00 GMT+5", "en", "uz-Cyrl").length, 1);
for (const locale of ["es", "es-AR"]) {
  const rows = [{ id: 10000, terms: { "en-GB": "qualifying", [locale]: "válido" }, roots: { [locale]: "válid" } }];
  for (const word of ["válido", "válid", "válidas"]) assert.deepEqual(checkGlossary("qualifying", word, "en", locale, rows), []);
  for (const word of ["inválidas", "válidamente"]) assert.equal(checkGlossary("qualifying", word, "en", locale, rows).length, 1);
  assert.deepEqual(checkGlossary("wager", "apostamos", "en", locale,
    [{ id: 10001, terms: { "en-GB": "wager", [locale]: "apostar" } }]), []);
}
for (const [source, target] of [
  ["Click", "босинг"], ["Bonus Balance", "Бонус балансингизга"], ["balance", "балансингизга"],
  ["Transfer", "ўтказинг"], ["Transfer", "ўтказишингиз"], ["Free Bet", "фрибетнинг"],
  ["Terms and Conditions", "шартлари ва қоидаларига"], ["your bet", "ставкангиз"],
  ["Header:", "Header:"], ["Get set up for the festive season", "Байрам мавсумига тайёрланинг"]
]) assert.deepEqual(checkGlossary(source, target, "en", "uz-Cyrl").filter(i => i.error_type === "GLOSSARY_TRANSLATION_MISSING"), [], source);
assert.deepEqual(checkGlossary("https://example.com/account", "https://example.com/uz", "en", "uz-Cyrl"), []);
assert.equal(check("Bet and Get", '"O\'ynang va oling"', "en", "uz-Latn").some(i => i.error_type.startsWith("QUOTATION")), false);
for (const [target, locale] of [["$\u00a010", "pt-BR"], ["1000\u00a0USD", "uz-Cyrl"]]) {
  assert.equal(check("$10", target, "en", locale).some(i => i.error_type === "CURRENCY_FORMAT"), false);
}

import assert from "node:assert/strict";
import test from "node:test";
import { runRuleEngine } from "../src/engine.js";
import { getGlossaryRows } from "../src/glossary.js";
import { BASE_LANGUAGE_PROFILES, validLanguageProfile } from "../src/profiles.js";
import { CROATIAN_TERMS } from "../src/croatian-glossary-data.js";

const issues = (source, target, targetLanguage) => runRuleEngine({
  source, target, sourceLanguage: "en", targetLanguage
}).map((issue) => issue.error_type);

test("Croatian terminology base and profile are available", () => {
  assert.equal(CROATIAN_TERMS.length, 394);
  assert.equal(validLanguageProfile(BASE_LANGUAGE_PROFILES.hr), true);
  assert.ok(getGlossaryRows().some((row) => row.terms["en-GB"] === "Asian handicap" && row.terms.hr));
});

test("Croatian examples retain betting decimals, dates, and equivalent euro notation", () => {
  assert.deepEqual(issues("Asian handicap +1.5", "azijski hendikep +1.5", "hr"), []);
  assert.deepEqual(issues("Earn €100", "Zaradite 100 EUR", "hr"), []);
  assert.deepEqual(issues("Bonus of up to $250", "Bonus do najviše 250 USD", "hr"), []);
  assert.deepEqual(issues("25%", "25\u00a0%", "hr"), []);
  assert.deepEqual(issues("17/3/2026", "17. 3. 2026.", "hr"), []);
});

test("Argentine basketball editorial copy is not flagged as glossary terminology", () => {
  assert.deepEqual(issues("Basketball Betting", "Apuestas de básquetbol", "es-AR"), []);
  assert.deepEqual(issues(
    "Basketball is played by millions of people around the world, and even more follow it.",
    "Millones de personas en todo el mundo juegan al básquetbol y son todavía más las que lo siguen.",
    "es-AR"
  ), []);
  assert.deepEqual(issues(
    "A basketball match can’t end in a draw.",
    "Un partido de básquetbol no puede terminar en empate.",
    "es-AR"
  ), []);
  assert.deepEqual(issues(
    "For example, if the favourite is given a -8.5 handicap, they must win by a margin of at least nine points for the bet to be successful.",
    "Por ejemplo, si el favorito tiene un hándicap de -8.5, debe ganar por un margen de al menos nueve puntos para que la apuesta sea ganadora.",
    "es-AR"
  ), []);
});

test("Croatian prose and currency have distinct grouping conventions", () => {
  for (const [source, target] of [["1,234", "1234"], ["1,234", "1.234"], ["12,345", "12 345"],
      ["12,345.50", "12.345,50"], ["€1,000", "1000 EUR"], ["€9,999.50", "9999,50 EUR"], ["€10,000", "10.000 EUR"]]) {
    assert.deepEqual(issues(source, target, "hr"), []);
  }
  assert.ok(issues("1,234", "1 234", "hr").includes("NUMBER_FORMAT"));
  for (const formatted of ["1.000 EUR", "1 000 EUR", "1.000,50 EUR"]) {
    assert.ok(issues("€1,000", formatted, "hr").includes("CURRENCY_NUMBER_FORMAT"));
  }
  assert.ok(issues("€12,345", "12 345 EUR", "hr").includes("CURRENCY_NUMBER_FORMAT"));
  assert.ok(issues("1,234", "1235", "hr").includes("NUMBER_MISMATCH"));
});

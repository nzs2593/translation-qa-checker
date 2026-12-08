import assert from "node:assert/strict";
import { applyBulkChanges, applyChange, applyLanguageRuleChange, applyTimezoneChange, codeHash } from "../collab-worker/index.js";
import { LANGUAGE_PROFILES, setSharedLanguageRules } from "../src/profiles.js";
import { expectedTimezone, selectedSeasonOffsetMinutes } from "../src/timezone-rules.js";

const base = { schema: "checkform-shared-glossary-v1", version: 1, updatedAt: null,
  overrides: {}, rootOverrides: {}, customRows: [] };
const replace = { mode: "replace", rowId: 7, language: "es-AR", sourceTerm: "account",
  previous: "cuenta", value: "cuenta personal", root: "cuent", baseVersion: 1 };
const first = applyChange(structuredClone(base), replace, "zakharov.n");
assert.equal(first.data.overrides[7]["es-AR"], "cuenta personal");
assert.equal(first.data.rootOverrides[7]["es-AR"], "cuent");
assert.equal(first.audit.actor, "zakharov.n");
assert.equal(first.data.version, 2);
assert.throws(() => applyChange(structuredClone(first.data), replace, "sitnikova.r"), /обновлён/u);
const addition = applyChange(structuredClone(first.data), { ...replace, mode: "add", baseVersion: 2,
  value: "otra cuenta", root: null }, "zyryanova.k");
assert.equal(addition.data.customRows[0].terms["es-AR"], "otra cuenta");
assert.equal(addition.data.customRows[0].terms["en-GB"], "account");
assert.equal(addition.data.version, 3);
const newTerm = applyChange(structuredClone(addition.data), { mode: "new", rowId: 0, language: "az",
  sourceTerm: "test phrase", previous: "", value: "sınaq ifadəsi", root: "sınaq ifad", baseVersion: 3 }, "sitnikova.r");
assert.equal(newTerm.data.customRows.at(-1).terms.az, "sınaq ifadəsi");
assert.equal(newTerm.data.customRows.at(-1).terms["en-GB"], "test phrase");
assert.equal(newTerm.audit.rowId, newTerm.data.customRows.at(-1).id);
const uzbekRoot = applyChange(structuredClone(base), { mode: "replace", rowId: 9, language: "uz",
  sourceTerm: "account details", previous: "hisob ma'lumotlari", value: "hisob ma’lumotlari",
  root: "hisob ma’lumot", baseVersion: 1 }, "zakharov.n");
assert.equal(uzbekRoot.data.rootOverrides[9].uz, "hisob ma’lumot");
assert.throws(() => applyChange(structuredClone(first.data), { ...replace, baseVersion: 2,
  sourceTerm: "wrong" }, "zakharov.n"), /Исходный/u);
assert.throws(() => applyChange(structuredClone(first.data), { ...replace, baseVersion: 2,
  previous: "wrong" }, "zakharov.n"), /Перевод/u);
assert.equal(await codeHash("ABCD-EFGH-1234-5678-90XX", "test-pepper"),
  await codeHash("abcdefgh1234567890xx", "test-pepper"));
const timezones = { schema: "checkform-shared-timezones-v1", version: 1, updatedAt: null, overrides: {} };
const timezoneEdit = { language: "az", rule: { mode: "fixed", label: "GMT", offsetMinutes: 240 }, baseVersion: 1 };
const changedTimezone = applyTimezoneChange(structuredClone(timezones), timezoneEdit, "zakharov.n");
assert.equal(changedTimezone.data.version, 2);
assert.equal(changedTimezone.data.overrides.az.offsetMinutes, 240);
assert.equal(changedTimezone.audit.actor, "zakharov.n");
const manualSummer = applyTimezoneChange(structuredClone(timezones), { language: "da", baseVersion: 1,
  rule: { mode: "seasonal", label: "GMT", offsetMinutes: 0, zone: "Europe/Copenhagen", season: "summer" } }, "zakharov.n");
assert.equal(manualSummer.data.overrides.da.season, "summer");
const spanishSeason = applyTimezoneChange(structuredClone(timezones), { language: "es", baseVersion: 1,
  rule: { mode: "seasonal", label: "GMT", offsetMinutes: 0, zone: "Europe/Madrid", season: "auto" } }, "zakharov.n");
assert.equal(spanishSeason.data.overrides.es.zone, "Europe/Madrid");
const customUzbekSeason = applyTimezoneChange(structuredClone(timezones), { language: "uz-Latn", baseVersion: 1,
  rule: { mode: "seasonal", label: "GMT", offsetMinutes: 0, zone: "Asia/Tashkent", season: "summer",
    winterOffsetMinutes: 240, summerOffsetMinutes: 300 } }, "sitnikova.r");
assert.equal(customUzbekSeason.audit.actor, "sitnikova.r");
assert.equal(customUzbekSeason.data.overrides["uz-Latn"].winterOffsetMinutes, 240);
assert.equal(selectedSeasonOffsetMinutes(customUzbekSeason.data.overrides["uz-Latn"], Date.UTC(2026, 0, 15)), 300);
assert.equal(expectedTimezone({ ...customUzbekSeason.data.overrides["uz-Latn"], season: "winter" },
  { name: "GMT", offsetMinutes: 0 }, Date.UTC(2026, 6, 15)).offsetMinutes, 240);
assert.throws(() => applyTimezoneChange(structuredClone(timezones), { language: "da", baseVersion: 1,
  rule: { mode: "seasonal", label: "GMT", offsetMinutes: 0, zone: "Europe/Copenhagen", season: "spring" } }, "zakharov.n"), /Некорректное/u);
assert.throws(() => applyTimezoneChange(structuredClone(changedTimezone.data), timezoneEdit, "sitnikova.r"), /обновлена/u);
assert.throws(() => applyTimezoneChange(structuredClone(timezones), { ...timezoneEdit, rule: { ...timezoneEdit.rule, offsetMinutes: 900 } }, "zakharov.n"), /Некорректное/u);
const batch = applyBulkChanges(structuredClone(base), { baseVersion: 1, changes: [replace,
  { mode: "add", rowId: 7, language: "es-AR", sourceTerm: "account", value: "otra cuenta", root: null }] }, "zakharov.n");
assert.equal(batch.data.version, 3);
assert.equal(batch.data.customRows[0].terms["es-AR"], "otra cuenta");
assert.equal(batch.audit.count, 2);
assert.throws(() => applyBulkChanges(structuredClone(base), { baseVersion: 1, changes: [replace,
  { mode: "replace", rowId: 7, language: "es-AR", sourceTerm: "account", previous: "wrong", value: "bad" }] }, "zakharov.n"), /Перевод/u);
const languageRules = { schema: "checkform-shared-language-rules-v1", version: 1, updatedAt: null, profiles: {} };
const french = { ...LANGUAGE_PROFILES.es, label: "French", defaultTimezoneZone: "Europe/Paris" };
const frenchChange = applyLanguageRuleChange(structuredClone(languageRules), { code: "fr", profile: french, baseVersion: 1 }, "afonina.v");
assert.equal(frenchChange.data.profiles.fr.label, "French");
assert.equal(frenchChange.audit.actor, "afonina.v");
assert.equal(setSharedLanguageRules(frenchChange.data), true);
assert.equal(LANGUAGE_PROFILES.fr.grouping, ".");
assert.equal(applyTimezoneChange(structuredClone(timezones), { language: "fr", baseVersion: 1,
  rule: { mode: "seasonal", label: "GMT", offsetMinutes: 0, zone: "Europe/Paris", season: "auto" } }, "morokhina.i").data.overrides.fr.zone, "Europe/Paris");
assert.throws(() => applyLanguageRuleChange(structuredClone(frenchChange.data), { code: "fr", profile: french, baseVersion: 1 }, "zakharov.n"), /обновлена/u);
assert.equal(setSharedLanguageRules(languageRules), true);
console.log("Collaboration worker tests passed");

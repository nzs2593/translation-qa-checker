import assert from "node:assert/strict";
import { checkDatesAndTime, parseTemporal, parseTemporals } from "../src/dates-time.js";
import { getProfile } from "../src/profiles.js";
import { getTimezoneRule, selectedSeasonOffsetMinutes, setSharedTimezoneRules } from "../src/timezone-rules.js";
import { issueDescription } from "../src/i18n.js";

const profile = { dateOrder: "YMD", language: "en" };

assert.equal(setSharedTimezoneRules({ schema: "checkform-shared-timezones-v1", version: 2,
  overrides: { az: { mode: "fixed", label: "GMT", offsetMinutes: 180 } } }), true);
assert.equal(getTimezoneRule("az").offsetMinutes, 180);
assert.equal(setSharedTimezoneRules({ schema: "checkform-shared-timezones-v1", version: 3,
  overrides: { az: { mode: "fixed", label: "GMT", offsetMinutes: 900 } } }), false);
assert.equal(getTimezoneRule("az").offsetMinutes, 180);
assert.equal(setSharedTimezoneRules({ schema: "checkform-shared-timezones-v1", version: 1, overrides: {} }), true);

assert.equal(parseTemporal("20:59 GMT").timezone.offsetMinutes, 0);
assert.equal(parseTemporal("17:59 GMT-3").timezone.offsetMinutes, -180);
assert.equal(checkDatesAndTime("20:59 GMT", "17:59 GMT-3", { sourceProfile: profile, targetProfile: profile }).length, 0);
assert.equal(checkDatesAndTime("20:59 GMT", "17:59", { sourceProfile: profile, targetProfile: profile })[0].error_type, "TIMEZONE_MISSING");
assert.equal(checkDatesAndTime("20:59 GMT", "20:59 GMT-3", { sourceProfile: profile, targetProfile: profile })[0].error_type, "TIMEZONE_MISMATCH");
assert.equal(checkDatesAndTime("20:59 GMT", "21:00 GMT", { sourceProfile: profile, targetProfile: profile })[0].error_type, "DATETIME_MISMATCH");
assert.equal(checkDatesAndTime("2026-08-27 20:59 GMT", "27.08.2026 17:59 GMT-3", { sourceProfile: { dateOrder: "YMD", language: "en" }, targetProfile: { dateOrder: "DMY", language: "ru" } }).length, 0);
assert.equal(checkDatesAndTime("2026-08-27", "27.08.2026", { sourceProfile: { dateOrder: "YMD", language: "en" }, targetProfile: { dateOrder: "DMY", language: "ru" } }).length, 0);
assert.equal(checkDatesAndTime("2026-08-27", "28.08.2026", { sourceProfile: { dateOrder: "YMD", language: "en" }, targetProfile: { dateOrder: "DMY", language: "ru" } })[0].error_type, "DATE_MISMATCH");
assert.equal(checkDatesAndTime("00:01 GMT on 01/07/2026", "21:01 GMT-3 del 30/06/2026", { sourceProfile: { dateOrder: "DMY", language: "en" }, targetProfile: { dateOrder: "DMY", language: "es" } }).length, 0);
assert.equal(checkDatesAndTime("00:01 GMT on 01/07/2026", "21:01 GMT-3 del 31/06/2026", { sourceProfile: { dateOrder: "DMY", language: "en" }, targetProfile: { dateOrder: "DMY", language: "es" } })[0].error_type, "INVALID_DATE");

const english = { dateOrder: "DMY", language: "en" };
const spanish = { dateOrder: "DMY", language: "es" };
const sourceRange = "between 00:01 GMT on 01/07/2026 and 23:59 GMT on 30/06/2027";
const targetRange = "entre las 21:01 GMT-3 del 30/06/2026 y las 20:59 GMT-3 del 30/06/2027 (las 00:01 GMT del 01/07/2026 y las 23:59 GMT del 30/06/2027)";
assert.equal(parseTemporals(sourceRange, english).length, 2);
assert.equal(parseTemporals(targetRange, spanish).length, 4);
assert.deepEqual(checkDatesAndTime(sourceRange, targetRange, { sourceProfile: english, targetProfile: spanish }), []);
assert.equal(checkDatesAndTime(sourceRange, targetRange.replace("21:01 GMT-3", "21:02 GMT-3"), { sourceProfile: english, targetProfile: spanish })[0].error_type, "DATETIME_MISMATCH");
assert.equal(checkDatesAndTime(sourceRange, targetRange.replace("20:59 GMT-3", "20:58 GMT-3"), { sourceProfile: english, targetProfile: spanish })[0].error_type, "TIME_MISMATCH");
assert.equal(checkDatesAndTime("00:30 GMT on 01/01/2027", "21:30 GMT-3 del 31/12/2026", { sourceProfile: english, targetProfile: spanish }).length, 0);
assert.equal(checkDatesAndTime("00:30 GMT on 01/03/2028", "21:30 GMT-3 del 29/02/2028", { sourceProfile: english, targetProfile: spanish }).length, 0);
assert.equal(checkDatesAndTime("00:30 GMT on 01/03/2027", "21:30 GMT-3 del 29/02/2027", { sourceProfile: english, targetProfile: spanish })[0].error_type, "INVALID_DATE");
const arRule = getTimezoneRule("es-AR");
const arSingleDateSource = "Qualifying bets must be settled before 20:59 GMT on 25/10/2026.";
const arSingleDateTarget = "Las apuestas válidas deben liquidarse antes de las 17:59 GMT-3 (20:59 GMT) del 25/10/2026.";
const arSingleDateOptions = { sourceProfile: english, targetProfile: getProfile("es-AR"), targetTimezoneRule: arRule };
assert.deepEqual(checkDatesAndTime(arSingleDateSource, arSingleDateTarget, arSingleDateOptions), []);
assert.equal(checkDatesAndTime(arSingleDateSource, arSingleDateTarget.replace("25/10/2026", "24/10/2026"), arSingleDateOptions)[0].error_type, "DATE_MISMATCH");
assert.equal(checkDatesAndTime(arSingleDateSource, arSingleDateTarget.replace("17:59 GMT-3", "18:59 GMT-3"), arSingleDateOptions)[0].error_type, "TIME_MISMATCH");
const ruRule = getTimezoneRule("ru");
const ukRule = getTimezoneRule("uk");
const brazilRule = getTimezoneRule("pt-BR");
for (const code of ["uz-Cyrl", "uz-Latn"]) {
  assert.deepEqual(checkDatesAndTime("20:59 GMT on 25/10/2026", "26.10.2026 saat 01:59 GMT+5", {
    sourceProfile: english, targetProfile: getProfile(code), targetTimezoneRule: getTimezoneRule(code)
  }), []);
}
assert.deepEqual(checkDatesAndTime("20:59 GMT on 25/10/2026", "2026/10/26 04:59 GMT+8", {
  sourceProfile: english, targetProfile: getProfile("mn"), targetTimezoneRule: getTimezoneRule("mn")
}), []);
for (const [code, sourceDate, expectedOffset, expectedClock] of [
  ["da", "15/01/2026", 1, "21:59"], ["da", "15/07/2026", 1, "21:59"],
  ["uk", "15/01/2026", 2, "22:59"], ["uk", "15/07/2026", 2, "22:59"]
]) {
  const sourceProfile = code === "uk" ? getProfile("ru") : english;
  const sourceClock = code === "uk" ? "23:59 МСК" : "20:59 GMT";
  const date = code === "uk" ? sourceDate.replaceAll("/", ".") : sourceDate;
  const targetDate = sourceDate.replaceAll("/", code === "uk" ? "." : "/");
  const options = { sourceProfile, targetProfile: getProfile(code), targetTimezoneRule: getTimezoneRule(code) };
  const expected = code === "uk" ? "22:59" : expectedClock;
  assert.deepEqual(checkDatesAndTime(`${sourceClock} on ${date}`, `${expected} GMT+${expectedOffset} on ${targetDate}`, options), [], `${code} ${date}`);
  assert.equal(checkDatesAndTime(`${sourceClock} on ${date}`, `${expected} GMT+${expectedOffset === 1 ? 2 : 1} on ${targetDate}`, options)[0].error_type, "TIMEZONE_OFFSET_MISMATCH");
}
const danishOptions = { sourceProfile: english, targetProfile: getProfile("da"), targetTimezoneRule: getTimezoneRule("da") };
const danishWinter = { mode: "seasonal", zone: "Europe/Copenhagen", label: "GMT", offsetMinutes: 0, season: "winter" };
const danishSummer = { ...danishWinter, season: "summer" };
assert.equal(selectedSeasonOffsetMinutes(danishWinter, Date.UTC(2026, 6, 15)), 60);
assert.equal(selectedSeasonOffsetMinutes({ mode: "seasonal", zone: "Europe/Copenhagen", season: "auto",
  winterOffsetMinutes: 0, summerOffsetMinutes: 180 }, Date.UTC(2026, 0, 15)), 0);
assert.equal(selectedSeasonOffsetMinutes({ mode: "seasonal", zone: "Europe/Copenhagen", season: "auto",
  winterOffsetMinutes: 0, summerOffsetMinutes: 180 }, Date.UTC(2026, 6, 15)), 180);
assert.equal(selectedSeasonOffsetMinutes(danishSummer, Date.UTC(2026, 0, 15)), 120);
assert.deepEqual(checkDatesAndTime("20:59 GMT on 15/01/2026", "22:59 GMT+2 on 15/01/2026", {
  sourceProfile: english, targetProfile: getProfile("da"), targetTimezoneRule: danishSummer
}), []);
assert.equal(checkDatesAndTime("20:59 GMT on 15/01/2026", "21:59 GMT+1 on 15/01/2026", {
  sourceProfile: english, targetProfile: getProfile("da"), targetTimezoneRule: danishSummer
})[0].error_type, "TIMEZONE_OFFSET_MISMATCH");
assert.deepEqual(checkDatesAndTime("23:30 GMT on 15/01/2026", "00:30 GMT+1 on 16/01/2026", danishOptions), []);
assert.equal(checkDatesAndTime("23:30 GMT on 15/01/2026", "00:30 GMT+1 on 15/01/2026", danishOptions)[0].error_type, "DATE_MISMATCH");
assert.deepEqual(checkDatesAndTime("20:59 GMT on 12/10/2026", "17:59 GMT-3 del 12/10/2026", { sourceProfile: english, targetProfile: spanish, targetTimezoneRule: arRule }), []);
assert.equal(checkDatesAndTime("20:59 GMT", "17:59 GMT -3", { sourceProfile: english, targetProfile: spanish, targetTimezoneRule: arRule })[0].error_type, "TIMEZONE_FORMAT");
assert.equal(checkDatesAndTime("20:59 GMT", "18:59 GMT-2", { sourceProfile: english, targetProfile: spanish, targetTimezoneRule: arRule })[0].error_type, "TIMEZONE_OFFSET_MISMATCH");
assert.equal(checkDatesAndTime("20:59 GMT", "17:59 UTC-3", { sourceProfile: english, targetProfile: spanish, targetTimezoneRule: arRule })[0].error_type, "TIMEZONE_LABEL_MISMATCH");
assert.deepEqual(checkDatesAndTime("09:00 GMT", "12:00 МСК", { sourceProfile: english, targetProfile: getProfile("ru"), targetTimezoneRule: ruRule }), []);
assert.deepEqual(checkDatesAndTime("12:00 МСК", "11:00 GMT+2", { sourceProfile: getProfile("ru"), targetProfile: getProfile("uk"), targetTimezoneRule: ukRule }), []);
assert.deepEqual(checkDatesAndTime("00:30 GMT on 01/03/2028", "21:30 GMT-3 del 29/02/2028", { sourceProfile: english, targetProfile: spanish, targetTimezoneRule: arRule }), []);
assert.deepEqual(checkDatesAndTime("00:01 GMT on 01/05/2023", "21:01 GMT-3 de 30/04/2023", { sourceProfile: english, targetProfile: getProfile("pt-BR"), targetTimezoneRule: brazilRule }), []);
assert.equal(parseTemporal("1st July 2026", english).date.month, 7);
assert.equal(parseTemporal("30 de junio de 2027", spanish).date.day, 30);
const argentine = { ...getProfile("es-AR"), language: "es" };
const parentheticalSource = "Qualifying bets must be settled before <0>20:59 GMT on 25/10/2026<1></0>.";
const parentheticalTarget = "Las apuestas válidas deben liquidarse antes de las <0>17:59 GMT-3 (20:59 GMT) del 25/10/2026<1></0>.";
assert.deepEqual(checkDatesAndTime(parentheticalSource, parentheticalTarget, {
  sourceProfile: english, targetProfile: argentine, targetTimezoneRule: arRule
}), []);
assert.deepEqual(checkDatesAndTime(parentheticalSource,
  parentheticalTarget.replace("(20:59 GMT) del", "(es decir, 20:59 GMT) del día"), {
    sourceProfile: english, targetProfile: argentine, targetTimezoneRule: arRule
  }), []);
assert.equal(checkDatesAndTime(parentheticalSource,
  parentheticalTarget.replace("(20:59 GMT) del 25/10/2026", "(es decir, 20:59 GMT) del día 26/10/2026"), {
    sourceProfile: english, targetProfile: argentine, targetTimezoneRule: arRule
  })[0].error_type, "DATE_MISMATCH");
assert.equal(checkDatesAndTime(parentheticalSource, parentheticalTarget.replace("25/10/2026", "26/10/2026"), {
  sourceProfile: english, targetProfile: argentine, targetTimezoneRule: arRule
})[0].error_type, "DATE_MISMATCH");
assert.deepEqual(checkDatesAndTime(sourceRange, targetRange, { sourceProfile: english, targetProfile: argentine }), []);
assert.equal(checkDatesAndTime("00:01 GMT on 01/07/2026", "22:01 GMT-2 del 30/06/2026", { sourceProfile: english, targetProfile: argentine })[0].error_type, "TIMEZONE_MISMATCH");

const azRule = getTimezoneRule("az");
const azSource = "20:01 GMT on 25/11/2026 and 00:59 GMT on 14/01/2027";
const azCorrect = "26.11.2026-cı il saat 00:01 GMT+4-dən 14.01.2027-ci il saat 04:59 GMT+4-dək (25.11.2026 saat 20:01 GMT-dən 14.01.2027 saat 00:59 GMT-dək)";
const azOptions = { sourceProfile: english, targetProfile: getProfile("az"), targetTimezoneRule: azRule };
const azPromotionSource = "This promotion will run from <0>09:00 GMT on 02/10/2026 until 20:59 GMT on 25/10/2026</0>.";
const azPromotionTarget = "Bu kampaniya <0>02.10.2026 tarixində saat 13:00 GMT+4-dən 26.10.2026 tarixində saat 00:59 GMT+4-dək (02.10.2026 tarixində saat 09:00 GMT-dən 25.10.2026 tarixində saat 20:59 GMT-dək)</0> davam edəcək.";
assert.equal(parseTemporals(azPromotionTarget, getProfile("az")).filter((item) => item.date && item.hasTime).length, 4);
assert.deepEqual(checkDatesAndTime(azPromotionSource, azPromotionTarget, azOptions), []);
assert.equal(checkDatesAndTime(azPromotionSource, azPromotionTarget.replace("26.10.2026 tarixində", "25.10.2026 tarixində"), azOptions)[0].error_type, "DATE_MISMATCH");
assert.equal(checkDatesAndTime(azPromotionSource, azPromotionTarget.replace("13:00 GMT+4", "14:00 GMT+4"), azOptions)[0].error_type, "TIME_MISMATCH");
assert.equal(checkDatesAndTime(azPromotionSource, azPromotionTarget.replace("GMT+4-dən", "GMT +4-dən"), azOptions)[0].error_type, "TIMEZONE_FORMAT");
const accasSource = "This promotion will run from 09:00 GMT on 02/10/2026 until 20:59 GMT on 25/10/2026.";
const accasTarget = "Bu kampaniya 02.10.2026 tarixində saat 13:00 GMT+4-dən 26.10.2026 tarixində saat 00:59 GMT+4-dək (02.10.2026 tarixində saat 09:00 GMT-dən 25.10.2026 tarixində saat 20:59 GMT-dək) davam edəcək.";
assert.deepEqual(checkDatesAndTime(accasSource, accasTarget, azOptions), []);
assert.deepEqual(checkDatesAndTime("20:59 GMT 25/10/2026", "26.10.2026 tarixində saat 00:59 GMT+4-dən sonra (25.10.2026 tarixində saat 20:59 GMT-dən sonra)", azOptions), []);
assert.deepEqual(checkDatesAndTime(azSource, azCorrect, azOptions), []);
const azWrongDate = azCorrect.replace("26.11.2026", "25.11.2026");
const azDateIssue = checkDatesAndTime(azSource, azWrongDate, azOptions)[0];
assert.equal(azDateIssue.error_type, "DATE_MISMATCH");
assert.equal(azWrongDate.slice(azDateIssue.location_in_target.start, azDateIssue.location_in_target.end), "25.11.2026");
assert.match(issueDescription("ru", azDateIssue), /26\.11\.2026.*25\.11\.2026/);
assert.equal(checkDatesAndTime(azSource, azCorrect.replace("GMT+4", "GMT +4"), azOptions)[0].error_type, "TIMEZONE_FORMAT");
const spanishRule = getTimezoneRule("es");
assert.equal(spanishRule.offsetMinutes, 60);
const projectSpanishRule = { ...spanishRule, offsetMinutes: -300 };
const esSource = "20:01 GMT on 16/12/2026 until 00:59 GMT on 14/01/2027";
const esTarget = "15:01 GMT-5 del 16/12/2026 y 19:59 GMT-5 del 13/01/2027 (20:01 GMT del 16/12/2026 y 00:59 GMT del 14/01/2027)";
assert.deepEqual(checkDatesAndTime(esSource, esTarget, { sourceProfile: english, targetProfile: spanish, targetTimezoneRule: projectSpanishRule }), []);
assert.equal(checkDatesAndTime(esSource, esTarget.replace("13/01/2027", "14/01/2027"), { sourceProfile: english, targetProfile: spanish, targetTimezoneRule: projectSpanishRule }).length, 1);
assert.deepEqual(checkDatesAndTime("09:00 GMT until 20:59 GMT",
  "17:59 GMT-3 a 06:00 GMT-3", { sourceProfile: english, targetProfile: argentine }), []);

console.log("Dates & Time tests passed");

import assert from "node:assert/strict";
import { checkGlossary, getGlossaryRows } from "../src/glossary.js";
import { runRuleEngine } from "../src/engine.js";

const rows = getGlossaryRows();
const glossary = (source, target) => checkGlossary(source, target, "en", "uz-Latn", rows)
  .filter((issue) => issue.error_type === "GLOSSARY_TRANSLATION_MISSING");
const missing = (source, target) => glossary(source, target).map((issue) => issue.glossary.sourceTerm.toLowerCase());
const check = (source, target) => runRuleEngine({ source, target,
  sourceLanguage: "en", targetLanguage: "uz-Latn", glossaryRows: rows });

for (const [source, target] of [
  ["Click on the ‘Take Part’ button", '"Ishtirok etish" tugmasini bosing'],
  ["Players who have clicked", 'Tugmani bosgan o\'yinchilar'],
  ["Receive 20 Free Spins in the slot game", "Slot o'yinida 20 ta frispin oling"],
  ["during the promotional period", "aksiya davomida"],
  ["The Free Spins can be used straight away", "Frispinlar darhol ishlatilishi mumkin"],
  ["another active Bonus in the Casino", "Kazinoda boshqa faol bonusingiz"],
  ["The Bonus Balance will be void", "Bonus balansingiz bekor qilinadi"],
  ["your Bonus Balance", "Bonus balansingizga"],
  ["Void wagers will not count towards the turnover requirement", "Bekor qilingan stavkalar qayta qozonish sharti uchun hisobga olinmaydi"],
  ["your main balance", "Asosiy balansingizga"],
  ["withdraw funds", "mablag'larni yechib olsangiz"],
  ["your winnings are available for withdrawal", "yutuqlarni yechib olish mumkin"],
  ["available in every location", "hamma joyda mavjud"],
  ["the Loyalty Program", "Sodiqlik dasturidan"],
  ["winnings must be turned over 35 times", "yutuqlar 35 marta qayta qozonilishi kerak"]
]) {
  assert.deepEqual(missing(source, target), [], source);
}

assert.equal(missing("all players", "barcha mijozlar").includes("players"), true);
assert.equal(missing("registering their account", "ro'yxatdan o'tish").includes("account"), true);
assert.equal(missing("Play in the Casino", "O'yin o'ynang").includes("casino"), true);
const replacedClick = rows.filter((row) => row.id === 110).map((row) => ({
  ...row, terms: { ...row.terms, uz: "boshqa" }, roots: { ...row.roots, uz: "" }
}));
assert.equal(checkGlossary("Click", "Bosing", "en", "uz-Latn", replacedClick)
  .some((issue) => issue.error_type === "GLOSSARY_TRANSLATION_MISSING"), true);

const money = check("Make a deposit of €5 or more", "Kamida 70\u00a0000\u00a0UZS depozit qo'ying");
assert.equal(money.some((issue) => issue.error_type === "CURRENCY_FORMAT"), false);
assert.equal(money.some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), true);

const timeSource = "Runs today until\u00a023:59\u00a0GMT";
const timeTarget = "04:59\u00a0GMT+5 (23:59\u00a0GMT) gacha davom etadi";
const dayIssues = check(timeSource, timeTarget).filter((issue) => issue.error_type === "RELATIVE_DAY_MISMATCH");
assert.equal(dayIssues.length, 1);
assert.equal(dayIssues[0].relativeDay.expected, "ertaga");
assert.equal(dayIssues[0].relativeDay.actual, null);
assert.equal(check(timeSource, `Ertaga ${timeTarget}`).some((issue) => issue.error_type === "RELATIVE_DAY_MISMATCH"), false);

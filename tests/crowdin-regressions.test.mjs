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

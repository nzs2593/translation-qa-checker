import assert from "node:assert/strict";
import { planGlossaryImport } from "../src/glossary-import-plan.js";

const shared = { overrides: {}, customRows: [
  { id: 823, terms: { "en-GB": "2-way", ru: "два исхода" } },
  { id: 824, terms: { "en-GB": "3-way", ru: "три исхода" } }
] };
const existing = [
  { id: 2, source: "2-way", translation: "2 исхода", root: "" },
  { id: 823, source: "2-way", translation: "два исхода", root: "" },
  { id: 3, source: "3-way", translation: "3 исхода", root: "" },
  { id: 824, source: "3-way", translation: "три исхода", root: "" }
];
const roots = new Map(existing.map((row) => [String(row.id), row.root]));
assert.deepEqual(planGlossaryImport(existing, shared, "ru", "en-GB", roots).counts,
  { replace: 0, add: 0, new: 0 });
const changed = [
  { ...existing[0], translation: "два варианта" },
  ...existing.slice(1),
  { id: 2, source: "2-way", translation: "две альтернативы", root: "" },
  { id: "", source: "new term", translation: "новый термин", root: "" }
];
const plan = planGlossaryImport(changed, shared, "ru", "en-GB", roots);
assert.deepEqual(plan.counts, { replace: 1, add: 1, new: 1 });
assert.deepEqual(plan.changes.map((change) => change.mode), ["replace", "add", "new"]);
assert.equal(plan.changes[0].rowId, 2);
assert.equal(plan.changes[1].value, "две альтернативы");
assert.throws(() => planGlossaryImport([{ ...existing[0], source: "wrong" }], shared, "ru", "en-GB", roots),
  /не совпадает/u);

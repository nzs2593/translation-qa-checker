import { GLOSSARY_DEFAULTS as ORIGINAL_DEFAULTS } from "./glossary-data.js";
import { CROATIAN_TERMS } from "./croatian-glossary-data.js";

const rows = ORIGINAL_DEFAULTS.map((row) => ({
  ...row, terms: { ...row.terms }, ...(row.notes ? { notes: { ...row.notes } } : {})
}));
const normalized = (term) => term.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const bySource = (source) => {
  const exact = rows.filter((row) => row.terms["en-GB"] === source);
  if (exact.length) return exact;
  const caseless = rows.filter((row) => row.terms["en-GB"]?.toLocaleLowerCase() === source.toLocaleLowerCase());
  if (caseless.length) return caseless;
  const approximate = rows.filter((row) => normalized(row.terms["en-GB"] ?? "") === normalized(source));
  return approximate.length === 1 ? approximate : [];
};

for (const [index, item] of CROATIAN_TERMS.entries()) {
  const sources = item.source.split(/\s*\|\s*/u).map((part) => part.trim()).filter(Boolean);
  const targets = item.target.split(/\s*\|\s*/u).map((part) => part.trim()).filter(Boolean);
  for (const [sourceIndex, source] of sources.entries()) {
    const matches = bySource(source);
    const primary = matches.length ? matches : [{ id: 10000 + index * 10 + sourceIndex,
      terms: { "en-GB": source } }];
    for (const row of primary) {
      if (!row.terms.hr) {
        row.terms.hr = targets[0];
        if (item.note) (row.notes ??= {}).hr = item.note;
        if (!matches.length) rows.push(row);
      } else if (row.terms.hr !== targets[0]) {
        rows.push({ id: 20000 + index * 10 + sourceIndex, terms: { "en-GB": source, hr: targets[0] },
          ...(item.note ? { notes: { hr: item.note } } : {}) });
      }
    }
    for (const [variantIndex, target] of targets.slice(1).entries()) {
      rows.push({ id: 30000 + index * 100 + sourceIndex * 10 + variantIndex,
        terms: { "en-GB": source, hr: target } });
    }
  }
}

export const GLOSSARY_DEFAULTS = rows;

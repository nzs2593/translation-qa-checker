import { GLOSSARY_DEFAULTS } from "./glossary-data.js";

const ROOT_PATTERN = /^[\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*(?:[ \u00a0-][\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*){0,3}$/u;

export function planGlossaryImport(rows, sharedData, language, sourceLanguage, currentRoots = new Map()) {
  const publishedRows = [...GLOSSARY_DEFAULTS, ...(sharedData.customRows ?? [])];
  const term = (row, code) => sharedData.overrides?.[row.id]?.[code] ?? row.terms?.[code] ?? "";
  const byId = new Map(publishedRows.map((row) => [row.id, row]));
  const bySource = new Map();
  for (const published of publishedRows) {
    const source = term(published, sourceLanguage);
    if (!source) continue;
    if (!bySource.has(source)) bySource.set(source, []);
    bySource.get(source).push(published);
  }
  const changes = [];
  const usedIds = new Set();
  const seenPairs = new Set();
  const counts = { replace: 0, add: 0, new: 0 };
  for (const [index, row] of rows.entries()) {
    const line = index + 2;
    if (!row.source && !row.translation) continue;
    if (!row.source || row.source.length > 200 || row.translation.length > 200)
      throw new Error(`Строка ${line}: нужен исходный термин до 200 символов.`);
    if (!row.translation) continue;
    if (row.root && (row.root.length > 100 || !ROOT_PATTERN.test(row.root)))
      throw new Error(`Строка ${line}: проверьте корень.`);
    const pairKey = `${row.source}\0${row.translation}`;
    if (seenPairs.has(pairKey)) continue;
    seenPairs.add(pairKey);
    const variants = bySource.get(row.source) ?? [];
    let published = null;
    if (row.id) {
      const id = Number(row.id);
      const linked = byId.get(id);
      if (!Number.isInteger(id) || !linked || term(linked, sourceLanguage) !== row.source)
        throw new Error(`Строка ${line}: исходный термин не совпадает с записью ${row.id}.`);
      if (!usedIds.has(id)) published = linked;
    } else {
      published = variants.find((item) => term(item, language) === row.translation && !usedIds.has(item.id)) ??
        variants.find((item) => !usedIds.has(item.id)) ?? null;
    }
    if (published) {
      usedIds.add(published.id);
      const previous = term(published, language);
      const previousRoot = currentRoots.get(String(published.id)) ?? "";
      if (row.translation === previous && (row.root === previousRoot || row.root === "")) continue;
      if (variants.some((item) => item.id !== published.id && term(item, language) === row.translation)) continue;
      changes.push({ mode: "replace", rowId: published.id, language, sourceTerm: row.source,
        previous, value: row.translation, root: row.root || null });
      counts.replace++;
    } else if (variants.length) {
      if (variants.some((item) => term(item, language) === row.translation)) continue;
      changes.push({ mode: "add", rowId: variants[0].id, language, sourceTerm: row.source,
        value: row.translation, root: row.root || null });
      counts.add++;
    } else {
      changes.push({ mode: "new", rowId: 0, language, sourceTerm: row.source,
        value: row.translation, root: row.root || null });
      counts.new++;
    }
  }
  if (changes.length > 1000) throw new Error("За один раз можно импортировать не более 1000 правок.");
  return { changes, counts };
}

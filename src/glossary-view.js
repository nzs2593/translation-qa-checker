import { GLOSSARY_LANGUAGES, addGlossaryRow, getGlossaryRows, glossarySourceLanguage, updateGlossaryRoot, updateGlossaryTerm } from "./glossary.js";
import { LANGUAGE_PROFILES } from "./profiles.js";
import { profileLabel, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);

export function initGlossaryView({ getLocale, getGoalLanguage, onChange }) {
  const languageSelect = $("glossary-language");
  const search = $("glossary-search");
  const sortSelect = $("glossary-sort");
  const tree = $("glossary-tree");
  const tableBody = $("glossary-table-body");
  const status = $("glossary-status");
  let manuallySelected = false;
  let focusedRowId = null;
  let saveTimer;

  function currentLanguages() {
    const target = languageSelect.value || "ru";
    return { source: glossarySourceLanguage(target), target };
  }

  function populateLanguages() {
    const previous = languageSelect.value || (getGoalLanguage() === "en" ? "ru" : getGoalLanguage());
    languageSelect.replaceChildren();
    for (const [code, profile] of Object.entries(LANGUAGE_PROFILES)) {
      if (code === "en") continue;
      languageSelect.add(new Option(profileLabel(getLocale(), code, profile.label), code));
    }
    languageSelect.value = previous;
    if (!languageSelect.value) languageSelect.value = "ru";
  }

  function updateLabels() {
    const locale = getLocale();
    const { source, target } = currentLanguages();
    $("check-tab").textContent = t(locale, "checkTab");
    $("glossary-tab").textContent = t(locale, "glossaryTab");
    $("glossary-title").textContent = t(locale, "glossaryTitle");
    $("glossary-intro").textContent = t(locale, "glossaryIntro");
    $("glossary-language-label").textContent = t(locale, "goalLanguage");
    search.placeholder = t(locale, "glossarySearch");
    $("glossary-from-heading").textContent = `${t(locale, "glossaryFrom")} · ${profileLabel(locale, source, LANGUAGE_PROFILES[source].label)}`;
    $("glossary-to-heading").textContent = `${t(locale, "glossaryTo")} · ${profileLabel(locale, target, LANGUAGE_PROFILES[target].label)}`;
    $("glossary-notes-heading").textContent = t(locale, "glossaryNotes");
    $("glossary-add-source").placeholder = t(locale, "glossaryAddSource");
    $("glossary-add-target").placeholder = t(locale, "glossaryAddTarget");
    $("glossary-add-button").textContent = t(locale, "glossaryAdd");
    $("glossary-source-rule").textContent = t(locale, "glossarySourceRule", { language: profileLabel(locale, source, LANGUAGE_PROFILES[source].label) });
  }

  function makeInput(row, language, placeholder) {
    const input = document.createElement("input");
    input.className = "glossary-term-input";
    input.value = row.terms[GLOSSARY_LANGUAGES[language]] ?? "";
    input.placeholder = placeholder;
    input.dataset.rowId = String(row.id);
    input.dataset.language = GLOSSARY_LANGUAGES[language];
    input.dataset.kind = "term";
    input.setAttribute("aria-label", `${language} · ${row.id}`);
    return input;
  }

  function makeTermCell(row, language, placeholder) {
    const code = GLOSSARY_LANGUAGES[language];
    const cell = document.createElement("td");
    cell.append(makeInput(row, language, placeholder));
    if (!row.terms[code]) return cell;
    const rootLine = document.createElement("div");
    rootLine.className = "glossary-root-line";
    const label = document.createElement("span");
    label.textContent = t(getLocale(), "glossaryRoot");
    const root = document.createElement("input");
    root.className = "glossary-root-input";
    root.value = row.roots?.[code] ?? "";
    root.placeholder = t(getLocale(), "glossaryRootNone");
    root.dataset.rowId = String(row.id);
    root.dataset.language = code;
    root.dataset.kind = "root";
    root.setAttribute("aria-label", `${t(getLocale(), "glossaryRoot")} · ${language} · ${row.id}`);
    const reset = document.createElement("button");
    reset.type = "button";
    reset.className = "glossary-root-reset";
    reset.textContent = "↺";
    reset.title = t(getLocale(), "glossaryRootReset");
    reset.setAttribute("aria-label", `${t(getLocale(), "glossaryRootReset")} · ${language} · ${row.id}`);
    reset.dataset.rowId = String(row.id);
    reset.dataset.language = code;
    rootLine.append(label, root, reset);
    cell.append(rootLine);
    return cell;
  }

  function renderRows() {
    const locale = getLocale();
    const { source, target } = currentLanguages();
    const query = search.value.trim().toLocaleLowerCase();
    const sourceCode = GLOSSARY_LANGUAGES[source];
    const targetCode = GLOSSARY_LANGUAGES[target];
    const allRows = getGlossaryRows();
    const groups = new Map();
    for (const row of allRows) {
      const sourceTerm = row.terms[sourceCode] ?? "";
      if (!sourceTerm && !row.terms[targetCode]) continue;
      const key = sourceTerm || `#${row.id}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(row);
    }
    const collator = new Intl.Collator(locale, { numeric: true, sensitivity: "base" });
    const matching = [...groups.values()].filter((group) => !query || group.some((row) =>
      `${row.terms[sourceCode] ?? ""} ${row.terms[targetCode] ?? ""} ${row.roots?.[sourceCode] ?? ""} ${row.roots?.[targetCode] ?? ""}`.toLocaleLowerCase().includes(query)));
    const sourceTerm = (group) => group[0].terms[sourceCode] ?? "";
    const targetTerm = (group) => group.find((row) => row.terms[targetCode])?.terms[targetCode] ?? "";
    matching.sort((a, b) => {
      const byId = (Number(a[0].id) || Number.MAX_SAFE_INTEGER) - (Number(b[0].id) || Number.MAX_SAFE_INTEGER);
      if (sortSelect.value === "source") return collator.compare(sourceTerm(a), sourceTerm(b)) || byId;
      if (sortSelect.value === "source-desc") return collator.compare(sourceTerm(b), sourceTerm(a)) || byId;
      if (sortSelect.value === "target") return collator.compare(targetTerm(a), targetTerm(b)) || byId;
      return byId;
    });
    $("glossary-count").textContent = t(locale, "glossaryRows", { count: String(matching.length) });
    tableBody.replaceChildren();
    tree.replaceChildren();
    if (!matching.length) {
      const tr = document.createElement("tr");
      const td = document.createElement("td"); td.colSpan = 5; td.className = "glossary-empty"; td.textContent = t(locale, "glossaryEmpty");
      tr.append(td); tableBody.append(tr);
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const [groupIndex, group] of matching.entries()) {
      const row = group[0];
      const tr = document.createElement("tr");
      tr.dataset.groupIndex = String(groupIndex);
      if (group.some((item) => String(item.id) === focusedRowId)) tr.classList.add("glossary-linked-row");
      const number = document.createElement("td"); number.className = "glossary-row-number"; number.textContent = String(row.id);
      const from = makeTermCell(row, source, t(locale, "glossaryMissing"));
      const to = document.createElement("td");
      const notes = document.createElement("td"); notes.className = "glossary-note";
      notes.textContent = [...new Set(group.flatMap((item) => [item.notes?.[sourceCode], item.notes?.[targetCode]]).filter(Boolean))].join(" · ");
      if (notes.textContent) { from.title = notes.textContent; to.title = notes.textContent; }
      const actions = document.createElement("td");
      for (const [index, item] of group.entries()) {
        const entry = document.createElement("div"); entry.className = "glossary-translation-entry";
        if (index) {
          const caption = document.createElement("span"); caption.className = "glossary-translation-caption";
          caption.textContent = `${locale === "ru" ? "Допустимый вариант" : "Accepted variant"} · #${item.id}`;
          entry.append(caption);
        }
        const cell = makeTermCell(item, target, t(locale, "glossaryMissing"));
        while (cell.firstChild) entry.append(cell.firstChild);
        to.append(entry);
      }
      const publishedEntry = group.find((item) => Number.isInteger(item.id));
      if (publishedEntry) {
        const propose = document.createElement("button");
        propose.type = "button"; propose.className = "glossary-propose-button";
        propose.dataset.proposeRow = String(publishedEntry.id);
        propose.dataset.proposeMode = "replace";
        propose.textContent = locale === "ru" ? "Изменить" : "Edit";
        actions.append(propose);
      }
      const variant = document.createElement("button");
      variant.type = "button"; variant.className = "glossary-variant-button";
      variant.dataset.proposeRow = String(publishedEntry?.id ?? row.id);
      variant.dataset.proposeMode = "add";
      variant.textContent = locale === "ru" ? "Добавить" : "Add";
      actions.append(variant);
      tr.append(number, from, to, notes, actions);
      fragment.append(tr);
    }
    tableBody.append(fragment);
    const heading = document.createElement("div"); heading.className = "glossary-tree-title";
    heading.textContent = locale === "ru" ? "ДРЕВО ТЕРМИНОВ" : "TERM TREE";
    tree.append(heading);
    const branches = new Map();
    for (const [index, group] of matching.entries()) {
      const term = sourceTerm(group);
      const initial = term.trim().charAt(0).toLocaleUpperCase();
      const letter = /\p{L}/u.test(initial) ? initial : "#";
      if (!branches.has(letter)) branches.set(letter, []);
      branches.get(letter).push({ index, term, group });
    }
    for (const letter of [...branches.keys()].sort((a, b) => a === "#" ? -1 : b === "#" ? 1 : collator.compare(a, b))) {
      const details = document.createElement("details"); details.dataset.letter = letter;
      details.open = Boolean(query) || branches.get(letter).some(({ group }) => group.some((item) => String(item.id) === focusedRowId));
      const summary = document.createElement("summary");
      summary.textContent = letter;
      const count = document.createElement("span"); count.className = "glossary-tree-count";
      count.textContent = String(branches.get(letter).length); summary.append(count); details.append(summary);
      const items = document.createElement("div"); items.className = "glossary-tree-items";
      for (const { index, term, group } of branches.get(letter)) {
        const button = document.createElement("button"); button.type = "button";
        button.dataset.groupIndex = String(index); button.textContent = term || `#${group[0].id}`;
        button.title = button.textContent; items.append(button);
      }
      details.append(items); tree.append(details);
    }
    if (!tree.querySelector("details[open]")) tree.querySelector("details")?.setAttribute("open", "");
  }

  function refresh() {
    populateLanguages();
    updateLabels();
    renderRows();
  }

  function syncLanguage(code) {
    if (manuallySelected || !code || code === "en" || !GLOSSARY_LANGUAGES[code]) return;
    if (languageSelect.value !== code) {
      languageSelect.value = code;
      updateLabels();
      renderRows();
    }
  }

  function focusRow(rowId, language) {
    if (GLOSSARY_LANGUAGES[language] && language !== "en") {
      manuallySelected = true;
      languageSelect.value = language;
    }
    const row = getGlossaryRows().find((item) => String(item.id) === String(rowId));
    if (!row) { refresh(); return false; }
    focusedRowId = String(rowId);
    const source = glossarySourceLanguage(languageSelect.value);
    search.value = row.terms[GLOSSARY_LANGUAGES[source]] ?? "";
    updateLabels();
    renderRows();
    const button = [...tableBody.querySelectorAll("[data-propose-row]")]
      .find((item) => item.dataset.proposeRow === String(rowId));
    if (!button) return false;
    const selected = button.closest("tr");
    selected.scrollIntoView({ block: "center" });
    return true;
  }

  languageSelect.addEventListener("change", () => {
    manuallySelected = true;
    updateLabels();
    renderRows();
  });
  search.addEventListener("input", renderRows);
  sortSelect.addEventListener("change", renderRows);
  tree.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-group-index]");
    if (!button) return;
    const row = tableBody.querySelector(`tr[data-group-index="${button.dataset.groupIndex}"]`);
    if (!row) return;
    tableBody.querySelector("tr.glossary-linked-row")?.classList.remove("glossary-linked-row");
    row.classList.add("glossary-linked-row");
    row.scrollIntoView({ block: "center", behavior: "smooth" });
    tree.querySelector('button[aria-current="true"]')?.removeAttribute("aria-current");
    tree.querySelector(".glossary-tree-preview")?.remove();
    button.setAttribute("aria-current", "true");
    const translations = [...row.querySelectorAll(`input[data-language="${GLOSSARY_LANGUAGES[currentLanguages().target]}"][data-kind="term"]`)]
      .map((input) => input.value).filter(Boolean);
    const preview = document.createElement("div"); preview.className = "glossary-tree-preview";
    preview.textContent = translations.join(" · ") || (getLocale() === "ru" ? "Перевод пока не указан" : "No translation yet");
    button.after(preview);
  });
  tableBody.addEventListener("input", (event) => {
    const input = event.target.closest("input[data-row-id]");
    if (!input) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const saved = input.dataset.kind === "root"
        ? updateGlossaryRoot(input.dataset.rowId, input.dataset.language, input.value)
        : updateGlossaryTerm(input.dataset.rowId, input.dataset.language, input.value);
      status.textContent = t(getLocale(), saved ? "glossarySaved" : "glossarySaveError");
      onChange();
    }, 250);
  });
  tableBody.addEventListener("change", (event) => {
    const input = event.target.closest("input[data-row-id]");
    if (!input) return;
    clearTimeout(saveTimer);
    const saved = input.dataset.kind === "root"
      ? updateGlossaryRoot(input.dataset.rowId, input.dataset.language, input.value)
      : updateGlossaryTerm(input.dataset.rowId, input.dataset.language, input.value);
    status.textContent = t(getLocale(), saved ? "glossarySaved" : "glossarySaveError");
    if (saved && input.dataset.kind === "term") renderRows();
    onChange();
  });
  tableBody.addEventListener("click", (event) => {
    const button = event.target.closest("button.glossary-root-reset");
    if (!button) return;
    const saved = updateGlossaryRoot(button.dataset.rowId, button.dataset.language, null);
    status.textContent = t(getLocale(), saved ? "glossarySaved" : "glossarySaveError");
    if (saved) { renderRows(); onChange(); }
  });
  $("glossary-add-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const { source, target } = currentLanguages();
    const row = addGlossaryRow(source, target, $("glossary-add-source").value, $("glossary-add-target").value);
    if (!row) return;
    $("glossary-add-source").value = "";
    $("glossary-add-target").value = "";
    search.value = "";
    renderRows();
    tableBody.lastElementChild?.scrollIntoView({ block: "nearest" });
    status.textContent = t(getLocale(), "glossarySaved");
    onChange();
  });

  refresh();
  return { refresh, syncLanguage, focusRow };
}

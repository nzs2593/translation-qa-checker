import { GLOSSARY_DEFAULTS } from "./glossary-data.js";
import { GLOSSARY_LANGUAGES, getGlossaryRows, setSharedGlossary } from "./glossary.js";
import { createGlossaryWorkbook, readGlossaryWorkbook } from "./glossary-xlsx.js";
import { planGlossaryImport } from "./glossary-import-plan.js";

const $ = (id) => document.getElementById(id);
const CONFIG_URL = new URL("data/collaboration-config.json", document.baseURI);
const DATA_URL = new URL("data/shared-glossary.json", document.baseURI);
const CODE_KEY = "checkform-member-code-v1";
let api = "";
let sharedData = null;

function publishedTerm(row, language) {
  return sharedData?.overrides?.[row.id]?.[language] ?? row.terms?.[language] ?? "";
}

function publishedRow(id) {
  return GLOSSARY_DEFAULTS.find((row) => row.id === id) ?? sharedData?.customRows?.find((row) => row.id === id);
}

export async function refreshSharedGlossary(onChange = () => {}) {
  try {
    const configResponse = await fetch(CONFIG_URL, { cache: "no-store" });
    const config = configResponse.ok ? await configResponse.json() : {};
    api = /^https:\/\//u.test(config.collabApi ?? "") ? config.collabApi.replace(/\/$/u, "") : "";
    const response = await fetch(api ? `${api}/v1/glossary` : DATA_URL, { cache: "no-store" });
    if (!response.ok) return false;
    const data = await response.json();
    if (!setSharedGlossary(data, globalThis.localStorage)) return false;
    sharedData = data;
    onChange();
    return true;
  } catch { return false; }
}

export function initGlossaryCollab({ onChange, refreshView }) {
  const form = $("glossary-proposal-form");
  const status = $("glossary-collab-status");
  const codeInput = $("glossary-member-code");
  const choice = $("glossary-proposal-choice");
  const importPreview = $("glossary-import-preview");
  const drawer = document.querySelector(".glossary-collab");
  const backdrop = $("glossary-drawer-backdrop");
  let returnFocus = null;
  function openDrawer() {
    returnFocus = document.activeElement;
    drawer.classList.add("is-open");
    drawer.removeAttribute("inert");
    drawer.setAttribute("aria-hidden", "false");
    backdrop.hidden = false;
    document.body.classList.add("glossary-drawer-active");
  }
  function closeDrawer() {
    drawer.classList.remove("is-open");
    drawer.setAttribute("inert", "");
    drawer.setAttribute("aria-hidden", "true");
    backdrop.hidden = true;
    document.body.classList.remove("glossary-drawer-active");
    form.hidden = true;
    returnFocus?.focus?.();
  }
  drawer.setAttribute("inert", "");
  $("glossary-drawer-close").addEventListener("click", closeDrawer);
  backdrop.addEventListener("click", closeDrawer);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && drawer.classList.contains("is-open")) closeDrawer();
  });
  let pendingImport = null;
  try { codeInput.value = localStorage.getItem(CODE_KEY) ?? ""; } catch { /* file URLs may disallow storage */ }

  function setMode(mode) {
    openDrawer();
    form.dataset.mode = mode;
    form.hidden = false;
    $("glossary-proposal-source").readOnly = mode !== "new";
    $("glossary-proposal-current").parentElement.hidden = mode !== "replace";
    $("glossary-proposal-choice-wrap").hidden = mode !== "replace" || choice.options.length < 2;
    form.scrollIntoView({ block: "nearest", behavior: "smooth" });
    $(mode === "new" ? "glossary-proposal-source" : "glossary-proposal-value").focus();
  }

  $("glossary-table-body").addEventListener("click", (event) => {
    const button = event.target.closest("[data-propose-row]");
    if (!button) return;
    const row = publishedRow(Number(button.dataset.proposeRow));
    const target = $("glossary-language").value;
    const source = target === "uk" ? "ru" : "en";
    if (!row || !GLOSSARY_LANGUAGES[target]) return;
    choice.replaceChildren();
    if (button.dataset.proposeMode === "replace") {
      const inputs = button.closest("tr").querySelectorAll(`input[data-kind="term"][data-language="${GLOSSARY_LANGUAGES[target]}"]`);
      for (const input of inputs) {
        const published = publishedRow(Number(input.dataset.rowId));
        if (!published) continue;
        choice.add(new Option(publishedTerm(published, GLOSSARY_LANGUAGES[target]) || `#${published.id}`, String(published.id)));
      }
    }
    $("glossary-proposal-row").value = String(row.id);
    $("glossary-proposal-language").value = GLOSSARY_LANGUAGES[target];
    $("glossary-proposal-source").value = publishedTerm(row, GLOSSARY_LANGUAGES[source]);
    $("glossary-proposal-current").value = publishedTerm(row, GLOSSARY_LANGUAGES[target]);
    $("glossary-proposal-value").value = "";
    $("glossary-proposal-root").value = "";
    $("glossary-proposal-title").textContent = `${publishedTerm(row, GLOSSARY_LANGUAGES[source])} · ${target}`;
    if (choice.options.length) {
      choice.value = String(row.id);
      if (!choice.value) choice.selectedIndex = 0;
      $("glossary-proposal-row").value = choice.value;
      const selected = publishedRow(Number(choice.value));
      if (selected) $("glossary-proposal-current").value = publishedTerm(selected, GLOSSARY_LANGUAGES[target]);
    }
    setMode(button.dataset.proposeMode === "add" ? "add" : "replace");
  });
  choice.addEventListener("change", () => {
    const row = publishedRow(Number(choice.value));
    if (!row) return;
    $("glossary-proposal-row").value = String(row.id);
    $("glossary-proposal-current").value = publishedTerm(row, $("glossary-proposal-language").value);
  });
  $("glossary-new-shared").addEventListener("click", () => {
    const target = $("glossary-language").value;
    if (!GLOSSARY_LANGUAGES[target]) return;
    $("glossary-proposal-row").value = "0";
    $("glossary-proposal-language").value = GLOSSARY_LANGUAGES[target];
    $("glossary-proposal-source").value = "";
    $("glossary-proposal-current").value = "";
    $("glossary-proposal-value").value = "";
    $("glossary-proposal-root").value = "";
    $("glossary-proposal-title").textContent = `Новый термин · ${target}`;
    choice.replaceChildren();
    setMode("new");
  });
  $("glossary-proposal-cancel").addEventListener("click", closeDrawer);
  $("glossary-save-code").addEventListener("click", () => {
    const code = codeInput.value.trim();
    if (code.replace(/[\s-]/gu, "").length < 20) return void (status.textContent = "Код слишком короткий.");
    try { localStorage.setItem(CODE_KEY, code); status.textContent = "Код сохранён в этом браузере. Он будет проверен при публикации."; }
    catch { status.textContent = "Не удалось сохранить код в браузере."; }
  });
  $("glossary-forget-code").addEventListener("click", () => {
    try { localStorage.removeItem(CODE_KEY); } catch { /* no storage */ }
    codeInput.value = "";
    status.textContent = "Код удалён из этого браузера.";
  });
  $("glossary-export-xlsx").addEventListener("click", () => {
    const target = $("glossary-language").value;
    const language = GLOSSARY_LANGUAGES[target];
    const source = GLOSSARY_LANGUAGES[target === "uk" ? "ru" : "en"];
    const rows = getGlossaryRows().filter((row) => row.terms[source] || row.terms[language]);
    const values = rows.map((row) => ({ id: Number.isInteger(row.id) ? row.id : "",
      source: row.terms[source], translation: row.terms[language], root: row.roots?.[language] ?? "" }));
    const blob = createGlossaryWorkbook(values, source, language);
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url; link.download = `CHECKform-glossary-${target}.xlsx`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent = `Выгружено ${values.length} строк для ${target}. Измените перевод или добавьте строку, затем загрузите Excel.`;
  });
  $("glossary-import-xlsx").addEventListener("change", async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      if (!sharedData) throw new Error("Сначала загрузите общий словарь.");
      const target = $("glossary-language").value;
      const language = GLOSSARY_LANGUAGES[target];
      const sourceLanguage = GLOSSARY_LANGUAGES[target === "uk" ? "ru" : "en"];
      const rows = await readGlossaryWorkbook(file, sourceLanguage, language);
      const currentRoots = new Map(getGlossaryRows().map((row) => [String(row.id), row.roots?.[language] ?? ""]));
      const { changes, counts } = planGlossaryImport(rows, sharedData, language, sourceLanguage, currentRoots);
      pendingImport = { changes, baseVersion: sharedData.version, target };
      $("glossary-import-summary").textContent = changes.length ?
        `${rows.length} строк в файле · замен: ${counts.replace}, дополнительных переводов: ${counts.add}, новых терминов: ${counts.new}. Язык: ${target}.` :
        `${rows.length} строк в файле · изменений нет.`;
      $("glossary-import-publish").disabled = !changes.length;
      importPreview.hidden = false;
      openDrawer();
      importPreview.scrollIntoView({ block: "nearest" });
    } catch (error) { pendingImport = null; importPreview.hidden = true; status.textContent = error.message; }
  });
  $("glossary-import-cancel").addEventListener("click", () => { pendingImport = null; importPreview.hidden = true; });
  $("glossary-import-publish").addEventListener("click", async () => {
    if (!pendingImport?.changes.length || !api || !codeInput.value.trim())
      return void (status.textContent = "Для публикации Excel нужен личный код и подключение к общему словарю.");
    if (pendingImport.target !== $("glossary-language").value)
      return void (status.textContent = "Язык изменился. Выберите язык из файла и загрузите Excel снова.");
    const button = $("glossary-import-publish");
    button.disabled = true;
    status.textContent = "Публикую изменения из Excel…";
    try {
      const response = await fetch(`${api}/v1/bulk-changes`, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${codeInput.value.trim()}` },
        body: JSON.stringify(pendingImport) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Ошибка ${response.status}`);
      const count = pendingImport.changes.length;
      pendingImport = null; importPreview.hidden = true;
      await refreshSharedGlossary(() => { onChange(); refreshView(); });
      status.textContent = `Опубликовано ${count} правок · версия ${result.version}, автор ${result.actor}.`;
    } catch (error) { status.textContent = error.message; }
    finally { button.disabled = false; }
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!api || !sharedData) return void (status.textContent = "Общий словарь ещё не подключён.");
    const code = codeInput.value.trim();
    if (!code) return void (status.textContent = "Введите личный код.");
    const root = $("glossary-proposal-root").value.trim();
    if (root && !/^[\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*(?:[ \u00a0-][\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*){0,3}$/u.test(root))
      return void (status.textContent = "Проверьте корень: до четырёх слов без цифр и знаков пунктуации.");
    const mode = form.dataset.mode;
    const change = {
      mode, rowId: Number($("glossary-proposal-row").value),
      language: $("glossary-proposal-language").value,
      sourceTerm: $("glossary-proposal-source").value.trim(),
      previous: $("glossary-proposal-current").value,
      value: $("glossary-proposal-value").value.trim(),
      root: root || null, baseVersion: sharedData.version
    };
    if (!change.sourceTerm || !change.value) return void (status.textContent = "Введите исходный термин и перевод.");
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    status.textContent = "Публикую…";
    try {
      const response = await fetch(`${api}/v1/changes`, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${code}` }, body: JSON.stringify(change) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Ошибка ${response.status}`);
      try { localStorage.setItem(CODE_KEY, code); } catch { /* session still works */ }
      const refreshed = await refreshSharedGlossary(() => { onChange(); refreshView(); });
      closeDrawer();
      status.textContent = refreshed ? `Опубликовано: версия ${result.version}, автор ${result.actor}.` :
        `Опубликовано: версия ${result.version}. Обновите страницу, чтобы увидеть правку.`;
    } catch (error) { status.textContent = error.message; }
    finally { submit.disabled = false; }
  });
  refreshSharedGlossary(() => { onChange(); refreshView(); }).then((loaded) => {
    status.textContent = loaded ? "Общий словарь подключён. Для публикации правки нужен личный код." :
      "Не удалось загрузить общий словарь. Локальные проверки продолжат работать.";
  });
  return { refreshSharedGlossary: () => refreshSharedGlossary(() => { onChange(); refreshView(); }) };
}

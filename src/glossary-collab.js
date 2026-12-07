import { GLOSSARY_DEFAULTS } from "./glossary-data.js";
import { GLOSSARY_LANGUAGES, getGlossaryRows, setSharedGlossary } from "./glossary.js";
import { createGlossaryWorkbook, readGlossaryWorkbook } from "./glossary-xlsx.js";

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
  const importPreview = $("glossary-import-preview");
  let pendingImport = null;
  try { codeInput.value = localStorage.getItem(CODE_KEY) ?? ""; } catch { /* file URLs may disallow storage */ }

  function setMode(mode) {
    form.dataset.mode = mode;
    form.hidden = false;
    $("glossary-proposal-source").readOnly = mode !== "new";
    $("glossary-proposal-current").parentElement.hidden = mode === "new";
    form.querySelector(".glossary-proposal-mode").hidden = mode === "new";
    if (mode !== "new") form.querySelector(`input[name="glossary-proposal-mode"][value="${mode}"]`).checked = true;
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
    $("glossary-proposal-row").value = String(row.id);
    $("glossary-proposal-language").value = GLOSSARY_LANGUAGES[target];
    $("glossary-proposal-source").value = publishedTerm(row, GLOSSARY_LANGUAGES[source]);
    $("glossary-proposal-current").value = publishedTerm(row, GLOSSARY_LANGUAGES[target]);
    $("glossary-proposal-value").value = "";
    $("glossary-proposal-root").value = "";
    $("glossary-proposal-title").textContent = `${publishedTerm(row, GLOSSARY_LANGUAGES[source])} · ${target}`;
    setMode(button.dataset.proposeMode === "add" ? "add" : "replace");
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
    setMode("new");
  });
  $("glossary-proposal-cancel").addEventListener("click", () => { form.hidden = true; });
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
    const knownSources = new Map(rows.filter((row) => Number.isInteger(row.id) && row.terms[source])
      .map((row) => [row.terms[source].toLocaleLowerCase(), row.id]));
    const values = rows.map((row) => {
      const local = !Number.isInteger(row.id);
      const knownId = knownSources.get((row.terms[source] ?? "").toLocaleLowerCase());
      return { id: local ? knownId ?? "" : row.id, source: row.terms[source],
        translation: row.terms[language], root: row.roots?.[language] ?? "",
        action: local ? knownId ? "add" : "new" : "replace" };
    });
    const blob = createGlossaryWorkbook(values, source, language);
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.href = url; link.download = `CHECKform-glossary-${target}.xlsx`;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    status.textContent = `Выгружено ${values.length} строк для ${target}. Меняйте перевод, корень или action; затем загрузите файл.`;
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
      const current = new Map(getGlossaryRows().map((row) => [String(row.id), row]));
      const changes = [];
      for (const [index, row] of rows.entries()) {
        const line = index + 2;
        if (!row.source && !row.translation) continue;
        if (!row.source || row.source.length > 200 || row.translation.length > 200)
          throw new Error(`Строка ${line}: нужен исходный термин до 200 символов.`);
        if (!row.translation) {
          if (row.action === "replace") continue;
          throw new Error(`Строка ${line}: нужен перевод для нового варианта.`);
        }
        if (row.root && (row.root.length > 100 || !/^[\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*(?:[ \u00a0-][\p{L}]+(?:['’ʻʼ‘][\p{L}]+)*){0,3}$/u.test(row.root)))
          throw new Error(`Строка ${line}: проверьте корень.`);
        if (!["replace", "add", "new"].includes(row.action)) throw new Error(`Строка ${line}: action должен быть replace, add или new.`);
        if (row.action === "new") {
          changes.push({ mode: "new", rowId: 0, language, sourceTerm: row.source, value: row.translation, root: row.root || null });
          continue;
        }
        const id = Number(row.id);
        const published = publishedRow(id);
        if (!Number.isInteger(id) || !published) throw new Error(`Строка ${line}: укажите существующий row_id.`);
        const actualSource = publishedTerm(published, sourceLanguage);
        if (row.source !== actualSource) throw new Error(`Строка ${line}: исходный термин не совпадает со строкой ${id}.`);
        const previous = publishedTerm(published, language);
        if (row.action === "replace" && row.translation === previous && row.root === (current.get(String(id))?.roots?.[language] ?? "")) continue;
        changes.push({ mode: row.action, rowId: id, language, sourceTerm: actualSource,
          previous, value: row.translation, root: row.root || null });
      }
      if (changes.length > 1000) throw new Error("За один раз можно импортировать не более 1000 правок.");
      pendingImport = { changes, baseVersion: sharedData.version, target };
      $("glossary-import-summary").textContent = changes.length ?
        `${rows.length} строк в файле · ${changes.length} изменений для ${target}. Проверьте выбранный язык и опубликуйте их с личным кодом.` :
        `${rows.length} строк в файле · изменений нет.`;
      $("glossary-import-publish").disabled = !changes.length;
      importPreview.hidden = false;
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
    const mode = form.dataset.mode === "new" ? "new" : form.elements.namedItem("glossary-proposal-mode").value;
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
      form.hidden = true;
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

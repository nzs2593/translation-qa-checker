import { LANGUAGE_PROFILES } from "./profiles.js";
import { formatTimezone, getTimezoneRule, setSharedTimezoneRules, timezoneSourceLanguage } from "./timezone-rules.js";
import { profileLabel, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const CODE_KEY = "checkform-member-code-v1";
const MARKERS = ["GMT", "UTC", "МСК", "MSK"];

export function initGmtView({ getLocale, onChange }) {
  const body = $("gmt-table-body");
  const status = $("gmt-status");
  const codeInput = $("gmt-member-code");
  const dateInput = $("gmt-example-date");
  const timeInput = $("gmt-example-time");
  let api = "", sharedData = null;
  try { codeInput.value = localStorage.getItem(CODE_KEY) ?? ""; } catch { /* storage unavailable */ }
  codeInput.addEventListener("change", () => {
    try { localStorage.setItem(CODE_KEY, codeInput.value.trim()); } catch { /* session still works */ }
  });

  function preview(offsetMinutes) {
    const utc = Date.parse(`${dateInput.value || "2026-10-25"}T${timeInput.value || "20:59"}:00Z`);
    if (!Number.isFinite(utc)) return "—";
    const date = new Date(utc + offsetMinutes * 60000);
    return `${String(date.getUTCDate()).padStart(2, "0")}.${String(date.getUTCMonth() + 1).padStart(2, "0")}.${date.getUTCFullYear()} ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
  }

  function refresh() {
    const locale = getLocale();
    for (const [id, key] of [["gmt-tab", "gmtTab"], ["gmt-title", "gmtTitle"], ["gmt-intro", "gmtIntro"],
      ["gmt-note", "gmtNote"], ["gmt-language-heading", "goalLanguage"], ["gmt-source-heading", "gmtSource"],
      ["gmt-marker-heading", "gmtMarker"], ["gmt-offset-heading", "gmtOffset"],
      ["gmt-example-heading", "gmtExample"], ["gmt-examples-title", "gmtExamplesTitle"],
      ["gmt-examples-copy", "gmtExamplesCopy"]]) $(id).textContent = t(locale, key);
    $("gmt-edit-heading").textContent = locale === "ru" ? "Настройки" : "Settings";
    body.replaceChildren();
    for (const [code, profile] of Object.entries(LANGUAGE_PROFILES)) {
      const rule = getTimezoneRule(code);
      const row = document.createElement("tr"); row.dataset.language = code;
      const cells = Array.from({ length: 6 }, () => document.createElement("td"));
      cells[0].textContent = profileLabel(locale, code, profile.label);
      const editor = sharedData?.lastEditors?.[code];
      if (editor) {
        const byline = document.createElement("small"); byline.className = "gmt-editor";
        byline.textContent = `${locale === "ru" ? "Изменил" : "Edited by"}: ${editor.actor} · ${new Date(editor.changedAt).toLocaleString(locale === "ru" ? "ru-RU" : "en-GB")}`;
        cells[0].append(byline);
      }
      const sourceCode = timezoneSourceLanguage(code);
      cells[1].textContent = profileLabel(locale, sourceCode, LANGUAGE_PROFILES[sourceCode]?.label ?? "English");
      cells[2].textContent = rule.label;
      cells[3].textContent = `${rule.offsetMinutes >= 0 ? "+" : ""}${rule.offsetMinutes / 60}`;
      cells[4].className = "gmt-example";
      cells[4].textContent = `${preview(0)} GMT → ${preview(rule.offsetMinutes)} ${formatTimezone(rule.label, rule.offsetMinutes)}`;
      const button = document.createElement("button"); button.type = "button";
      button.className = "gmt-settings-button"; button.dataset.gmtSettings = code;
      button.textContent = "⚙"; button.title = `${locale === "ru" ? "Изменить GMT для" : "Edit GMT for"} ${profileLabel(locale, code, profile.label)}`;
      button.setAttribute("aria-label", button.title);
      cells[5].append(button);
      row.append(...cells); body.append(row);
    }
  }

  function openSettings(button) {
    body.querySelector(".gmt-settings-row")?.remove();
    const code = button.dataset.gmtSettings;
    const rule = getTimezoneRule(code);
    const settingsRow = document.createElement("tr"); settingsRow.className = "gmt-settings-row";
    const cell = document.createElement("td"); cell.colSpan = 6;
    const form = document.createElement("form"); form.className = "gmt-settings-form"; form.dataset.language = code;
    const markerLabel = document.createElement("label"); markerLabel.textContent = getLocale() === "ru" ? "Маркер времени" : "Time marker";
    const marker = document.createElement("select"); marker.name = "marker";
    for (const value of MARKERS) marker.add(new Option(value, value));
    marker.value = rule.label; markerLabel.append(marker);
    const offsetLabel = document.createElement("label"); offsetLabel.textContent = getLocale() === "ru" ? "Сдвиг от GMT, часы" : "Offset from GMT, hours";
    const offset = document.createElement("input"); offset.name = "offset"; offset.type = "number";
    offset.min = "-12"; offset.max = "14"; offset.step = "0.25"; offset.required = true;
    offset.value = String(rule.offsetMinutes / 60); offsetLabel.append(offset);
    marker.addEventListener("change", () => {
      if (["МСК", "MSK"].includes(marker.value)) { offset.value = "3"; offset.readOnly = true; }
      else offset.readOnly = false;
    });
    marker.dispatchEvent(new Event("change"));
    const save = document.createElement("button"); save.type = "submit";
    save.textContent = getLocale() === "ru" ? "Сохранить для команды" : "Save for team";
    const cancel = document.createElement("button"); cancel.type = "button"; cancel.dataset.gmtCancel = "";
    cancel.textContent = getLocale() === "ru" ? "Отмена" : "Cancel";
    form.append(markerLabel, offsetLabel, save, cancel); cell.append(form); settingsRow.append(cell);
    button.closest("tr").after(settingsRow); offset.focus();
  }

  async function save(form) {
    const language = form.dataset.language;
    const label = form.elements.marker.value;
    const hours = Number(form.elements.offset.value);
    const offsetMinutes = Math.round(hours * 60);
    if (!MARKERS.includes(label) || !Number.isFinite(hours) || hours < -12 || hours > 14 ||
        Math.abs(hours * 60 - offsetMinutes) > 0.001 || (["МСК", "MSK"].includes(label) && offsetMinutes !== 180)) {
      status.textContent = t(getLocale(), "gmtSaveError"); return;
    }
    const memberCode = codeInput.value.trim();
    if (!memberCode || !api || !sharedData) {
      status.textContent = "Для публикации GMT введите личный код."; codeInput.focus(); return;
    }
    const saveButton = form.querySelector('button[type="submit"]'); saveButton.disabled = true;
    status.textContent = "Сохраняю правило GMT…";
    try {
      const response = await fetch(`${api}/v1/timezone-changes`, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${memberCode}` },
        body: JSON.stringify({ language, rule: { mode: "fixed", label, offsetMinutes }, baseVersion: sharedData.version }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Ошибка ${response.status}`);
      try { localStorage.setItem(CODE_KEY, memberCode); } catch { /* session still works */ }
      await refreshShared();
      status.textContent = `GMT опубликован · версия ${result.version}, автор ${result.actor}.`;
    } catch (error) { status.textContent = error.message; }
    finally { saveButton.disabled = false; }
  }

  async function refreshShared() {
    try {
      if (!codeInput.value) codeInput.value = localStorage.getItem(CODE_KEY) ?? "";
      const response = await fetch(new URL("data/collaboration-config.json", document.baseURI), { cache: "no-store" });
      const config = response.ok ? await response.json() : {};
      api = /^https:\/\//u.test(config.collabApi ?? "") ? config.collabApi.replace(/\/$/u, "") : "";
      if (!api) throw new Error("Общая таблица GMT недоступна.");
      const rulesResponse = await fetch(`${api}/v1/timezones`, { cache: "no-store" });
      if (!rulesResponse.ok) throw new Error(`Ошибка загрузки GMT: ${rulesResponse.status}`);
      const data = await rulesResponse.json();
      if (!setSharedTimezoneRules(data)) throw new Error("Некорректные правила GMT.");
      sharedData = data; refresh(); onChange();
      status.textContent = `Общие правила GMT загружены · версия ${data.version}.`;
      return true;
    } catch (error) { status.textContent = error.message; return false; }
  }

  body.addEventListener("click", (event) => {
    const settings = event.target.closest("button[data-gmt-settings]");
    if (settings) openSettings(settings);
    if (event.target.closest("button[data-gmt-cancel]")) body.querySelector(".gmt-settings-row")?.remove();
  });
  body.addEventListener("submit", (event) => {
    const form = event.target.closest("form.gmt-settings-form");
    if (form) { event.preventDefault(); void save(form); }
  });
  dateInput.addEventListener("change", refresh);
  timeInput.addEventListener("change", refresh);
  refresh(); void refreshShared();
  return { refresh, refreshShared };
}

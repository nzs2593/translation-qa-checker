import { LANGUAGE_PROFILES } from "./profiles.js";
import { formatTimezone, getTimezoneRule, seasonalOffsetMinutes, selectedSeasonOffsetMinutes, setSharedTimezoneRules, timezoneSourceLanguage, TIMEZONE_ZONES } from "./timezone-rules.js";
import { profileLabel, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);

export function initGmtView({ getLocale, onChange }) {
  const body = $("gmt-table-body");
  const status = $("gmt-status");
  const codeInput = $("gmt-member-code");
  let api = "";
  let sharedData = null;
  const exampleDate = $("gmt-example-date");
  const exampleTime = $("gmt-example-time");
  const exampleUtc = () => Date.parse(`${exampleDate.value || "2026-10-25"}T${exampleTime.value || "20:59"}:00Z`);
  const previewAt = (offsetMinutes) => {
    const date = new Date(exampleUtc() + offsetMinutes * 60000);
    return `${String(date.getUTCDate()).padStart(2, "0")}.${String(date.getUTCMonth() + 1).padStart(2, "0")}.${date.getUTCFullYear()} ${String(date.getUTCHours()).padStart(2, "0")}:${String(date.getUTCMinutes()).padStart(2, "0")}`;
  };
  try { codeInput.value = localStorage.getItem("checkform-member-code-v1") ?? ""; } catch { /* storage unavailable */ }
  codeInput.addEventListener("change", () => {
    try { localStorage.setItem("checkform-member-code-v1", codeInput.value.trim()); } catch { /* code still works this session */ }
  });

  async function refreshShared() {
    try {
      if (!codeInput.value) codeInput.value = localStorage.getItem("checkform-member-code-v1") ?? "";
      const configResponse = await fetch(new URL("data/collaboration-config.json", document.baseURI), { cache: "no-store" });
      const config = configResponse.ok ? await configResponse.json() : {};
      api = /^https:\/\//u.test(config.collabApi ?? "") ? config.collabApi.replace(/\/$/u, "") : "";
      if (!api) throw new Error("Общая таблица GMT недоступна.");
      const response = await fetch(`${api}/v1/timezones`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Ошибка загрузки GMT: ${response.status}`);
      const data = await response.json();
      if (!setSharedTimezoneRules(data)) throw new Error("Некорректные правила GMT.");
      sharedData = data;
      refresh();
      onChange();
      status.textContent = `Общие правила GMT загружены · версия ${data.version}.`;
      return true;
    } catch (error) { status.textContent = error.message; return false; }
  }

  function refresh() {
    const locale = getLocale();
    for (const [id, key] of [
      ["gmt-tab", "gmtTab"], ["gmt-title", "gmtTitle"], ["gmt-intro", "gmtIntro"],
      ["gmt-note", "gmtNote"], ["gmt-language-heading", "goalLanguage"],
      ["gmt-source-heading", "gmtSource"], ["gmt-rule-heading", "gmtRule"],
      ["gmt-marker-heading", "gmtMarker"], ["gmt-offset-heading", "gmtOffset"],
      ["gmt-example-heading", "gmtExample"], ["gmt-examples-title", "gmtExamplesTitle"],
      ["gmt-examples-copy", "gmtExamplesCopy"]
    ]) $(id).textContent = t(locale, key);
    body.replaceChildren();
    for (const [code, profile] of Object.entries(LANGUAGE_PROFILES)) {
      const rule = getTimezoneRule(code);
      const row = document.createElement("tr");
      row.dataset.language = code;
      const language = document.createElement("td");
      language.textContent = profileLabel(locale, code, profile.label);
      const lastEditor = sharedData?.lastEditors?.[code];
      if (lastEditor) {
        const byline = document.createElement("small"); byline.className = "gmt-editor";
        byline.textContent = `Изменил: ${lastEditor.actor} · ${new Date(lastEditor.changedAt).toLocaleString(locale === "ru" ? "ru-RU" : "en-GB")}`;
        language.append(byline);
      }
      const source = document.createElement("td");
      const sourceCode = timezoneSourceLanguage(code);
      source.textContent = profileLabel(locale, sourceCode, LANGUAGE_PROFILES[sourceCode].label);
      const modeCell = document.createElement("td");
      const mode = document.createElement("select"); mode.dataset.field = "mode";
      mode.add(new Option(t(locale, "gmtInherit"), "source"));
      mode.add(new Option(t(locale, "gmtEquivalent"), "equivalent"));
      mode.add(new Option(t(locale, "gmtFixed"), "fixed"));
      mode.add(new Option(t(locale, "gmtSeasonal"), "seasonal"));
      mode.value = rule.mode; modeCell.append(mode);
      const labelCell = document.createElement("td");
      const label = document.createElement("select"); label.dataset.field = "label";
      for (const value of ["GMT", "UTC", "МСК", "MSK"]) label.add(new Option(value, value));
      label.value = rule.label; label.disabled = rule.mode !== "fixed"; labelCell.append(label);
      const offsetCell = document.createElement("td");
      const offset = document.createElement("input"); offset.dataset.field = "offset";
      offset.type = "number"; offset.min = "-12"; offset.max = "14"; offset.step = "0.25";
      offset.value = String(rule.offsetMinutes / 60);
      offset.disabled = rule.mode !== "fixed" || ["MSK", "МСК"].includes(rule.label);
      offset.setAttribute("aria-label", `${code} · ${t(locale, "gmtOffset")}`); offsetCell.append(offset);
      const seasonCell = document.createElement("td");
      const group = document.createElement("div"); group.className = "gmt-season-buttons";
      for (const [value, caption] of [["auto", "Авто"], ["summer", "Лето"], ["winter", "Зима"]]) {
        const button = document.createElement("button"); button.type = "button";
        button.dataset.season = value; button.textContent = caption;
        button.setAttribute("aria-pressed", String(rule.mode === "seasonal" && (rule.season ?? "auto") === value));
        button.title = value === "auto" ? "Вычислять смещение по дате и выбранному поясу" : `Применять свой ${caption.toLowerCase()} режим`;
        group.append(button);
      }
      seasonCell.append(group);
      if (rule.mode === "seasonal") {
        const zone = document.createElement("select"); zone.dataset.field = "zone";
        zone.setAttribute("aria-label", `${code} · часовой пояс`);
        for (const [languageCode, zoneName] of Object.entries(TIMEZONE_ZONES)) {
          if (![...zone.options].some((option) => option.value === zoneName)) zone.add(new Option(zoneName, zoneName));
        }
        zone.value = rule.zone ?? TIMEZONE_ZONES[code];
        seasonCell.prepend(zone);
        const offsets = document.createElement("div"); offsets.className = "gmt-custom-offsets";
        for (const [season, caption, month] of [["winter", "Зима", 0], ["summer", "Лето", 6]]) {
          const field = document.createElement("label"); field.textContent = `${caption} GMT `;
          const input = document.createElement("input"); input.type = "number"; input.step = "0.25";
          input.min = "-12"; input.max = "14"; input.dataset.field = `${season}Offset`;
          input.value = String((rule[`${season}OffsetMinutes`] ?? seasonalOffsetMinutes(rule.zone, Date.UTC(2026, month, 15))) / 60);
          input.setAttribute("aria-label", `${code} · ${caption.toLowerCase()} · GMT часы`);
          field.append(input); offsets.append(field);
        }
        seasonCell.append(offsets);
      }
      const example = document.createElement("td"); example.className = "gmt-example";
      const winter = rule.mode === "seasonal" ? selectedSeasonOffsetMinutes({ ...rule, season: "winter" }, exampleUtc()) : null;
      const summer = rule.mode === "seasonal" ? selectedSeasonOffsetMinutes({ ...rule, season: "summer" }, exampleUtc()) : null;
      const sourcePreview = `${previewAt(0)} GMT`;
      example.textContent = rule.mode === "seasonal" ?
        `${sourcePreview} → ${previewAt(selectedSeasonOffsetMinutes(rule, exampleUtc()))} ${formatTimezone("GMT", selectedSeasonOffsetMinutes(rule, exampleUtc()))} · зима ${formatTimezone("GMT", winter)}, лето ${formatTimezone("GMT", summer)}`
        : rule.mode === "source" ? `${sourcePreview} → ${sourcePreview}`
        : rule.mode === "equivalent" ? `${sourcePreview} ↔ ${previewAt(180)} МСК`
          : `${sourcePreview} → ${previewAt(rule.offsetMinutes)} ${formatTimezone(rule.label, rule.offsetMinutes)}`;
      row.append(language, source, modeCell, labelCell, offsetCell, seasonCell, example);
      body.append(row);
    }
  }

  async function saveRow(row, input, requestedSeason = null) {
    const code = row.dataset.language;
    const mode = requestedSeason ? "seasonal" : row.querySelector('[data-field="mode"]').value;
    const label = row.querySelector('[data-field="label"]').value;
    const offset = Number(row.querySelector('[data-field="offset"]').value);
    const next = {
      mode, label: mode === "seasonal" ? "GMT" : label,
      offsetMinutes: mode === "seasonal" ? 0 : ["MSK", "МСК"].includes(label) ? 180 : Math.round(offset * 60),
      ...(mode === "seasonal" ? { zone: row.querySelector('[data-field="zone"]')?.value ?? getTimezoneRule(code).zone ?? TIMEZONE_ZONES[code],
        season: requestedSeason ?? getTimezoneRule(code).season ?? "auto",
        winterOffsetMinutes: Math.round(Number(row.querySelector('[data-field="winterOffset"]')?.value ??
          seasonalOffsetMinutes(getTimezoneRule(code).zone ?? TIMEZONE_ZONES[code], Date.UTC(2026, 0, 15)) / 60) * 60),
        summerOffsetMinutes: Math.round(Number(row.querySelector('[data-field="summerOffset"]')?.value ??
          seasonalOffsetMinutes(getTimezoneRule(code).zone ?? TIMEZONE_ZONES[code], Date.UTC(2026, 6, 15)) / 60) * 60) } : {})
    };
    if (!Number.isFinite(offset) || (mode === "fixed" && !["MSK", "МСК"].includes(label) &&
      Math.abs(offset * 60 - next.offsetMinutes) > 0.001) ||
      (mode === "seasonal" && ["winterOffset", "summerOffset"].some((field) => {
        const value = row.querySelector(`[data-field="${field}"]`)?.value;
        return value != null && (!Number.isFinite(Number(value)) || Math.abs(Number(value) * 60 - Math.round(Number(value) * 60)) > 0.001);
      }))) {
      status.textContent = t(getLocale(), "gmtSaveError");
      refresh();
      return;
    }
    const memberCode = codeInput.value.trim();
    if (!api || !sharedData || !memberCode) {
      status.textContent = "Для изменения общей таблицы GMT введите личный код.";
      refresh();
      return;
    }
    input.disabled = true;
    status.textContent = "Сохраняю правило GMT для команды…";
    try {
      const response = await fetch(`${api}/v1/timezone-changes`, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${memberCode}` },
        body: JSON.stringify({ language: code, rule: next, baseVersion: sharedData.version }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Ошибка ${response.status}`);
      try { localStorage.setItem("checkform-member-code-v1", memberCode); } catch { /* session still works */ }
      await refreshShared();
      status.textContent = `Правило GMT опубликовано · версия ${result.version}, автор ${result.actor}.`;
    } catch (error) { status.textContent = error.message; refresh(); }
    finally { input.disabled = false; }
  }

  body.addEventListener("change", (event) => {
    const input = event.target.closest("select, input");
    const row = input?.closest("tr[data-language]");
    if (row) void saveRow(row, input);
  });
  body.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-season]");
    const row = button?.closest("tr[data-language]");
    if (row && button.getAttribute("aria-pressed") !== "true") void saveRow(row, button, button.dataset.season);
  });
  exampleDate.addEventListener("change", refresh);
  exampleTime.addEventListener("change", refresh);

  refresh();
  refreshShared();
  return { refresh, refreshShared };
}

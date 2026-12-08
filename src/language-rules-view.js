import { LANGUAGE_PROFILES, setSharedLanguageRules, validLanguageProfile } from "./profiles.js";
import { profileLabel, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const ZONES = { en: "Europe/London", ru: "Europe/Moscow", es: "Europe/Madrid", "es-AR": "America/Argentina/Buenos_Aires",
  "uz-Cyrl": "Asia/Tashkent", "uz-Latn": "Asia/Tashkent", uk: "Europe/Kyiv", mn: "Asia/Ulaanbaatar",
  da: "Europe/Copenhagen", "pt-BR": "America/Sao_Paulo", az: "Asia/Baku" };
const FIELDS = { label: "language-rule-label", dateOrder: "language-rule-date-order", dateFormat: "language-rule-date-format",
  dateSeparator: "language-rule-date-separator", decimal: "language-rule-decimal", grouping: "language-rule-grouping",
  percentSpace: "language-rule-percent", quoteStyle: "language-rule-quotes", currencyPlacement: "language-rule-currency-placement",
  currencySpace: "language-rule-currency-space", defaultTimezoneZone: "language-rule-zone" };
const CODE_KEY = "checkform-member-code-v1";
function memberCode() { try { return localStorage.getItem(CODE_KEY) ?? ""; } catch { return ""; } }
function currencyLines(rules = {}) {
  return Object.entries(rules).map(([marker, rule]) => `${marker}; ${rule.placement === "prefix" ? "перед" : "после"}; ${rule.space === "nbsp" ? "неразрывный" : rule.space === " " ? "пробел" : "без пробела"}`).join("\n");
}
function parseCurrencyLines(text) {
  const result = {};
  for (const line of text.split(/\r?\n/u).map((part) => part.trim()).filter(Boolean)) {
    const [marker, placement, space, extra] = line.split(";").map((part) => part?.trim());
    if (!marker || extra || !["перед", "после"].includes(placement) || !["без пробела", "пробел", "неразрывный"].includes(space))
      throw new Error(`Проверьте строку валюты: ${line}`);
    result[marker.toUpperCase()] = { placement: placement === "перед" ? "prefix" : "suffix", space: space === "пробел" ? " " : space === "неразрывный" ? "nbsp" : "" };
  }
  return result;
}

export function initLanguageRulesView({ getLocale, onChange = () => {} }) {
  const form = $("language-rule-form");
  const status = $("language-rule-status");
  let api = "", sharedData = null, editingCode = "";

  function showForm(code = "") {
    editingCode = code;
    $("language-rule-form-title").textContent = code ? `Изменить правило · ${code}` : "Новый язык";
    $("language-rule-code").value = code;
    $("language-rule-code").readOnly = Boolean(code);
    $("language-rule-base").disabled = Boolean(code);
    const baseCode = code || $("language-rule-base").value || "en";
    const profile = LANGUAGE_PROFILES[baseCode] ?? LANGUAGE_PROFILES.en;
    for (const [field, id] of Object.entries(FIELDS)) {
      const value = field === "defaultTimezoneZone" ? profile[field] ?? ZONES[baseCode] ?? "Etc/UTC" : profile[field];
      $(id).value = field === "percentSpace" ? String(value) : value ?? "";
    }
    if (!code) $("language-rule-label").value = "";
    $("language-rule-currency-rules").value = currencyLines(profile.currencyRules);
    $("language-rule-member-code").value = memberCode();
    form.hidden = false;
    form.scrollIntoView({ block: "nearest" });
    $(code ? "language-rule-label" : "language-rule-code").focus();
  }

  function refresh() {
    const locale = getLocale();
    for (const [id, key] of [["language-rules-tab", "rulesTab"], ["language-rules-title", "rulesTitle"],
      ["language-rules-intro", "rulesIntro"], ["language-rules-note", "rulesNote"],
      ["rules-language-heading", "rulesLanguage"], ["rules-date-heading", "rulesDate"],
      ["rules-number-heading", "rulesNumber"], ["rules-currency-heading", "rulesCurrency"],
      ["rules-percent-heading", "rulesPercent"], ["rules-quotes-heading", "rulesQuotes"],
      ["rules-notes-heading", "rulesNotes"], ["language-rules-checks-title", "rulesChecksTitle"],
      ["language-rules-checks-copy", "rulesChecksCopy"]]) $(id).textContent = t(locale, key);
    const base = $("language-rule-base"), selected = base.value;
    base.replaceChildren();
    for (const [code, profile] of Object.entries(LANGUAGE_PROFILES)) base.add(new Option(`${profile.label} (${code})`, code));
    base.value = selected && LANGUAGE_PROFILES[selected] ? selected : "en";
    const body = $("language-rules-body"); body.replaceChildren();
    for (const [code, profile] of Object.entries(LANGUAGE_PROFILES)) {
      const row = document.createElement("tr");
      const group = profile.grouping === "nbsp" ? "\u00a0" : profile.grouping;
      const date = profile.dateOrder === "YMD" ? `2026${profile.dateSeparator}03${profile.dateSeparator}17` :
        profile.dateOrder === "MDY" ? `03${profile.dateSeparator}17${profile.dateSeparator}2026` : `17${profile.dateSeparator}03${profile.dateSeparator}2026`;
      const currencySpace = profile.currencySpace === "nbsp" ? "\u00a0" : profile.currencySpace;
      const money = profile.currencyPlacement === "prefix" ? `€${currencySpace}100` : `100${currencySpace}€`;
      const quote = { guillemets: "«…»", "uk-single": "‘…’", double: '"…"', "curly-double": "“…”" }[profile.quoteStyle] ?? "—";
      const editor = sharedData?.lastEditors?.[code];
      for (const value of [`${profileLabel(locale, code, profile.label)} (${code})`, `${profile.dateFormat}\n${date}`,
        `12${profile.decimal}35 · 12${group}345`, money, `25${profile.percentSpace ? " " : ""}%`, quote,
        `${editor ? `Изменил: ${editor.actor}\n` : ""}${Object.keys(profile.currencyRules ?? {}).length} исключений для валют`]) {
        const cell = document.createElement("td"); cell.textContent = value; row.append(cell);
      }
      const action = document.createElement("td"), button = document.createElement("button");
      button.type = "button"; button.className = "language-rule-edit"; button.dataset.languageRule = code;
      button.textContent = locale === "ru" ? "Изменить" : "Edit";
      action.append(button); row.append(action); body.append(row);
    }
  }

  async function refreshShared() {
    try {
      const configResponse = await fetch(new URL("data/collaboration-config.json", document.baseURI), { cache: "no-store" });
      const config = configResponse.ok ? await configResponse.json() : {};
      api = /^https:\/\//u.test(config.collabApi ?? "") ? config.collabApi.replace(/\/$/u, "") : "";
      if (!api) throw new Error("Общие языковые правила недоступны.");
      const response = await fetch(`${api}/v1/language-rules`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Ошибка загрузки правил: ${response.status}`);
      const data = await response.json();
      if (!setSharedLanguageRules(data)) throw new Error("Некорректные языковые правила.");
      sharedData = data; onChange(); refresh();
      status.textContent = `Общие правила загружены · версия ${data.version}.`;
      return true;
    } catch (error) { status.textContent = error.message; return false; }
  }

  $("language-rule-new").addEventListener("click", () => showForm());
  $("language-rule-cancel").addEventListener("click", () => { form.hidden = true; });
  $("language-rule-base").addEventListener("change", () => {
    if (editingCode) return;
    const code = $("language-rule-code").value, label = $("language-rule-label").value;
    showForm();
    $("language-rule-code").value = code;
    $("language-rule-label").value = label;
  });
  $("language-rules-body").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-language-rule]");
    if (button) showForm(button.dataset.languageRule);
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      if (!sharedData || !api) throw new Error("Сначала загрузите общие правила.");
      const code = $("language-rule-code").value.trim();
      if (LANGUAGE_PROFILES[code] && !editingCode) throw new Error("Такой язык уже есть. Используйте «Изменить».");
      const base = LANGUAGE_PROFILES[editingCode || $("language-rule-base").value] ?? LANGUAGE_PROFILES.en;
      const profile = { ...base };
      for (const [field, id] of Object.entries(FIELDS)) profile[field] = field === "percentSpace" ? $(id).value === "true" : $(id).value;
      profile.quoteStyle ||= null;
      profile.currencyRules = parseCurrencyLines($("language-rule-currency-rules").value);
      try { new Intl.DateTimeFormat("en", { timeZone: profile.defaultTimezoneZone }); } catch { throw new Error("Укажите существующий часовой пояс столицы, например Europe/Paris."); }
      if (!validLanguageProfile(profile)) throw new Error("Проверьте поля: десятичный знак и разделитель тысяч должны различаться.");
      const personalCode = $("language-rule-member-code").value.trim() || memberCode();
      if (!personalCode) throw new Error("Введите личный код.");
      status.textContent = "Сохраняю языковое правило…";
      const response = await fetch(`${api}/v1/language-rule-changes`, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${personalCode}` },
        body: JSON.stringify({ code, profile, baseVersion: sharedData.version }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Ошибка ${response.status}`);
      form.hidden = true; await refreshShared();
      status.textContent = `Правило опубликовано · версия ${result.version}, автор ${result.actor}.`;
    } catch (error) { status.textContent = error.message; }
  });

  $("language-rule-access").addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-invite]");
    if (!button) return;
    const output = $("language-rule-invite-result");
    const adminCode = $("language-rule-admin-code").value.trim() || memberCode();
    if (!adminCode || !api) { output.textContent = "Введите ваш личный код и загрузите общие правила."; return; }
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const bytes = crypto.getRandomValues(new Uint8Array(20));
    const code = [...bytes].map((byte) => alphabet[byte & 31]).join("").match(/.{1,5}/gu).join("-");
    button.disabled = true;
    try {
      const response = await fetch(`${api}/v1/invite`, { method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${adminCode}` },
        body: JSON.stringify({ memberId: button.dataset.invite, code }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `Ошибка ${response.status}`);
      output.textContent = `${result.memberId}: ${code} · Скопируйте сейчас; код повторно не показывается.`;
    } catch (error) { output.textContent = error.message; button.disabled = false; }
  });

  refresh(); void refreshShared();
  return { refresh, refreshShared };
}

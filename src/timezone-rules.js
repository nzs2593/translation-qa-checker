import { LANGUAGE_PROFILES } from "./profiles.js";

const STORAGE_KEY = "checkform-timezone-rules-v1";
const SOURCE_LANGUAGE = Object.freeze({ uk: "ru" });
export const TIMEZONE_ZONES = Object.freeze({
  en: "Europe/London", ru: "Europe/Moscow", es: "Europe/Madrid", "es-AR": "America/Argentina/Buenos_Aires",
  "uz-Cyrl": "Asia/Tashkent", "uz-Latn": "Asia/Tashkent", uk: "Europe/Kyiv", mn: "Asia/Ulaanbaatar",
  da: "Europe/Copenhagen", "pt-BR": "America/Sao_Paulo", az: "Asia/Baku", hr: "Europe/Zagreb"
});
export function defaultTimezoneZone(code) {
  return LANGUAGE_PROFILES[code]?.defaultTimezoneZone ?? TIMEZONE_ZONES[code] ?? "Etc/UTC";
}
const DEFAULT_OFFSETS = Object.freeze({ en: 0, ru: 180, es: 60, "es-AR": -180,
  "uz-Cyrl": 300, "uz-Latn": 300, uk: 120, mn: 480, da: 60, "pt-BR": -180, az: 240, hr: 60 });
function fixedDefault(code) {
  return { mode: "fixed", label: code === "ru" ? "МСК" : "GMT",
    offsetMinutes: DEFAULT_OFFSETS[code] ?? seasonalOffsetMinutes(defaultTimezoneZone(code), Date.UTC(2026, 11, 8, 12)) ?? 0 };
}
function currentFixedRule(code, rule) {
  if (!rule || rule.mode === "fixed") return rule ?? fixedDefault(code);
  // Older published seasonal/equivalent rows remain readable, but the live workspace uses a manual fixed offset.
  return fixedDefault(code);
}

let edits = {};
let shared = {};

export function setSharedTimezoneRules(data) {
  if (data?.schema !== "checkform-shared-timezones-v1" || !Number.isInteger(data.version) ||
      !data.overrides || typeof data.overrides !== "object" || Array.isArray(data.overrides) ||
      Object.entries(data.overrides).some(([code, rule]) => !(code in LANGUAGE_PROFILES) || !validTimezoneRule(rule))) return false;
  shared = Object.fromEntries(Object.entries(data.overrides).map(([code, rule]) => [code, currentFixedRule(code, rule)]));
  return true;
}

function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function timezoneSourceLanguage(targetLanguage) {
  return SOURCE_LANGUAGE[targetLanguage] ?? "en";
}

export function validTimezoneRule(rule) {
  return Boolean(rule && ["source", "fixed", "equivalent", "seasonal"].includes(rule.mode) &&
    ["GMT", "UTC", "MSK", "МСК"].includes(rule.label) &&
    Number.isInteger(rule.offsetMinutes) && rule.offsetMinutes >= -720 && rule.offsetMinutes <= 840 &&
    (rule.mode !== "seasonal" || typeof rule.zone === "string" && (() => {
      try { new Intl.DateTimeFormat("en", { timeZone: rule.zone }); return true; } catch { return false; }
    })() &&
      [rule.winterOffsetMinutes, rule.summerOffsetMinutes].every((value) => value == null ||
        Number.isInteger(value) && value >= -720 && value <= 840) &&
      (rule.season == null || ["auto", "summer", "winter"].includes(rule.season))) &&
    !(["MSK", "МСК"].includes(rule.label) && rule.offsetMinutes !== 180));
}

export function loadTimezoneRules(storage = browserStorage()) {
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "{}");
    edits = Object.fromEntries(Object.entries(parsed ?? {}).filter(([code, rule]) =>
      code in LANGUAGE_PROFILES && validTimezoneRule(rule)).map(([code, rule]) => [code, currentFixedRule(code, rule)]));
  } catch { edits = {}; }
  return getTimezoneRules();
}

export function getTimezoneRules() {
  return Object.fromEntries(Object.keys(LANGUAGE_PROFILES).map((code) => [code, getTimezoneRule(code)]));
}

export function getTimezoneRule(code) {
  return { ...(shared[code] ?? edits[code] ?? fixedDefault(code)) };
}

export function updateTimezoneRule(code, rule, storage = browserStorage()) {
  if (!(code in LANGUAGE_PROFILES) || !validTimezoneRule(rule)) return false;
  const next = { ...edits, [code]: { mode: rule.mode, label: rule.label, offsetMinutes: rule.offsetMinutes,
    ...(rule.mode === "seasonal" ? { zone: rule.zone, season: rule.season ?? "auto",
      ...(rule.winterOffsetMinutes != null ? { winterOffsetMinutes: rule.winterOffsetMinutes } : {}),
      ...(rule.summerOffsetMinutes != null ? { summerOffsetMinutes: rule.summerOffsetMinutes } : {}) } : {}) } };
  try { storage?.setItem(STORAGE_KEY, JSON.stringify(next)); edits = next; return true; }
  catch { return false; }
}

export function formatTimezone(label, offsetMinutes) {
  if (label === "MSK" || label === "МСК") return label;
  if (offsetMinutes === 0) return label;
  const absolute = Math.abs(offsetMinutes);
  const hours = Math.floor(absolute / 60);
  const minutes = absolute % 60;
  return `${label}${offsetMinutes < 0 ? "-" : "+"}${hours}${minutes ? `:${String(minutes).padStart(2, "0")}` : ""}`;
}

export function seasonalOffsetMinutes(zone, utcMillis) {
  if (!Number.isFinite(utcMillis)) return null;
  const part = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" })
    .formatToParts(new Date(utcMillis)).find((item) => item.type === "timeZoneName")?.value;
  const match = /^GMT(?:([+-])(\d{1,2})(?::(\d{2}))?)?$/u.exec(part ?? "");
  if (!match) return null;
  return (match[1] === "-" ? -1 : 1) * (Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0));
}

export function selectedSeasonOffsetMinutes(rule, utcMillis) {
  if (!Number.isFinite(utcMillis)) return null;
  if (!rule?.season || rule.season === "auto") {
    const actual = seasonalOffsetMinutes(rule.zone, utcMillis);
    if (actual == null) return null;
    const year = new Date(utcMillis).getUTCFullYear();
    const southern = /^(?:America\/Argentina\/Buenos_Aires|America\/Sao_Paulo)$/u.test(rule.zone);
    const summer = seasonalOffsetMinutes(rule.zone, Date.UTC(year, southern ? 0 : 6, 15, 12));
    const winter = seasonalOffsetMinutes(rule.zone, Date.UTC(year, southern ? 6 : 0, 15, 12));
    const manual = summer !== winter && actual === summer ? rule.summerOffsetMinutes : rule.winterOffsetMinutes;
    return Number.isInteger(manual) ? manual : actual;
  }
  const manual = rule.season === "summer" ? rule.summerOffsetMinutes : rule.winterOffsetMinutes;
  if (Number.isInteger(manual)) return manual;
  const year = new Date(utcMillis).getUTCFullYear();
  const southern = /^(?:America\/Argentina\/Buenos_Aires|America\/Sao_Paulo)$/u.test(rule.zone);
  return seasonalOffsetMinutes(rule.zone, Date.UTC(year, rule.season === "summer" ? southern ? 0 : 6 : southern ? 6 : 0, 15, 12));
}

export function expectedTimezone(rule, sourceTimezone, utcMillis = null) {
  return rule?.mode === "fixed" ? { label: rule.label, offsetMinutes: rule.offsetMinutes }
    : rule?.mode === "seasonal" && Number.isFinite(utcMillis) ?
      { label: rule.label, offsetMinutes: selectedSeasonOffsetMinutes(rule, utcMillis) }
    : rule?.mode === "source" && sourceTimezone ? { label: sourceTimezone.name, offsetMinutes: sourceTimezone.offsetMinutes } : null;
}

import { createIssue, location } from "./domain.js";
import { expectedTimezone, formatTimezone } from "./timezone-rules.js";

const MONTHS = {
  az: "yanvar fevral mart aprel may iyun iyul avqust sentyabr oktyabr noyabr dekabr",
  en: "january february march april may june july august september october november december",
  es: "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre",
  ru: "января февраля марта апреля мая июня июля августа сентября октября ноября декабря",
  pt: "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro",
  da: "januar februar marts april maj juni juli august september oktober november december",
  uk: "січня лютого березня квітня травня червня липня серпня вересня жовтня грудня",
  hr: "siječnja veljače ožujka travnja svibnja lipnja srpnja kolovoza rujna listopada studenoga prosinca"
};
const MONTH_MAP = Object.fromEntries(Object.entries(MONTHS).flatMap(([language, words]) => words.split(" ").map((word, index) => [`${language}:${word}`, index + 1])));
const MONTH_WORDS = Object.values(MONTHS).join("|").replaceAll(" ", "|");
const DATE_RE = new RegExp(`(\\d{4})[-/.]\\s*(\\d{1,2})[-/.]\\s*(\\d{1,2})|(\\d{1,2})[-/.]\\s*(\\d{1,2})[-/.]\\s*(\\d{2,4})\\.?|(\\d{1,2})(?:st|nd|rd|th|\\.)?\\s+(?:de\\s+)?(${MONTH_WORDS})(?:\\s+(?:de|of))?\\s+(\\d{4})\\.?`, "giu");
const writtenDatePatterns = Object.fromEntries(["en", "az"].map(language => {
  const months = MONTHS[language].split(" ").join("|");
  const yearSuffix = language === "az" ? "(?:-c[ıiuü]\\s+il)?" : "";
  return [language, new RegExp('(?<![\\p{L}\\p{N}])(\\d{1,2})(?:st|nd|rd|th)?\\s+(' + months +
    ')(?!\\p{L})(?:\\s+(\\d{4})(?!\\d)' + yearSuffix + ')?', "giu")];
}));

export function maskWrittenCalendarDates(text, profile) {
  const pattern = profile.compareWrittenDays && writtenDatePatterns[profile.language];
  return pattern ? text.replace(pattern, match => " ".repeat(match.length)) : text;
}

const TIME_RE = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM|am|pm)?\s*(?:(?:-[\p{L}]+)\s*)?(?:(GMT|UTC|MSK|МСК)(?:\s*([+\-−])\s*(\d{1,2})(?::?(\d{2}))?)?)?/giu;

function parseTimezone(zone, sign, hours = "0", minutes = "0") {
  if (!zone) return null;
  const name = zone.toUpperCase();
  const h = (name === "MSK" || name === "МСК") && !sign ? 3 : Number(hours);
  const m = Number(minutes);
  if (h > 14 || m > 59 || (h === 14 && m !== 0)) return null;
  return { name, label: formatTimezone(name, (sign === "-" || sign === "−" ? -1 : 1) * (h * 60 + m)), offsetMinutes: (sign === "-" || sign === "−" ? -1 : 1) * (h * 60 + m) };
}

function resolveDate(match, profile) {
  let year; let month; let day;
  if (match[1]) [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  else if (match[4]) {
    const a = Number(match[4]); const b = Number(match[5]); year = Number(match[6]);
    year += year < 100 ? 2000 : 0;
    [day, month] = profile.dateOrder === "MDY" ? [b, a] : [a, b];
  } else if (match[7]) {
    day = Number(match[7]); year = Number(match[9] ?? 2000);
    const word = match[8].toLowerCase();
    month = MONTH_MAP[`${profile.language ?? "en"}:${word}`] ?? MONTH_MAP[`en:${word}`];
  }
  return year && month && day ? { year, month, day } : null;
}

function validDate(date) {
  if (!date) return true;
  const value = new Date(0);
  value.setUTCFullYear(date.year, date.month - 1, date.day);
  return value.getUTCFullYear() === date.year && value.getUTCMonth() === date.month - 1 && value.getUTCDate() === date.day;
}

function makeTemporal(text, dateMatch, timeMatch, profile) {
  const date = dateMatch ? resolveDate(dateMatch, profile) : null;
  let hour = timeMatch ? Number(timeMatch[1]) : 0;
  const minute = timeMatch ? Number(timeMatch[2]) : 0;
  const second = timeMatch?.[3] ? Number(timeMatch[3]) : 0;
  const ampm = timeMatch?.[4]?.toUpperCase();
  const validTime = !timeMatch || (hour >= (ampm ? 1 : 0) && hour <= (ampm ? 12 : 23) && minute <= 59 && second <= 59);
  if (ampm === "PM" && hour < 12) hour += 12;
  if (ampm === "AM" && hour === 12) hour = 0;
  const timezone = timeMatch ? parseTimezone(timeMatch[5], timeMatch[6], timeMatch[7] ?? "0", timeMatch[8] ?? "0") : null;
  const zoneStart = timeMatch?.[5] ? timeMatch.index + timeMatch[0].search(/GMT|UTC|MSK|МСК/iu) : null;
  const zoneRaw = zoneStart == null ? null : text.slice(zoneStart, timeMatch.index + timeMatch[0].length);
  const validTimezone = !timeMatch?.[5] || Boolean(timezone);
  const index = Math.min(dateMatch?.index ?? Infinity, timeMatch?.index ?? Infinity);
  const end = Math.max(dateMatch ? dateMatch.index + dateMatch[0].length : 0, timeMatch ? timeMatch.index + timeMatch[0].length : 0);
  const base = date ?? { year: 1970, month: 1, day: 1 };
  const utc = new Date(0);
  utc.setUTCFullYear(base.year, base.month - 1, base.day);
  utc.setUTCHours(hour, minute, second, 0);
  return {
    raw: text.slice(index, end), index, date, yearless: Boolean(dateMatch?.[7] && !dateMatch[9]),
    dateLocation: dateMatch ? location(dateMatch.index, dateMatch.index + dateMatch[0].length) : null,
    validDate: validDate(date), validTime, validTimezone, hasTime: Boolean(timeMatch),
    hour, minute, second, timezone, zoneRaw,
    timezoneLocation: zoneStart == null ? null : location(zoneStart, zoneStart + zoneRaw.length),
    utcMillis: validDate(date) && validTime && validTimezone ? utc.getTime() - (timezone?.offsetMinutes ?? 0) * 60000 : null,
    localKey: `${base.year}-${String(base.month).padStart(2, "0")}-${String(base.day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")}`
  };
}

function nearbyDate(text, time, dates, used, times) {
  let best = -1; let shortest = Infinity;
  for (const [index, date] of dates.entries()) {
    if (used.has(index)) continue;
    const gapStart = Math.min(time.index + time[0].length, date.index + date[0].length);
    const gapEnd = Math.max(time.index, date.index);
    const length = Math.max(0, gapEnd - gapStart);
    if (length > 96 || length >= shortest) continue;
    const gap = text.slice(gapStart, gapEnd);
    // A translated local time can be followed by the source GMT time in
    // parentheses before their shared date: 17:59 GMT-3 (20:59 GMT) del 25/10.
    const parentheticalClock = /\([^()]{0,60}\d{1,2}:\d{2}(?::\d{2})?\s*(?:GMT|UTC|MSK|МСК)(?:[+\-−]\d{1,2})?[^()]{0,30}\)/giu;
    const explanations = [...gap.matchAll(parentheticalClock)].filter((part) => !/\d{4}/u.test(part[0]));
    const cleanedGap = explanations.reduce((value, part) => value.replace(part[0], " "), gap).replace(/<\/?\d+>/gu, " ");
    if (cleanedGap.length > 32 || !/^[\s\u00a0,:]*(?:(?:on|at|the|del|de|las?|el|a|às?|em|saat|il|tarixində|tarixdə|día|dia)\s*|-c[ıiuü]\s*)*$/iu.test(cleanedGap)) continue;
    if (times.some((other) => other !== time && other.index >= gapStart && other.index < gapEnd &&
      !explanations.some((part) => other.index >= gapStart + part.index && other.index < gapStart + part.index + part[0].length))) continue;
    best = index; shortest = length;
  }
  return best;
}

export function parseTemporals(text, profile = {}) {
  const writtenPattern = profile.compareWrittenDays && writtenDatePatterns[profile.language];
  const written = writtenPattern ? [...text.matchAll(writtenPattern)] : [];
  const dates = [...text.matchAll(DATE_RE)].filter(date => !written.some(word => word.index === date.index));
  for (const match of written) {
    const date = [match[0]];
    date.index = match.index;
    [date[7], date[8], date[9]] = match.slice(1);
    dates.push(date);
  }
  dates.sort((a, b) => a.index - b.index);
  const clockText = profile.language === "hr" ? text.replace(/(?<!\d)([01]?\d|2[0-3])\.([0-5]\d)\.([0-5]\d)(?!\d)/gu, "$1:$2:$3") : text;
  const times = [...clockText.matchAll(TIME_RE)];
  const used = new Set();
  const result = times.map((time) => {
    const index = nearbyDate(text, time, dates, used, times);
    if (index >= 0) used.add(index);
    return makeTemporal(text, index >= 0 ? dates[index] : null, time, profile);
  });
  for (const [index, date] of dates.entries()) {
    if (!used.has(index)) result.push(makeTemporal(text, date, null, profile));
  }
  return result.sort((a, b) => a.index - b.index);
}

export function parseTemporal(text, profile = {}) {
  return parseTemporals(text, profile)[0] ?? null;
}

function sameMoment(source, target) {
  if (Boolean(source.date) !== Boolean(target.date) || source.hasTime !== target.hasTime) return false;
  if (source.hasTime && Boolean(source.timezone) !== Boolean(target.timezone)) return false;
  if (source.yearless !== target.yearless) return false;
  if (source.yearless && target.yearless) {
    return new Date(source.utcMillis).toISOString().slice(5) === new Date(target.utcMillis).toISOString().slice(5);
  }
  if (source.date && source.hasTime) return source.utcMillis === target.utcMillis;
  if (source.date) return source.localKey === target.localKey;
  if (source.timezone) {
    const sourceClock = source.hour * 60 + source.minute - source.timezone.offsetMinutes;
    const targetClock = target.hour * 60 + target.minute - target.timezone.offsetMinutes;
    return (sourceClock - targetClock) % 1440 === 0 && source.second === target.second;
  }
  return source.localKey === target.localKey;
}

function relativeDayIssue(sourceText, targetText, sourceItem, targetItem, targetLanguage) {
  if (sourceItem.date || targetItem.date || !sourceItem.timezone || !targetItem.timezone) return null;
  const sourceWord = /\b(today|tomorrow|yesterday)\b/iu.exec(sourceText);
  if (!sourceWord) return null;
  const dayPattern = targetLanguage === "az" ? /(?<!\p{L})(bu[\s\u00a0]+gün|sabah|dünən)(?!\p{L})/giu
    : targetLanguage === "uz" ? /(?<!\p{L})(bugun|ertaga|kecha)(?!\p{L})/giu : null;
  if (!dayPattern) return null;
  const prefixStart = Math.max(0, targetItem.index - 80);
  const nearby = targetText.slice(prefixStart, targetItem.index + targetItem.raw.length + 30);
  const targetWord = [...nearby.matchAll(dayPattern)].at(-1);
  const sourceDay = { today: 0, tomorrow: 1, yesterday: -1 }[sourceWord[1].toLowerCase()];
  const targetDay = !targetWord ? null : /^(?:bu[\s\u00a0]+gün|bugun)$/iu.test(targetWord[0]) ? 0
    : /^(?:sabah|ertaga)$/iu.test(targetWord[0]) ? 1 : -1;
  const minuteShift = sourceItem.hour * 60 + sourceItem.minute +
    targetItem.timezone.offsetMinutes - sourceItem.timezone.offsetMinutes;
  const expectedDay = sourceDay + Math.floor(minuteShift / 1440);
  if (expectedDay === targetDay || expectedDay < -1 || expectedDay > 1 ||
      targetDay === null && expectedDay === sourceDay) return null;
  const expectedWord = targetLanguage === "uz"
    ? { "-1": "kecha", 0: "bugun", 1: "ertaga" }[expectedDay]
    : { "-1": "dünən", 0: "bu gün", 1: "sabah" }[expectedDay];
  const start = targetWord ? prefixStart + targetWord.index : targetItem.index;
  const actual = targetWord?.[0] ?? null;
  return createIssue({ error_type: "RELATIVE_DAY_MISMATCH", pool: "Dates & Time", severity: "Major",
    location_in_source: location(sourceItem.index, sourceItem.index + sourceItem.raw.length),
    location_in_target: location(start, start + (actual?.length ?? targetItem.raw.length)),
    relativeDay: { expected: expectedWord, actual },
    explanation: actual ? `The converted time falls on ${expectedWord}, but the translation says ${actual}.`
      : `The converted time falls on ${expectedWord}, but the translation does not specify the new day.` });
}

function issueFor(source, target, error_type, explanation, targetLocation = null, timezone = null, date = null) {
  return createIssue({
    error_type, pool: "Dates & Time", severity: ["TIMEZONE_EXTRA", "TIMEZONE_FORMAT"].includes(error_type) ? "Minor" : "Major",
    location_in_source: source ? location(source.index, source.index + source.raw.length) : location(0, 0),
    location_in_target: targetLocation ?? (target ? location(target.index, target.index + target.raw.length) : location(0, 0)),
    explanation, timezone, date
  });
}

export function checkDatesAndTime(source, target, { sourceProfile, targetProfile, targetTimezoneRule = null }) {
  const sourceItems = parseTemporals(source, sourceProfile);
  const targetItems = parseTemporals(target, targetProfile);
  const invalid = [...sourceItems, ...targetItems].filter((item) => !item.validDate || !item.validTime || !item.validTimezone);
  if (invalid.length) return invalid.map((item) => issueFor(sourceItems.includes(item) ? item : null, targetItems.includes(item) ? item : null, "INVALID_DATE", "A calendar date, clock time, or GMT offset is invalid in the source or target."));
  // The target may repeat the original GMT moments in a parenthesis. Those
  // repetitions cannot excuse an incorrect converted time earlier in the line.
  const outsideParentheses = targetItems.filter((item) => {
    let depth = 0;
    for (const character of target.slice(0, item.index)) {
      if (character === "(") depth++;
      else if (character === ")") depth = Math.max(0, depth - 1);
    }
    return depth === 0;
  });
  const comparisonItems = outsideParentheses.length >= sourceItems.length ? outsideParentheses : targetItems;
  // Translators can reorder time clauses while preserving every moment.
  // Pair equal instants first, then report genuine remaining mismatches.
  const unmatched = [...comparisonItems];
  const pairs = sourceItems.map((sourceItem) => {
    let index = unmatched.findIndex((item) => sameMoment(sourceItem, item));
    if (index < 0) index = 0;
    return [sourceItem, unmatched.splice(index, 1)[0]];
  });
  return pairs.flatMap(([sourceItem, targetItem]) => {
    if (!targetItem) return issueFor(sourceItem, null, "DATETIME_MISMATCH", "A source date or time is missing from the target.");
    if (sourceItem.timezone && !targetItem.timezone) return issueFor(sourceItem, targetItem, "TIMEZONE_MISSING", "Timezone is present in the source but missing in the target.");
    if (!sourceItem.timezone && targetItem.timezone) return issueFor(sourceItem, targetItem, "TIMEZONE_EXTRA", "Target adds a timezone that is not present in the source.");
    const expected = targetTimezoneRule ? expectedTimezone(targetTimezoneRule, sourceItem.timezone, sourceItem.date && !sourceItem.yearless ? sourceItem.utcMillis : null) : null;
    const canonicalTarget = targetItem.timezone ? formatTimezone(targetItem.timezone.name, targetItem.timezone.offsetMinutes) : null;
    const formatIssue = targetItem.timezone && targetItem.zoneRaw !== canonicalTarget
      ? issueFor(sourceItem, targetItem, "TIMEZONE_FORMAT", `Timezone marker must not contain spaces or non-standard characters: use ${canonicalTarget}.`, targetItem.timezoneLocation, { expected: canonicalTarget, actual: targetItem.zoneRaw }) : null;
    const expectedMarker = expected ? formatTimezone(expected.label, expected.offsetMinutes) : null;
    if (expected && targetItem.timezone && targetItem.timezone.offsetMinutes !== expected.offsetMinutes)
      return [issueFor(sourceItem, targetItem, "TIMEZONE_OFFSET_MISMATCH", `Expected ${expectedMarker} for the selected target profile; found ${targetItem.zoneRaw}.`, targetItem.timezoneLocation, { expected: expectedMarker, actual: targetItem.zoneRaw }), ...(formatIssue ? [formatIssue] : [])];
    if (expected && targetItem.timezone && targetItem.timezone.name !== expected.label)
      return [issueFor(sourceItem, targetItem, "TIMEZONE_LABEL_MISMATCH", `Expected timezone marker ${expectedMarker}; found ${targetItem.zoneRaw}.`, targetItem.timezoneLocation, { expected: expectedMarker, actual: targetItem.zoneRaw }), ...(formatIssue ? [formatIssue] : [])];
    if (targetItem && sameMoment(sourceItem, targetItem)) {
      const dayIssue = relativeDayIssue(source, target, sourceItem, targetItem, targetProfile.language);
      if (dayIssue) return [dayIssue, ...(formatIssue ? [formatIssue] : [])];
      const preferredOffset = targetProfile.preferredTimezoneOffsetMinutes;
      if (!targetTimezoneRule && preferredOffset != null && sourceItem.timezone && targetItem.timezone &&
          sourceItem.timezone.offsetMinutes !== preferredOffset && targetItem.timezone.offsetMinutes !== preferredOffset) {
        return issueFor(sourceItem, targetItem, "TIMEZONE_MISMATCH", "Target time is equivalent, but does not use the selected locale's GMT offset.");
      }
      return formatIssue ? [formatIssue] : [];
    }
    if (sourceItem.timezone && targetItem.timezone && sourceItem.localKey === targetItem.localKey && sourceItem.timezone.offsetMinutes !== targetItem.timezone.offsetMinutes) return issueFor(sourceItem, targetItem, "TIMEZONE_MISMATCH", "The local date/time matches, but the timezone offset differs.");
    if (sourceItem.date && targetItem.date && !sourceItem.hasTime && !targetItem.hasTime) return issueFor(sourceItem, targetItem, "DATE_MISMATCH", "Source and target contain different calendar dates.");
    if (sourceItem.date && targetItem.date && sourceItem.timezone && targetItem.timezone && sourceItem.utcMillis != null) {
      const expectedLocal = new Date(sourceItem.utcMillis + targetItem.timezone.offsetMinutes * 60000);
      const expectedDate = expectedLocal.toISOString().slice(0, 10);
      const actualDate = targetItem.localKey.slice(0, 10);
      if (expectedDate !== actualDate) {
        const dateText = target.slice(targetItem.dateLocation.start, targetItem.dateLocation.end);
        const separator = dateText.includes(".") ? "." : dateText.includes("/") ? "/" : "-";
        const displayDate = (iso) => {
          const [year, month, day] = iso.split("-");
          if (sourceItem.yearless && targetItem.yearless) return [day, month].join(separator);
          return targetProfile.dateOrder === "MDY" ? [month, day, year].join(separator)
            : targetProfile.dateOrder === "DMY" ? [day, month, year].join(separator) : iso;
        };
        return issueFor(sourceItem, targetItem, "DATE_MISMATCH",
          `After timezone conversion the target date should be ${expectedDate}; found ${actualDate}.`,
          targetItem.dateLocation, null, { expected: displayDate(expectedDate), actual: dateText, zone: targetItem.timezone.label });
      }
    }
    if (sourceItem.date && targetItem.date && sourceItem.hasTime && targetItem.hasTime && sourceItem.localKey.slice(0, 10) === targetItem.localKey.slice(0, 10) && sourceItem.localKey.slice(11) !== targetItem.localKey.slice(11)) return [issueFor(sourceItem, targetItem, "TIME_MISMATCH", "Source and target contain different clock times."), ...(formatIssue ? [formatIssue] : [])];
    return [issueFor(sourceItem, targetItem, "DATETIME_MISMATCH", "Source and target resolve to different moments in time after timezone normalization."), ...(formatIssue ? [formatIssue] : [])];
  }).flat();
}

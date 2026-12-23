import { spelledQuantities, unmatchedQuantities } from "./cardinal-match.js";
import { checkDatesAndTime, maskWrittenCalendarDates } from "./dates-time.js";
import { getTimezoneRule } from "./timezone-rules.js";
import { createIssue, location } from "./domain.js";
import { getProfile } from "./profiles.js";
import { checkGlossary } from "./glossary.js";
import { isLinkOnly, maskLinks } from "./text-masking.js";
import { pairHeaderBlocks, pairLabeledSegments } from "./segments.js";

const NUMBER_RE = /(?<![\w,])(?<!\d[.,])(?:\d{1,3}(?:[.,\u00a0 ]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)[Kk]?(?![\w]|[.,](?=\d))/g;
const PLACEHOLDER_RE = /\{[^{}]+\}|%\w+|\$\{[^}]+\}/g;
const MASKED_PLACEHOLDER_RE = /(?:(?:AR|ARS)\$)?[XХ](?:[.,][XХ]{3})+/gu;
const DATE_WORDS = "january|february|march|april|may|june|july|august|september|october|november|december|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря";
const DAY = "(?:0?[1-9]|[12]\\d|3[01])";
const MONTH = "(?:0?[1-9]|1[0-2])";
const TEMPORAL_TOKEN_RE = new RegExp(`\\b\\d{4}[-/.]\\d{1,2}[-/.]\\d{1,2}\\b|\\b${DAY}[/]${MONTH}(?:[/]\\d{2,4})?\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:(?:the|of|de)\\s+)?(?:${DATE_WORDS})(?:\\s+(?:de|of))?(?:\\s+\\d{4})?\\b|\\b(?:\\d{1,3}(?:st|nd|rd|th)?\\s+(?:minute|minutes)|(?:minute|minuto|minutos)\\s+\\d{1,3})\\b|\\b\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:AM|PM)?\\s*(?:(?:(?:GMT|UTC|MSK|МСК)(?:\\s*[+\\-−]\\s*\\d{0,2}(?::?\\d{2})?)?))?`, "giu");
const SCORE_RE = /\b\d{1,3}\s*[-:]\s*\d{1,3}\b/g;
const MALFORMED_DATE_RE = /\b(?:\d{1,2}[-/.]\d{1,2}[-/.]\d{5,}|\d{4}[-/.]\d{1,2}[-/.]\d{3,})\b/g;
const DATE_SHAPE_RE = /\b\d{1,4}[-/.]\d{1,2}[-/.]\d{1,4}\b/g;
const ATTACHED_NUMBER_WORD_RE = /(?:\b\d+(?:[.,]\d+)?[\p{Ll}][\p{L}]*\b|\b[\p{Ll}][\p{L}]*\d+(?:[.,]\d+)?\b)/gu;
const CURRENCY_RE = /ARS\$|AR\$|US\$|R\$|[€$£₽₮₼]|(?<![\w])(USD|EUR|GBP|RUB|UAH|KZT|MNT|AZN|UZS|BRL|BYN|CLP|HRK|kr\.)(?![\w])/gi;

function compareTokens(source, target, regex, issue) {
  const sourceTokens = [...source.matchAll(regex)].map((m) => m[0]);
  const targetTokens = [...target.matchAll(regex)].map((m) => m[0]);
  if (sourceTokens.join("|") === targetTokens.join("|")) return [];
  const sourceMatch = source.matchAll(regex).next().value;
  const targetMatch = target.matchAll(regex).next().value;
  return [createIssue({ ...issue, location_in_source: sourceMatch ? location(sourceMatch.index, sourceMatch.index + sourceMatch[0].length) : location(0, 0), location_in_target: targetMatch ? location(targetMatch.index, targetMatch.index + targetMatch[0].length) : location(0, 0) })];
}

function canonicalNumber(value) {
  const [integer, fraction] = value.split(".");
  const normalizedInteger = integer.replace(/^0+(?=\d)/, "");
  const normalizedFraction = fraction?.replace(/0+$/, "");
  return normalizedFraction ? `${normalizedInteger}.${normalizedFraction}` : normalizedInteger;
}

function normalizeNumber(token, profile) {
  const value = token.replace(/[\s\u00a0]/g, "");
  const compactThousands = /[Kk]$/u.test(value);
  const digits = compactThousands ? value.slice(0, -1) : value;
  const decimalSeparator = profile.decimal ?? ".";
  const alternateSeparator = decimalSeparator === "." ? "," : ".";
  const hasDecimal = digits.includes(decimalSeparator);
  const hasAlternate = digits.includes(alternateSeparator);
  let normalized;
  if (hasDecimal && hasAlternate) {
    const lastSeparator = Math.max(digits.lastIndexOf(decimalSeparator), digits.lastIndexOf(alternateSeparator));
    normalized = canonicalNumber(`${digits.slice(0, lastSeparator).replace(/[.,]/g, "")}.${digits.slice(lastSeparator + 1)}`);
  } else if (hasAlternate) {
    const parts = digits.split(alternateSeparator);
    const isGrouped = parts.length > 1 && parts.slice(1).every((part) => part.length === 3);
    normalized = isGrouped ? canonicalNumber(parts.join("")) : canonicalNumber(`${parts[0]}.${parts[1]}`);
  } else {
    normalized = canonicalNumber(hasDecimal ? digits.replace(decimalSeparator, ".") : digits);
  }
  return compactThousands ? String(Number(normalized) * 1000) : normalized;
}

const MEASUREMENT_UNIT = /(?<=\d)(?:kg|mg|g|km|cm|mm|ml|кг|мг|г|км|см|мм|мл)(?![\p{L}\p{N}])/giu;
function numberTokens(text, profile) {
  const masked = maskWrittenCalendarDates(maskLinks(text), profile)
    .replace(/(?<!\d)\d{1,2}\.\s*\d{1,2}\.\s*\d{2,4}\.?/gu, (token) => " ".repeat(token.length))
    .replace(/(?<!\d)\d{1,2}\.\s+(?:siječnja|veljače|ožujka|travnja|svibnja|lipnja|srpnja|kolovoza|rujna|listopada|studenoga|prosinca)\s+\d{4}\.?/giu,
      (token) => " ".repeat(token.length))
    .replace(MEASUREMENT_UNIT, unit => " ".repeat(unit.length))
    .replace(TEMPORAL_TOKEN_RE, token => {
      // Keep the day in a yearless written date. Both sides can then compare
      // it even when the target spells the month using another alphabet.
      const day = /^(\d{1,2})(?:st|nd|rd|th)?\s+/iu.exec(token);
      return day && !/\d{4}/u.test(token) && !/minutes?/iu.test(token)
        ? day[1] + " ".repeat(token.length - day[1].length) : " ".repeat(token.length);
    })
    .replace(/(?:GMT|UTC|MSK|МСК)\s*[+\-−]\s*\d{1,2}(?::?\d{2})?/giu,
      (token) => " ".repeat(token.length))
    .replace(SCORE_RE, (token) => " ".repeat(token.length))
    // Keep the numeric rank while removing locale-specific ordinal endings.
    .replace(/(\d+)(st|nd|rd|th)\b/giu, (_, digits, suffix) => digits + " ".repeat(suffix.length))
    .replace(/(\d+)(\.(?:er|°)|°)/giu, (_, digits, suffix) => digits + " ".repeat(suffix.length));
  return [...masked.matchAll(NUMBER_RE)].map((match) => ({
    raw: match[0], normalized: normalizeNumber(match[0], profile), index: match.index ?? 0
  }));
}

function shouldCompareTerminalPunctuation(source, target, targetProfile = {}) {
  const sourceText = source.trim();
  const targetText = target.trim();
  const sourceTerminal = sourceText.match(/[.!?]$/)?.[0] ?? "";
  const targetTerminal = targetText.match(/[.!?]$/)?.[0] ?? "";
  if (targetProfile.locale === "hr" && targetTerminal === "." && /\d{1,2}\.\s*\d{1,2}\.\s*\d{2,4}\.$/u.test(targetText)) return false;
  if (Boolean(sourceTerminal) === Boolean(targetTerminal)) return false;

  // Short headings and FAQ labels are not sentence-level punctuation pairs.
  const headingLike = sourceText.length < 90 && targetText.length < 120 &&
    !/[.!?,;]/.test(sourceText.slice(0, -1)) && !/[.!?,;]/.test(targetText.slice(0, -1));
  if (headingLike) return false;

  // List entries commonly use a semicolon in the target while the source
  // uses a full stop. This is formatting, not a translation defect.
  if (sourceTerminal === "." && targetText.endsWith(";") && /^[a-záéíóúüñ]/u.test(sourceText) && /^[a-záéíóúüñ]/u.test(targetText)) return false;
  return true;
}

function spanishQuestionMarkChecks(target) {
  const issues = [];
  for (const match of target.matchAll(/\?/g)) {
    const sentenceStart = Math.max(target.lastIndexOf(".", match.index - 1), target.lastIndexOf("!", match.index - 1), target.lastIndexOf("?", match.index - 1), target.lastIndexOf("\n", match.index - 1)) + 1;
    if (!target.slice(sentenceStart, match.index + 1).includes("¿")) {
      issues.push(createIssue({
        error_type: "SPANISH_QUESTION_MARKS", pool: "Punctuation", severity: "Minor",
        location_in_target: location(match.index, match.index + 1),
        explanation: "In Spanish, a question should open with ¿ and close with ?."
      }));
    }
  }
  for (const match of target.matchAll(/¿/g)) {
    const nextBoundary = target.slice(match.index + 1).search(/[.!?\n]/);
    const end = nextBoundary < 0 ? target.length : match.index + 1 + nextBoundary;
    if (!target.slice(match.index + 1, end + 1).includes("?")) {
      issues.push(createIssue({
        error_type: "SPANISH_QUESTION_MARKS", pool: "Punctuation", severity: "Minor",
        location_in_target: location(match.index, match.index + 1),
        explanation: "In Spanish, a question should open with ¿ and close with ?."
      }));
    }
  }
  return issues;
}

function spanishExclamationMarkChecks(target) {
  const issues = [];
  for (const match of target.matchAll(/!/g)) {
    const start = Math.max(target.lastIndexOf(".", match.index - 1), target.lastIndexOf("?", match.index - 1), target.lastIndexOf("!", match.index - 1), target.lastIndexOf("\n", match.index - 1)) + 1;
    if (!target.slice(start, match.index).includes("¡")) issues.push(createIssue({
      error_type: "SPANISH_EXCLAMATION_MARKS", pool: "Punctuation", severity: "Minor",
      location_in_target: location(match.index, match.index + 1),
      explanation: "In Spanish, an exclamation should open with ¡ and close with !."
    }));
  }
  for (const match of target.matchAll(/¡/g)) {
    const next = target.slice(match.index + 1).search(/[.!?\n]/);
    if (next < 0 || target[match.index + 1 + next] !== "!") issues.push(createIssue({
      error_type: "SPANISH_EXCLAMATION_MARKS", pool: "Punctuation", severity: "Minor",
      location_in_target: location(match.index, match.index + 1),
      explanation: "In Spanish, an exclamation should open with ¡ and close with !."
    }));
  }
  return issues;
}

function currencyForNumber(text, token) {
  for (const currency of text.matchAll(CURRENCY_RE)) {
    const start = currency.index ?? 0;
    const end = start + currency[0].length;
    const touches = (token.index >= end && /^[ \t\u00a0]*$/.test(text.slice(end, token.index))) ||
      (token.index + token.raw.length <= start && /^[ \t\u00a0]*$/.test(text.slice(token.index + token.raw.length, start)));
    if (touches) return canonicalCurrency(currency[0]);
  }
  return null;
}

function compareNumbersOutsideTemporalText(source, target, sourceProfile, targetProfile, compareCount = true) {
  MALFORMED_DATE_RE.lastIndex = 0;
  const malformedDate = MALFORMED_DATE_RE.exec(target);
  if (malformedDate) {
    DATE_SHAPE_RE.lastIndex = 0;
    const sourceDate = DATE_SHAPE_RE.exec(source);
    return [createIssue({
      error_type: "NUMBER_MISMATCH", pool: "Numbers", severity: "Major",
      location_in_source: sourceDate ? location(sourceDate.index, sourceDate.index + sourceDate[0].length) : location(0, 0),
      location_in_target: location(malformedDate.index, malformedDate.index + malformedDate[0].length),
      explanation: "A numeric date token contains an extra or malformed digit."
    })];
  }
  let sourceTokens = numberTokens(source, sourceProfile).map((token) => ({ ...token, currency: currencyForNumber(source, token) }));
  let targetTokens = numberTokens(target, targetProfile).map((token) => ({ ...token, currency: currencyForNumber(target, token) }));
  if (/\boctavos\s+de\s+final\b/iu.test(target)) {
    sourceTokens = sourceTokens.filter((token) => !(token.normalized === "16" &&
      /\bround\s+of\s*$/iu.test(source.slice(Math.max(0, token.index - 24), token.index))));
  }
  // Currency amounts have their own comparison. Remove them independently:
  // a translator may move an amount or reorder list items in a sentence.
  sourceTokens = sourceTokens.filter((token) => !token.currency);
  targetTokens = targetTokens.filter((token) => !token.currency);
  if (!compareCount && sourceTokens.length !== targetTokens.length) return [];
  const remaining = new Map();
  for (const token of targetTokens) {
    const bucket = remaining.get(token.normalized) ?? [];
    bucket.push(token);
    remaining.set(token.normalized, bucket);
  }
  const missing = [];
  for (const token of sourceTokens) {
    const bucket = remaining.get(token.normalized);
    if (bucket?.length) bucket.pop();
    else missing.push(token);
  }
  const extra = [...remaining.values()].flat();
  const [sourceToken] = missing.length ? unmatchedQuantities(missing, spelledQuantities(target, targetProfile.locale)) : [];
  const [targetToken] = extra.length ? unmatchedQuantities(extra, spelledQuantities(source, sourceProfile.locale)) : [];
  if (!sourceToken && !targetToken) return [];
  return [createIssue({ error_type: "NUMBER_MISMATCH", pool: "Numbers", severity: "Major", location_in_source: sourceToken ? location(sourceToken.index, sourceToken.index + sourceToken.raw.length) : location(0, 0), location_in_target: targetToken ? location(targetToken.index, targetToken.index + targetToken.raw.length) : location(0, 0), explanation: "Numeric values outside dates and times differ between source and target." })];
}

function compareAttachedNumberWords(source, target) {
  ATTACHED_NUMBER_WORD_RE.lastIndex = 0;
  const sourceTokens = new Set([...source.matchAll(ATTACHED_NUMBER_WORD_RE)].map(match => match[0].toLowerCase()));
  const targetMatch = [...target.matchAll(ATTACHED_NUMBER_WORD_RE)].find(match =>
    !match[0].match(MEASUREMENT_UNIT) && !sourceTokens.has(match[0].toLowerCase()));
  if (!targetMatch) return [];
  return [createIssue({
    error_type: "NUMBER_WORD_JOINED", pool: "Numbers", severity: "Minor",
    location_in_source: location(0, 0),
    location_in_target: location(targetMatch.index, targetMatch.index + targetMatch[0].length),
    explanation: "A number is attached to a word; check whether a space or a missing letter is required."
  })];
}

function maskedPlaceholderTokens(text) {
  return [...text.matchAll(MASKED_PLACEHOLDER_RE)].map((match) => ({
    raw: match[0], index: match.index ?? 0,
    shape: match[0].replace(/[XХ]/gu, "X").replace(/[.,]/g, "")
  }));
}

function compareMaskedPlaceholders(source, target) {
  const sourceTokens = maskedPlaceholderTokens(source);
  const targetTokens = maskedPlaceholderTokens(target);
  for (const [index, targetToken] of targetTokens.entries()) {
    if (!/[XХ]/u.test(targetToken.raw) || !/[X]/u.test(targetToken.raw) || !/[Х]/u.test(targetToken.raw)) continue;
    const sourceToken = sourceTokens[index];
    return [createIssue({
      error_type: "PLACEHOLDER_MISMATCH", pool: "Placeholders", severity: "Major",
      location_in_source: sourceToken ? location(sourceToken.index, sourceToken.index + sourceToken.raw.length) : location(0, 0),
      location_in_target: location(targetToken.index, targetToken.index + targetToken.raw.length),
      explanation: "A placeholder mixes Latin and Cyrillic characters in the target."
    })];
  }
  return [];
}

function offsetIssues(issues, targetOffset, sourceOffset = 0) {
  return issues.map((issue) => ({
    ...issue,
    location_in_source: issue.location_in_source ? location(issue.location_in_source.start + sourceOffset, issue.location_in_source.end + sourceOffset) : issue.location_in_source,
    location_in_target: location(issue.location_in_target.start + targetOffset, issue.location_in_target.end + targetOffset)
  }));
}

function splitParagraphs(text) {
  const paragraphs = [];
  const separator = /\r?\n(?:[ \t]*\r?\n)+/g;
  let start = 0;
  for (const match of text.matchAll(separator)) {
    const raw = text.slice(start, match.index);
    const leading = raw.search(/\S/);
    if (leading >= 0) paragraphs.push({ text: raw.trim(), start: start + leading });
    start = (match.index ?? 0) + match[0].length;
  }
  const raw = text.slice(start);
  const leading = raw.search(/\S/);
  if (leading >= 0) paragraphs.push({ text: raw.trim(), start: start + leading });
  return paragraphs;
}

function pairPlainParagraphs(source, target) {
  const sourceParagraphs = splitParagraphs(source);
  const targetParagraphs = splitParagraphs(target);
  if (sourceParagraphs.length < 2 || sourceParagraphs.length !== targetParagraphs.length) return [];
  return sourceParagraphs.map((sourceParagraph, index) => ({ source: sourceParagraph, target: targetParagraphs[index] }));
}

function pairPlainLines(source, target) {
  const sourceLines = source.split(/\r?\n/);
  const targetLines = target.split(/\r?\n/);
  if (sourceLines.length < 8 || sourceLines.length !== targetLines.length) return [];
  let sourceOffset = 0;
  let targetOffset = 0;
  const sourceNewlineLength = source.includes("\r\n") ? 2 : 1;
  const targetNewlineLength = target.includes("\r\n") ? 2 : 1;
  const pairs = sourceLines.map((sourceLine, index) => {
    const targetLine = targetLines[index];
    const pair = { source: { text: sourceLine, start: sourceOffset }, target: { text: targetLine, start: targetOffset } };
    sourceOffset += sourceLine.length + sourceNewlineLength;
    targetOffset += targetLine.length + targetNewlineLength;
    return pair;
  });
  return pairs.some((pair) => pair.source.text.trim() && pair.target.text.trim()) ? pairs : [];
}

function coreChecks(source, target, sourceProfile, targetProfile, includePunctuation = true, compareCount = true, targetTimezoneRule = null, checkCurrency = true) {
  const issues = [];
  issues.push(...checkDatesAndTime(source, target, { sourceProfile, targetProfile, targetTimezoneRule }));
  issues.push(...checkNumericDateFormat(source, target, targetProfile));
  issues.push(...compareNumbersOutsideTemporalText(source, target, sourceProfile, targetProfile, compareCount));
  issues.push(...compareAttachedNumberWords(source, target));
  const spanishQuestionIssues = targetProfile.language === "es" ? spanishQuestionMarkChecks(target) : [];
  issues.push(...spanishQuestionIssues);
  if (targetProfile.language === "es") issues.push(...spanishExclamationMarkChecks(target));
  issues.push(...compareTokens(source, target, PLACEHOLDER_RE, { error_type: "PLACEHOLDER_MISMATCH", pool: "Placeholders", severity: "Major", explanation: "A placeholder is missing or changed in the target." }));
  issues.push(...compareMaskedPlaceholders(source, target));
  if (includePunctuation && shouldCompareTerminalPunctuation(source, target, targetProfile) && !spanishQuestionIssues.length) {
    issues.push(createIssue({ error_type: "PUNCTUATION_MISMATCH", pool: "Punctuation", severity: "Minor", location_in_source: location(Math.max(source.trim().length - 1, 0), source.trim().length), location_in_target: location(Math.max(target.length - 1, 0), target.length), explanation: "Terminal punctuation differs between source and target." }));
  }
  return issues;
}

function checkNumericDateFormat(source, target, profile) {
  if (!profile.dateSeparator) return [];
  const sourceDates = [...source.matchAll(DATE_SHAPE_RE)];
  return [...target.matchAll(DATE_SHAPE_RE)].flatMap((match, index) => {
    const parts = match[0].split(/[-/.]/);
    const actualOrder = parts[0].length === 4 ? "YMD" : "DMY";
    const separators = match[0].match(/[-/.]/g) ?? [];
    if (actualOrder === profile.dateOrder && separators.every((separator) => separator === profile.dateSeparator)) return [];
    const counterpart = sourceDates[index];
    return [createIssue({
      error_type: "DATE_FORMAT", pool: "Dates & Time", severity: "Minor",
      location_in_source: counterpart ? location(counterpart.index, counterpart.index + counterpart[0].length) : location(0, 0),
      location_in_target: location(match.index, match.index + match[0].length),
      explanation: `Numeric dates in this language should use ${profile.dateFormat}.`,
      format: { expected: profile.dateFormat, actual: match[0] }
    })];
  });
}

function addSpacingChecks(target, targetProfile, issues) {
  const leading = target.match(/(^|\n)[ \t]+/);
  if (leading) {
    const start = leading.index + (leading[1] ? 1 : 0);
    issues.push(createIssue({ error_type: "LEADING_SPACE", pool: "Spacing", severity: "Minor", location_in_target: location(start, leading.index + leading[0].length), explanation: "Target contains a space at the beginning of a line." }));
  }
  const multiple = target.match(/ {2,}/);
  if (multiple) issues.push(createIssue({ error_type: "MULTIPLE_SPACES", pool: "Spacing", severity: "Minor", location_in_target: location(multiple.index, multiple.index + multiple[0].length), explanation: "Target contains consecutive spaces." }));
  const trailing = target.match(/[ \t]+(?=\r?\n|$)/);
  if (trailing) issues.push(createIssue({ error_type: "TRAILING_SPACE", pool: "Spacing", severity: "Minor", location_in_target: location(trailing.index, trailing.index + trailing[0].length), explanation: "Target contains a space at the end of a line." }));
  const beforePunctuation = target.match(/[ \t]+[,.!?;:]/);
  if (beforePunctuation) issues.push(createIssue({ error_type: "SPACE_BEFORE_PUNCTUATION", pool: "Spacing", severity: "Minor", location_in_target: location(beforePunctuation.index, beforePunctuation.index + beforePunctuation[0].length), explanation: "There is an unnecessary space before punctuation." }));
}

function addTimeFormatChecks(target, targetProfile, issues) {
  if (!["en", "es", "uz"].includes(targetProfile.language)) return;
  const match = target.match(/(?<!\d)\d:\d{2}[ \t]+(?:GMT|UTC|MSK|МСК)(?![\p{L}])/iu);
  if (match) issues.push(createIssue({
    error_type: "TIME_FORMAT", pool: "Dates & Time", severity: "Minor",
    location_in_target: location(match.index, match.index + match[0].length),
    explanation: "This language profile requires a two-digit hour when a timezone is shown."
  }));
}

function groupingMinimum(profile) { return profile.grouping === "nbsp" ? 5 : 4; }

function validGroupedNumber(raw, profile, strictDecimal = false) {
  if (/[Kk]$/u.test(raw)) return true;
  // Croatian prose also allows space grouping, starting at five digits.
  // Amounts use the currency format (period groups) below.
  if (profile.locale === "hr" && profile.grouping === "." && profile.decimal === "," && !strictDecimal) {
    if (/^\d{4}(?:,\d{1,3})?$/u.test(raw)) return true;
    if (/^\d{1,3}(?:[ \u00a0]\d{3})+(?:,\d{1,3})?$/u.test(raw)) {
      return raw.split(",")[0].replace(/\s/gu, "").length >= 5;
    }
  }
  const grouping = profile.grouping === "nbsp" ? "\u00a0" : profile.grouping;
  const escapedGrouping = grouping.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const escapedDecimal = profile.decimal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const min = groupingMinimum(profile);
  const plain = new RegExp(`^\\d{1,${min - 1}}(?:${escapedDecimal}\\d{1,${strictDecimal ? 2 : 3}})?$`, "u");
  const grouped = new RegExp(`^\\d{1,3}(?:${escapedGrouping}\\d{3})+(?:${escapedDecimal}\\d{1,${strictDecimal ? 2 : 3}})?$`, "u");
  return plain.test(raw) || grouped.test(raw);
}

function addNumberFormatChecks(source, target, sourceProfile, targetProfile, issues) {
  const sourceTokens = numberTokens(source, sourceProfile);
  for (const token of numberTokens(target, targetProfile)) {
    if (currencyForNumber(target, token) || /^\d{4}$/u.test(token.raw) && /^(?:19|20)\d{2}$/u.test(token.raw)) continue;
    const sameValue = sourceTokens.some((item) => item.normalized === token.normalized ||
      item.raw.replace(/\D/gu, "") === token.raw.replace(/\D/gu, ""));
    if (!sameValue) continue;
    // A single locale decimal followed by three digits can be a real decimal.
    // Only treat it as grouped if the source shows the same integer value.
    const ambiguous = new RegExp(`^\\d{1,3}${targetProfile.decimal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\d{3}$`, "u").test(token.raw);
    const sourceShowsInteger = sourceTokens.some((item) => item.normalized === token.raw.replace(/\D/gu, ""));
    if (ambiguous && !sourceShowsInteger) continue;
    // Betting handicaps, totals and odds are often displayed with a decimal
    // point in Croatian even though ordinary numbers use a decimal comma.
    if (["hr", "es-AR"].includes(targetProfile.locale) && /^\d+\.\d{1,2}$/u.test(token.raw) &&
        sourceTokens.some((item) => item.raw === token.raw) &&
        /\b(?:handicap|hándicap|hendikep|total|zbroj|odds|koeficijent|asian|azijski)\b/iu.test(`${source} ${target}`)) continue;
    if (ambiguous && sourceShowsInteger || !validGroupedNumber(token.raw, targetProfile)) {
      issues.push(createIssue({ error_type: "NUMBER_FORMAT", pool: "Numbers", severity: "Minor", location_in_target: location(token.index, token.index + token.raw.length), explanation: `Use ${targetProfile.grouping === "nbsp" ? "a non-breaking space" : `“${targetProfile.grouping}”`} between digit groups; group values from ${groupingMinimum(targetProfile)} digits.` }));
    }
  }
}

function addPercentageChecks(target, targetProfile, issues) {
  const match = target.match(/\d(?:[\d.,\u00a0 ]*)[ \t\u00a0]*%/);
  if (!match) return;
  const percentIndex = match[0].lastIndexOf("%");
  const actualSpace = match[0].slice(0, percentIndex).match(/[ \t\u00a0]+$/)?.[0] ?? "";
  const expectedSpace = targetProfile.locale === "hr" ? "\u00a0" : targetProfile.percentSpace ? " " : "";
  if (actualSpace !== expectedSpace) issues.push(createIssue({ error_type: "PERCENTAGE_FORMAT", pool: "Percentage", severity: "Minor", location_in_target: location(match.index, match.index + match[0].length), explanation: `The percentage sign should be placed ${targetProfile.percentSpace ? "after a space" : "without a space"}.` }));
}

function currencyRule(profile, marker) {
  return profile.currencyRules?.[marker.toUpperCase()] ?? { placement: profile.currencyPlacement, space: profile.currencySpace };
}

function canonicalCurrency(marker) {
  const upper = marker.toUpperCase();
  return ({ "ARS$": "AR$", "€": "EUR", "£": "GBP", "₽": "RUB", "₼": "AZN", "₮": "MNT" })[upper] ?? upper;
}

function sameCurrency(sourceMarker, targetMarker, sourceProfile) {
  if (sourceMarker === targetMarker) return true;
  // An English bare dollar sign is USD in this workflow; Argentine Spanish
  // spells that same currency explicitly as US$ to distinguish it from AR$.
  return sourceProfile.language === "en" && sourceMarker === "$" && ["US$", "USD"].includes(targetMarker);
}

function validCurrencyNumber(raw, profile) {
  if (["en", "es-AR"].includes(profile.locale) && /^\d+(?:[.,]\d+)?[Kk]$/u.test(raw)) return true;
  return validGroupedNumber(raw, profile, true);
}

function addCurrencyChecks(target, targetProfile, issues) {
  const numbers = numberTokens(target, targetProfile);
  for (const currency of target.matchAll(CURRENCY_RE)) {
    if (currency[0] === "$" && target[currency.index - 1] === "{") continue;
    const currencyStart = currency.index ?? 0;
    const currencyEnd = currencyStart + currency[0].length;
    const adjacent = numbers.find((number) =>
      (number.index >= currencyEnd && /^[ \t\u00a0]*$/.test(target.slice(currencyEnd, number.index))) ||
      (number.index + number.raw.length <= currencyStart && /^[ \t\u00a0]*$/.test(target.slice(number.index + number.raw.length, currencyStart)))
    );
    if (!adjacent) continue;
    if (currency[0].toUpperCase() === "ARS$" && targetProfile.currencyRules?.["AR$"]) {
      issues.push(createIssue({ error_type: "CURRENCY_FORMAT", pool: "Currency", severity: "Minor", location_in_target: location(currencyStart, currencyEnd), explanation: "Use the Argentine peso marker AR$ in this language profile." }));
      continue;
    }
    const rule = currencyRule(targetProfile, currency[0]);
    const fourDigitAmount = targetProfile.locale === "hr" && targetProfile.decimal === "," &&
      /^\d[. \u00a0]?\d{3}(?:,\d{1,2})?$/u.test(adjacent.raw);
    if (fourDigitAmount && /[. \u00a0]/u.test(adjacent.raw)) {
      const expected = adjacent.raw.replace(/[. \u00a0]/u, "") + (rule.space === "nbsp" ? "\u00a0" : rule.space) + currency[0];
      issues.push(createIssue({ error_type: "CURRENCY_NUMBER_FORMAT", pool: "Currency", severity: "Minor",
        location_in_target: location(adjacent.index, adjacent.index + adjacent.raw.length),
        currency: { expected, space: rule.space }, explanation: "Write four-digit Croatian amounts without grouping." }));
    } else if (!fourDigitAmount && !validCurrencyNumber(adjacent.raw, targetProfile)) {
      issues.push(createIssue({ error_type: "CURRENCY_NUMBER_FORMAT", pool: "Currency", severity: "Minor", location_in_target: location(adjacent.index, adjacent.index + adjacent.raw.length), explanation: "The amount does not use the target language's decimal and thousands separators." }));
    }
    const numberBefore = adjacent.index + adjacent.raw.length <= currencyStart;
    const actualPlacement = numberBefore ? "suffix" : "prefix";
    const betweenStart = actualPlacement === "suffix" ? adjacent.index + adjacent.raw.length : currencyEnd;
    const betweenEnd = actualPlacement === "suffix" ? currencyStart : adjacent.index;
    const actualSpace = target.slice(betweenStart, betweenEnd);
    const expectedSpace = rule.space === "nbsp" ? "\u00a0" : rule.space ?? "";
    // A non-breaking space satisfies a profile that only specifies "a space".
    // Profiles explicitly requiring NBSP still keep that stricter rule.
    const spacingMatches = actualSpace === expectedSpace || rule.space === " " && actualSpace === "\u00a0";
    if (actualPlacement !== rule.placement || !spacingMatches) {
      const example = rule.placement === "prefix" ? `${currency[0]}${expectedSpace}${adjacent.raw}` : `${adjacent.raw}${expectedSpace}${currency[0]}`;
      issues.push(createIssue({ error_type: "CURRENCY_FORMAT", pool: "Currency", severity: "Minor", location_in_target: location(Math.min(currencyStart, adjacent.index), Math.max(currencyEnd, adjacent.index + adjacent.raw.length)), currency: { expected: example, space: rule.space }, explanation: `Use ${example} (${rule.space === "nbsp" ? "a non-breaking space" : expectedSpace ? "a space" : "no space"} between the amount and currency symbol).` }));
    }
  }
}

function addCurrencyComparisons(source, target, sourceProfile, targetProfile, issues) {
  const sourceMatches = [...source.matchAll(CURRENCY_RE)];
  const targetMatches = [...target.matchAll(CURRENCY_RE)];
  const sourceCurrencies = sourceMatches.map((match) => canonicalCurrency(match[0]));
  const targetCurrencies = targetMatches.map((match) => canonicalCurrency(match[0]));
  if (sourceCurrencies.length !== targetCurrencies.length) return;
  const sourceNumbers = numberTokens(source, sourceProfile);
  const targetNumbers = numberTokens(target, targetProfile);
  const adjacentNumber = (text, numbers, currency) => {
    const start = currency.index ?? 0;
    const end = start + currency[0].length;
    return numbers.find((number) =>
      (number.index >= end && /^[ \t\u00a0]*$/.test(text.slice(end, number.index))) ||
      (number.index + number.raw.length <= start && /^[ \t\u00a0]*$/.test(text.slice(number.index + number.raw.length, start)))
    );
  };
  const targets = targetMatches.map((match, index) => ({
    match, currency: targetCurrencies[index], number: adjacentNumber(target, targetNumbers, match), used: false
  }));
  for (let index = 0; index < sourceCurrencies.length; index += 1) {
    const sourceMatch = sourceMatches[index];
    const sourceNumber = adjacentNumber(source, sourceNumbers, sourceMatch);
    const targetEntry = targets.find((item) => !item.used && sourceNumber && item.number &&
      sameCurrency(sourceCurrencies[index], item.currency, sourceProfile) &&
      sourceNumber.normalized === item.number.normalized) ?? targets.find((item) => !item.used);
    if (!targetEntry) continue;
    targetEntry.used = true;
    const targetMatch = targetEntry.match;
    const targetNumber = targetEntry.number;
    const sourceRange = location(Math.min(sourceMatch.index, sourceNumber?.index ?? sourceMatch.index), Math.max(sourceMatch.index + sourceMatch[0].length, sourceNumber ? sourceNumber.index + sourceNumber.raw.length : 0));
    const targetRange = location(Math.min(targetMatch.index, targetNumber?.index ?? targetMatch.index), Math.max(targetMatch.index + targetMatch[0].length, targetNumber ? targetNumber.index + targetNumber.raw.length : 0));
    if (!sameCurrency(sourceCurrencies[index], targetEntry.currency, sourceProfile)) {
      issues.push(createIssue({ error_type: "CURRENCY_CONVERSION_REVIEW", pool: "Currency", severity: "Info", location_in_source: sourceRange, location_in_target: targetRange, explanation: "The currency changes between source and target. Verify the converted amount against the market rules." }));
    } else if (sourceNumber && targetNumber && sourceNumber.normalized !== targetNumber.normalized) {
      issues.push(createIssue({ error_type: "CURRENCY_AMOUNT_MISMATCH", pool: "Currency", severity: "Major", location_in_source: sourceRange, location_in_target: targetRange, explanation: "The currency is unchanged but the numeric amount differs after locale formatting is normalized." }));
    }
  }
}

function addQuotationChecks(target, targetProfile, issues) {
  if (!targetProfile.quoteStyle) return;
  if (targetProfile.quoteStyle === "double") {
    // Apostrophes inside words (o'yin, so'm) are letters in Uzbek Latin.
    // Only the actual double quote delimiters need to be paired.
    const quotes = [...target.matchAll(/"/gu)];
    if (quotes.length % 2) {
      const unmatched = quotes.at(-1);
      issues.push(createIssue({ error_type: "QUOTATION_UNPAIRED", pool: "Punctuation", severity: "Minor",
        location_in_target: location(unmatched.index, unmatched.index + 1),
        explanation: "A double quotation mark has no matching partner." }));
    }
  }
  const invalid = targetProfile.quoteStyle === "guillemets" ? target.match(/["“”]/)
    : targetProfile.quoteStyle === "double" ? target.match(/[«»“”]/)
      : targetProfile.quoteStyle === "croatian" ? target.match(/[«»]/)
      : targetProfile.quoteStyle === "curly-double" ? target.match(/[«»"]/)
        : target.match(/"/);
  if (invalid) issues.push(createIssue({ error_type: "QUOTATION_STYLE", pool: "Punctuation", severity: "Minor", location_in_target: location(invalid.index, invalid.index + invalid[0].length), explanation: "Quotation marks do not follow the selected language profile." }));
}

function addLightChecks(source, target, sourceProfile, targetProfile, issues, checkCurrency = true) {
  addSpacingChecks(target, targetProfile, issues);
  addTimeFormatChecks(target, targetProfile, issues);
  addNumberFormatChecks(source, target, sourceProfile, targetProfile, issues);
  addPercentageChecks(target, targetProfile, issues);
  addCurrencyChecks(target, targetProfile, issues);
  if (checkCurrency) addCurrencyComparisons(source, target, sourceProfile, targetProfile, issues);
  addQuotationChecks(target, targetProfile, issues);
}

export function runRuleEngine({ source, target, sourceLanguage = "en", targetLanguage = "ru", glossaryRows, checkCurrency = true }) {
  if (!source.trim() || !target.trim()) return [];
  if (isLinkOnly(source) && isLinkOnly(target)) return [];
  const sourceProfile = { ...getProfile(sourceLanguage), language: sourceLanguage.split("-")[0], locale: sourceLanguage };
  const targetProfile = { ...getProfile(targetLanguage), language: targetLanguage.split("-")[0], locale: targetLanguage };
  if (sourceLanguage === "en" && targetLanguage === "az") {
    sourceProfile.compareWrittenDays = targetProfile.compareWrittenDays = true;
  }
  const timezoneRule = getTimezoneRule(targetLanguage);
  const issues = [];
  const headerBlocks = pairHeaderBlocks(source, target);
  const pairs = pairLabeledSegments(source, target);
  const plainParagraphPairs = pairPlainParagraphs(source, target);
  const plainLinePairs = pairPlainLines(source, target);
  if (headerBlocks.length >= 2) {
    for (const pair of headerBlocks) issues.push(...offsetIssues(coreChecks(pair.source.text, pair.target.text, sourceProfile, targetProfile, false, false, timezoneRule, checkCurrency), pair.target.start, pair.source.start));
  } else if (pairs.length >= 2) {
    for (const pair of pairs) issues.push(...offsetIssues(coreChecks(pair.source.text, pair.target.text, sourceProfile, targetProfile, true, true, timezoneRule, checkCurrency), pair.target.start, pair.source.start));
  } else if (plainParagraphPairs.length >= 8) {
    for (const pair of plainParagraphPairs) issues.push(...offsetIssues(coreChecks(pair.source.text, pair.target.text, sourceProfile, targetProfile, true, true, timezoneRule, checkCurrency), pair.target.start, pair.source.start));
  } else if (plainLinePairs.length >= 8) {
    for (const pair of plainLinePairs) issues.push(...offsetIssues(coreChecks(pair.source.text, pair.target.text, sourceProfile, targetProfile, true, true, timezoneRule, checkCurrency), pair.target.start, pair.source.start));
  } else {
    issues.push(...coreChecks(source, target, sourceProfile, targetProfile, true, true, timezoneRule, checkCurrency));
  }
  const glossaryPairs = headerBlocks.length >= 2 ? headerBlocks
    : pairs.length >= 2 ? pairs
    : plainParagraphPairs.length >= 2 ? plainParagraphPairs
    : plainLinePairs.length >= 8 ? plainLinePairs : [];
  if (glossaryPairs.length) {
    for (const pair of glossaryPairs) {
      issues.push(...offsetIssues(
        checkGlossary(pair.source.text, pair.target.text, sourceLanguage, targetLanguage, glossaryRows),
        pair.target.start, pair.source.start
      ));
    }
  } else {
    issues.push(...checkGlossary(source, target, sourceLanguage, targetLanguage, glossaryRows));
  }
  addLightChecks(source, target, sourceProfile, targetProfile, issues, checkCurrency);
  return issues.sort((a, b) => a.location_in_target.start - b.location_in_target.start || a.location_in_target.end - b.location_in_target.end);
}

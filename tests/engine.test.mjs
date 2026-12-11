import assert from "node:assert/strict";
import { runRuleEngine } from "../src/engine.js";
import { issueDescription } from "../src/i18n.js";

const localizedFormatting = runRuleEngine({
  source: "MAILER 26/08. There are 3,125 ways and a 2,048x multiplier,",
  target: "MAILER 26/08. Hay 3.125 formas y un multiplicador de x2.048.",
  sourceLanguage: "en",
  targetLanguage: "es"
});
assert.equal(localizedFormatting.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);

for (const [source, target] of [
  ["Description (RDSGN - max.80)", "Təsvir (RDSGN - maks. 80)"],
  ["<0>25</0> Free Spins for <1>50</1> bets", "<1>50</1> mərc üçün <0>25</0> frispin"]
]) {
  assert.equal(runRuleEngine({ source, target, sourceLanguage: "en", targetLanguage: "az", glossaryRows: [] })
    .some((issue) => issue.error_type === "NUMBER_MISMATCH"), false, source);
}
assert.equal(runRuleEngine({ source: "25 spins for 50 bets", target: "50 mərc üçün 24 frispin",
  sourceLanguage: "en", targetLanguage: "az", glossaryRows: [] })
  .some((issue) => issue.error_type === "NUMBER_MISMATCH"), true);
assert.equal(runRuleEngine({ source: "Description (max.80)", target: "Təsvir (maks. 70)",
  sourceLanguage: "en", targetLanguage: "az", glossaryRows: [] })
  .some((issue) => issue.error_type === "NUMBER_MISMATCH"), true);

const mismatch = runRuleEngine({
  source: "The offer is 75%.",
  target: "La oferta es 70%.",
  sourceLanguage: "en",
  targetLanguage: "es"
}).find((issue) => issue.error_type === "NUMBER_MISMATCH");
assert.equal(mismatch.location_in_target.start, 13);
assert.equal(mismatch.location_in_target.end, 15);

const localizedCurrency = runRuleEngine({
  source: "Deposit at least AR$7,500.",
  target: "Deposite al menos AR$7.500.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(localizedCurrency.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);
assert.equal(localizedCurrency.some((issue) => issue.error_type === "CURRENCY_FORMAT"), false);

const argentineEuro = runRuleEngine({
  source: "The fee is €100.", target: "La comisión es €100.",
  sourceLanguage: "en", targetLanguage: "es-AR"
});
assert.equal(argentineEuro.some((issue) => issue.error_type === "CURRENCY_FORMAT"), false);
for (const word of ["o'yin", "so'm", "g'oya"]) {
  const issues = runRuleEngine({ source: 'Read the label.', target: `"${word}" yozuvini o'qing.`,
    sourceLanguage: "en", targetLanguage: "uz-Latn", glossaryRows: [] });
  assert.equal(issues.some((issue) => issue.error_type.startsWith("QUOTATION_")), false, word);
}
assert.equal(runRuleEngine({ source: 'Read the label.', target: '"o\'yin yozuvini o\'qing.',
  sourceLanguage: "en", targetLanguage: "uz-Latn", glossaryRows: [] })
  .some((issue) => issue.error_type === "QUOTATION_UNPAIRED"), true);
assert.equal(runRuleEngine({ source: "Prizes: €25 and €50", target: "Prémios: € 50 e € 25",
  sourceLanguage: "en", targetLanguage: "pt-BR", glossaryRows: [] })
  .some((issue) => issue.error_type === "CURRENCY_AMOUNT_MISMATCH"), false);
assert.equal(runRuleEngine({ source: 'Say "hello"', target: "Diga “olá”",
  sourceLanguage: "en", targetLanguage: "pt-BR", glossaryRows: [] })
  .some((issue) => issue.error_type === "QUOTATION_STYLE"), false);
for (const [source, target] of [
  ["11th–20th place: $80", "11.°–20.° puestos: US$80"],
  ["31st–40th place: $40", "31.er–40° puestos: US$40"],
  ["Place single bets and you could share $9,000", "Hacé apuestas simples y podés llevarte parte de US$9.000"],
  ["Qualifying bets must be settled before 20:59 GMT on 25/10/2026.",
    "Las apuestas válidas deben liquidarse antes de las 17:59 GMT-3 (20:59 GMT) del 25/10/2026."],
  ["Get a Free Bet of up to $1,000", "Llevate una Apuesta Gratis de hasta US$1.000"]
]) {
  assert.deepEqual(runRuleEngine({ source, target, sourceLanguage: "en", targetLanguage: "es-AR" }), [], source);
}
assert.equal(runRuleEngine({ source: "11th–20th place: $80", target: "11.°–21.° puestos: US$80",
  sourceLanguage: "en", targetLanguage: "es-AR" }).some((issue) => issue.error_type === "NUMBER_MISMATCH"), true);
const compactMoneySource = "Earn points for your $5+ single bets, finish in the top 300, and share $9,000";
const compactMoneyTarget = "Ganá puntos con tus apuestas simples de US$5+, entrá al top 300 y compartí US$9K";
assert.equal(runRuleEngine({ source: compactMoneySource, target: compactMoneyTarget,
  sourceLanguage: "en", targetLanguage: "es-AR" }).some((issue) => issue.pool === "Currency" || issue.error_type === "NUMBER_MISMATCH"), false);
assert.equal(runRuleEngine({ source: compactMoneySource, target: compactMoneyTarget.replace("US$9K", "US$8K"),
  sourceLanguage: "en", targetLanguage: "es-AR" }).some((issue) => issue.error_type === "CURRENCY_AMOUNT_MISMATCH"), true);
assert.equal(runRuleEngine({ source: "Win!", target: "¡Ganaste!", sourceLanguage: "en", targetLanguage: "es-AR" }).some((issue) => issue.error_type === "SPANISH_EXCLAMATION_MARKS"), false);
assert.equal(runRuleEngine({ source: "Win!", target: "Ganaste!", sourceLanguage: "en", targetLanguage: "es-AR" }).some((issue) => issue.error_type === "SPANISH_EXCLAMATION_MARKS"), true);
assert.equal(runRuleEngine({ source: "Offer", target: " Oferta", sourceLanguage: "en", targetLanguage: "es" }).some((issue) => issue.error_type === "LEADING_SPACE"), true);
assert.equal(runRuleEngine({ source: "12:00 GMT on 01/07/2026", target: "09:00 GMT-3 em 01/07/2026", sourceLanguage: "en", targetLanguage: "pt-BR" }).some((issue) => issue.error_type.startsWith("TIMEZONE_") || issue.error_type === "DATETIME_MISMATCH"), false);
assert.equal(runRuleEngine({ source: "03:24 GMT", target: "3:24 GMT-3", sourceLanguage: "en", targetLanguage: "es-AR" }).some((issue) => issue.error_type === "TIME_FORMAT"), true);
assert.equal(runRuleEngine({ source: "03:24 GMT", target: "0:24 GMT-3", sourceLanguage: "en", targetLanguage: "pt-BR" }).some((issue) => issue.error_type === "TIME_FORMAT"), false);

const spacing = runRuleEngine({
  source: "The payment is 20%.",
  target: "El pago es 20 %.  ",
  sourceLanguage: "en",
  targetLanguage: "ru"
});
assert.equal(spacing.some((issue) => issue.error_type === "MULTIPLE_SPACES"), true);
assert.equal(spacing.some((issue) => issue.error_type === "PERCENTAGE_FORMAT"), true);

const danishPercent = runRuleEngine({
  source: "The payment is 20%.",
  target: "Betalingen er 20 %.",
  sourceLanguage: "en",
  targetLanguage: "da"
});
assert.equal(danishPercent.some((issue) => issue.error_type === "PERCENTAGE_FORMAT"), false);

const structured = runRuleEngine({
  source: "Header:\nOffer\n\nText:\nDeposit 125 times.",
  target: "Header:\nOferta\n\nText:\nDeposite 5 veces.",
  sourceLanguage: "en",
  targetLanguage: "es"
});
assert.equal(structured.filter((issue) => issue.error_type === "NUMBER_MISMATCH").length, 1);
assert.equal(structured.find((issue) => issue.error_type === "NUMBER_MISMATCH").location_in_target.start > 20, true);

const currencyTypo = runRuleEngine({
  source: "Deposit AR$100.",
  target: "Deposite ARS$100.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(currencyTypo.some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), false);
assert.equal(currencyTypo.find((issue) => issue.error_type === "CURRENCY_FORMAT").location_in_target.end > 0, true);

const sourceCurrencyTypo = runRuleEngine({
  source: "Deposit ARS$100.",
  target: "Deposite AR$100.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(sourceCurrencyTypo.some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), false);

const localizedMoney = runRuleEngine({
  source: "The total prize pool is €25,000,000.",
  target: "El bote total es de AR$37.500.000.000.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(localizedMoney.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);
assert.equal(localizedMoney.some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), true);
const crowdinDollarSource = "Get a <0>$20</0> Free Bet once you have met the requirements.";
const crowdinDollarTarget = "Una vez cumplidos los requisitos, recibí una Apuesta Gratis de <0>US$20</0>.";
const sameDollar = runRuleEngine({
  source: crowdinDollarSource, target: crowdinDollarTarget,
  sourceLanguage: "en", targetLanguage: "es-AR", glossaryRows: []
});
assert.equal(sameDollar.some((issue) => issue.pool === "Currency"), false);
const mistypedDollar = runRuleEngine({
  source: crowdinDollarSource, target: crowdinDollarTarget.replace("US$20", "US$21"),
  sourceLanguage: "en", targetLanguage: "es-AR", glossaryRows: []
});
assert.equal(mistypedDollar.filter((issue) => issue.error_type === "CURRENCY_AMOUNT_MISMATCH").length, 1);
assert.equal(mistypedDollar.some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), false);
const changedDollar = runRuleEngine({
  source: crowdinDollarSource, target: crowdinDollarTarget.replace("US$20", "AR$20"),
  sourceLanguage: "en", targetLanguage: "es-AR", glossaryRows: []
});
assert.equal(changedDollar.some((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW"), true);
const repeatedConversion = runRuleEngine({
  source: "You’ll get up to €100.\n\nYou’ll get up to €100.",
  target: "Recibirás hasta AR$150.000.\n\nRecibirás hasta AR$150.000.",
  sourceLanguage: "en", targetLanguage: "es-AR", glossaryRows: []
}).filter((issue) => issue.error_type === "CURRENCY_CONVERSION_REVIEW");
assert.equal(repeatedConversion.length, 2);
assert.equal(repeatedConversion[0].location_in_target.start < repeatedConversion[1].location_in_target.start, true);

const sameCurrencyFormat = runRuleEngine({
  source: "The amount is €1,500.", target: "La cantidad es 1.500€.",
  sourceLanguage: "en", targetLanguage: "es", glossaryRows: []
});
assert.equal(sameCurrencyFormat.some((issue) => issue.pool === "Currency"), false);
const sameCurrencyWrongAmount = runRuleEngine({
  source: "The amount is €1,500.", target: "La cantidad es 1.600€.",
  sourceLanguage: "en", targetLanguage: "es", glossaryRows: []
});
assert.equal(sameCurrencyWrongAmount.filter((issue) => issue.error_type === "CURRENCY_AMOUNT_MISMATCH").length, 1);
assert.equal(sameCurrencyWrongAmount.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);
const sameCurrencyWrongPosition = runRuleEngine({
  source: "The amount is €1,500.", target: "La cantidad es €1.500.",
  sourceLanguage: "en", targetLanguage: "es", glossaryRows: []
});
assert.equal(sameCurrencyWrongPosition.some((issue) => issue.error_type === "CURRENCY_FORMAT"), true);
const currencyDisabled = runRuleEngine({
  source: "The bonus is €5 and lasts 24 hours.",
  target: "El bono es AR$7.500 y dura 24 horas.",
  sourceLanguage: "en", targetLanguage: "es-AR", checkCurrency: false
});
assert.equal(currencyDisabled.some((issue) => ["CURRENCY_CONVERSION_REVIEW", "CURRENCY_AMOUNT_MISMATCH", "NUMBER_MISMATCH"].includes(issue.error_type)), false);
const currencyFormatWithComparisonOff = (source, target, targetLanguage) => runRuleEngine({
  source, target, sourceLanguage: "en", targetLanguage, checkCurrency: false, glossaryRows: []
}).filter((issue) => issue.pool === "Currency");
assert.equal(currencyFormatWithComparisonOff("The bonus is $20.", "Bonus 20 $.", "az").length, 0);
assert.equal(currencyFormatWithComparisonOff("2nd place: $850", "2-ci yer: 850 $", "az").length, 0);
assert.equal(currencyFormatWithComparisonOff("Get up to $1,000", "1000 $-dək əldə edin", "az").length, 0);
assert.equal(currencyFormatWithComparisonOff("The bonus is $20.", "Bonus 20 $.", "az").some((issue) => issue.error_type === "CURRENCY_FORMAT"), true);
assert.match(issueDescription("ru", currencyFormatWithComparisonOff("The bonus is $20.", "Bonus 20 $.", "az")[0]), /20 \$.*неразрывным пробелом/);
assert.equal(currencyFormatWithComparisonOff("The bonus is €1,500.", "Bonus 1 500 €.", "az").length, 0);
assert.equal(currencyFormatWithComparisonOff("The bonus is €1,500.", "Bonus 1.500 €.", "az").some((issue) => issue.error_type === "CURRENCY_NUMBER_FORMAT"), true);
assert.equal(currencyFormatWithComparisonOff("The bonus is €100.", "Bono 100€.", "es").length, 0);
assert.equal(currencyFormatWithComparisonOff("The bonus is AR$100.", "Bono 100AR$.", "es").length, 0);
assert.equal(currencyFormatWithComparisonOff("The bonus is R$100.", "Bônus R$ 100.", "pt-BR").length, 0);
for (const [source, target, language, expected] of [
  ["The prize is $12,345.", "El premio es 12.345$.", "es", false],
  ["The prize is $12,345.", "El premio es 12345$.", "es", true],
  ["The prize is €12,345.", "Приз — 12\u00a0345\u00a0€.", "az", false],
  ["The prize is €12,345.", "Приз — 12 345\u00a0€.", "az", true],
  ["The prize is €12,345.", "Приз — 12345\u00a0€.", "az", true],
  ["The prize is $1,000.", "Приз — 1000\u00a0$.", "az", false]
]) {
  assert.equal(currencyFormatWithComparisonOff(source, target, language)
    .some((issue) => issue.error_type === "CURRENCY_NUMBER_FORMAT"), expected, `${language}: ${target}`);
}
const plainGrouping = (source, target, language) => runRuleEngine({
  source, target, sourceLanguage: "en", targetLanguage: language, glossaryRows: [], checkCurrency: false
}).some((issue) => issue.error_type === "NUMBER_FORMAT");
assert.equal(plainGrouping("There are 12,345 entries.", "Hay 12.345 entradas.", "es"), false);
assert.equal(plainGrouping("There are 12,345 entries.", "Hay 12,345 entradas.", "es"), true);
assert.equal(plainGrouping("There are 12,345 entries.", "Hay 12345 entradas.", "es"), true);
assert.equal(plainGrouping("There are 1,000 entries.", "Есть 1000 записей.", "ru"), false);
assert.equal(plainGrouping("There are 12,345 entries.", "Есть 12\u00a0345 записей.", "ru"), false);
assert.equal(plainGrouping("There are 12,345 entries.", "Есть 12 345 записей.", "ru"), true);
assert.equal(plainGrouping("There are 12,345 entries.", "Есть 12345 записей.", "ru"), true);
assert.equal(plainGrouping("Published in 2026.", "Опубликовано в 2026.", "ru"), false);

const percentageAfterSpanishDel = runRuleEngine({
  source: "However, to get you back in the game, we’ll give you a 50% Casino Bonus based on your next deposit.",
  target: "Sin embargo, para que vuelvas a jugar, vamos a darte un Bono de Casino del 50% en función de tu próximo depósito.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(percentageAfterSpanishDel.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);

const orderedFindings = runRuleEngine({
  source: "The deposit is €5. More text.",
  target: "El depósito es AR$7.500. Más texto. ",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.deepEqual(orderedFindings.map((issue) => issue.location_in_target.start), [...orderedFindings.map((issue) => issue.location_in_target.start)].sort((a, b) => a - b));

const localizedDate = runRuleEngine({
  source: "Runs from 1st July 2026 until 30th June 2027.",
  target: "Disponible entre el 1 de julio de 2026 y el 30 de junio de 2027.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(localizedDate.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);

const equivalentMinute = runRuleEngine({
  source: "A red card in the 30th minute can change the game.",
  target: "Una tarjeta roja al minuto 30 puede cambiar el partido.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(equivalentMinute.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);

const equivalentScore = runRuleEngine({
  source: "The score after the first half is 54:41 in favour of the Thunder.",
  target: "El marcador después de la primera mitad es 54-41 a favor de los Thunder.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(equivalentScore.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);

const paragraphLocalMismatch = runRuleEngine({
  source: "The campaign is live.\n\nAvailable for 30 days from 30/06/2027.",
  target: "La campaña está activa.\n\nDisponible durante 30 días desde el 30/06/20277.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
const paragraphIssue = paragraphLocalMismatch.find((issue) => issue.error_type === "NUMBER_MISMATCH");
assert.ok(paragraphIssue);
assert.ok(paragraphIssue.location_in_target.start > "La campaña está activa.\n\n".length);

const extraNumericToken = runRuleEngine({
  source: "The offer is valid for 30 days.",
  target: "La oferta es válida por 30 2 días.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
}).find((issue) => issue.error_type === "NUMBER_MISMATCH");
assert.equal("La oferta es válida por 30 2 días.".slice(extraNumericToken.location_in_target.start, extraNumericToken.location_in_target.end), "2");

const extraDateDigit = runRuleEngine({
  source: "Available on 30/06/2027.",
  target: "Disponible el 30/06/20277.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
}).find((issue) => issue.error_type === "NUMBER_MISMATCH");
assert.equal("Disponible el 30/06/20277.".slice(extraDateDigit.location_in_target.start, extraDateDigit.location_in_target.end), "30/06/20277");

const joinedNumberWord = runRuleEngine({
  source: "Ahora es el momento de descubrir por qué el básquetbol es emocionante.",
  target: "Ahora es el momento de descubrir por 1que el básquetbol es emocionante.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
}).find((issue) => issue.error_type === "NUMBER_WORD_JOINED");
assert.equal("Ahora es el momento de descubrir por 1que el básquetbol es emocionante.".slice(joinedNumberWord.location_in_target.start, joinedNumberWord.location_in_target.end), "1que");

const decimalMismatch = runRuleEngine({
  source: "The pre-match odds were 3.80.",
  target: "Las cuotas previas fueron 3.10.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
}).find((issue) => issue.error_type === "NUMBER_MISMATCH");
assert.equal("Las cuotas previas fueron 3.10.".slice(decimalMismatch.location_in_target.start, decimalMismatch.location_in_target.end), "3.10");

const missingSpanishOpeningQuestionMark = runRuleEngine({
  source: "What other sports are available?",
  target: "Qué otros deportes están disponibles?",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
}).find((issue) => issue.error_type === "SPANISH_QUESTION_MARKS");
assert.equal("Qué otros deportes están disponibles?".slice(missingSpanishOpeningQuestionMark.location_in_target.start, missingSpanishOpeningQuestionMark.location_in_target.end), "?");

const missingSpanishClosingQuestionMark = runRuleEngine({
  source: "What other sports are available?",
  target: "¿Qué otros deportes están disponibles",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
}).find((issue) => issue.error_type === "SPANISH_QUESTION_MARKS");
assert.equal("¿Qué otros deportes están disponibles".slice(missingSpanishClosingQuestionMark.location_in_target.start, missingSpanishClosingQuestionMark.location_in_target.end), "¿");

const mixedPlaceholder = runRuleEngine({
  source: "Deposit AR$Х,ХХХ.",
  target: "Depositá AR$X.ХХХ.",
  sourceLanguage: "en",
  targetLanguage: "es-AR"
});
assert.equal(mixedPlaceholder.some((issue) => issue.error_type === "PLACEHOLDER_MISMATCH"), true);

const roundOf16 = runRuleEngine({
  source: "Underdogs are rare from the round of 16 onwards.",
  target: "Es raro encontrar perdedores a partir de los octavos de final.",
  sourceLanguage: "en", targetLanguage: "es-AR", glossaryRows: []
});
assert.equal(roundOf16.some((issue) => issue.error_type === "NUMBER_MISMATCH"), false);
assert.equal(runRuleEngine({
  source: "Underdogs are rare from the round of 16 onwards.",
  target: "Es raro encontrar perdedores a partir de los cuartos de final.",
  sourceLanguage: "en", targetLanguage: "es-AR", glossaryRows: []
}).some((issue) => issue.error_type === "NUMBER_MISMATCH"), true);

console.log("Engine tests passed");

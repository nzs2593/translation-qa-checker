// Cardinal spellings indexed by value (0–100), used only for quantity comparisons.
export const cardinalWords = {
  "en": ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", "twenty-one", "twenty-two", "twenty-three", "twenty-four", "twenty-five", "twenty-six", "twenty-seven", "twenty-eight", "twenty-nine", "thirty", "thirty-one", "thirty-two", "thirty-three", "thirty-four", "thirty-five", "thirty-six", "thirty-seven", "thirty-eight", "thirty-nine", "forty", "forty-one", "forty-two", "forty-three", "forty-four", "forty-five", "forty-six", "forty-seven", "forty-eight", "forty-nine", "fifty", "fifty-one", "fifty-two", "fifty-three", "fifty-four", "fifty-five", "fifty-six", "fifty-seven", "fifty-eight", "fifty-nine", "sixty", "sixty-one", "sixty-two", "sixty-three", "sixty-four", "sixty-five", "sixty-six", "sixty-seven", "sixty-eight", "sixty-nine", "seventy", "seventy-one", "seventy-two", "seventy-three", "seventy-four", "seventy-five", "seventy-six", "seventy-seven", "seventy-eight", "seventy-nine", "eighty", "eighty-one", "eighty-two", "eighty-three", "eighty-four", "eighty-five", "eighty-six", "eighty-seven", "eighty-eight", "eighty-nine", "ninety", "ninety-one", "ninety-two", "ninety-three", "ninety-four", "ninety-five", "ninety-six", "ninety-seven", "ninety-eight", "ninety-nine", "one hundred"],
  "ru": ["ноль", "один", "два", "три", "четыре", "пять", "шесть", "семь", "восемь", "девять", "десять", "одиннадцать", "двенадцать", "тринадцать", "четырнадцать", "пятнадцать", "шестнадцать", "семнадцать", "восемнадцать", "девятнадцать", "двадцать", "двадцать один", "двадцать два", "двадцать три", "двадцать четыре", "двадцать пять", "двадцать шесть", "двадцать семь", "двадцать восемь", "двадцать девять", "тридцать", "тридцать один", "тридцать два", "тридцать три", "тридцать четыре", "тридцать пять", "тридцать шесть", "тридцать семь", "тридцать восемь", "тридцать девять", "сорок", "сорок один", "сорок два", "сорок три", "сорок четыре", "сорок пять", "сорок шесть", "сорок семь", "сорок восемь", "сорок девять", "пятьдесят", "пятьдесят один", "пятьдесят два", "пятьдесят три", "пятьдесят четыре", "пятьдесят пять", "пятьдесят шесть", "пятьдесят семь", "пятьдесят восемь", "пятьдесят девять", "шестьдесят", "шестьдесят один", "шестьдесят два", "шестьдесят три", "шестьдесят четыре", "шестьдесят пять", "шестьдесят шесть", "шестьдесят семь", "шестьдесят восемь", "шестьдесят девять", "семьдесят", "семьдесят один", "семьдесят два", "семьдесят три", "семьдесят четыре", "семьдесят пять", "семьдесят шесть", "семьдесят семь", "семьдесят восемь", "семьдесят девять", "восемьдесят", "восемьдесят один", "восемьдесят два", "восемьдесят три", "восемьдесят четыре", "восемьдесят пять", "восемьдесят шесть", "восемьдесят семь", "восемьдесят восемь", "восемьдесят девять", "девяносто", "девяносто один", "девяносто два", "девяносто три", "девяносто четыре", "девяносто пять", "девяносто шесть", "девяносто семь", "девяносто восемь", "девяносто девять", "сто"],
  "es": ["cero", "uno", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez", "once", "doce", "trece", "catorce", "quince", "dieciséis", "diecisiete", "dieciocho", "diecinueve", "veinte", "veintiuno", "veintidós", "veintitrés", "veinticuatro", "veinticinco", "veintiséis", "veintisiete", "veintiocho", "veintinueve", "treinta", "treinta y uno", "treinta y dos", "treinta y tres", "treinta y cuatro", "treinta y cinco", "treinta y seis", "treinta y siete", "treinta y ocho", "treinta y nueve", "cuarenta", "cuarenta y uno", "cuarenta y dos", "cuarenta y tres", "cuarenta y cuatro", "cuarenta y cinco", "cuarenta y seis", "cuarenta y siete", "cuarenta y ocho", "cuarenta y nueve", "cincuenta", "cincuenta y uno", "cincuenta y dos", "cincuenta y tres", "cincuenta y cuatro", "cincuenta y cinco", "cincuenta y seis", "cincuenta y siete", "cincuenta y ocho", "cincuenta y nueve", "sesenta", "sesenta y uno", "sesenta y dos", "sesenta y tres", "sesenta y cuatro", "sesenta y cinco", "sesenta y seis", "sesenta y siete", "sesenta y ocho", "sesenta y nueve", "setenta", "setenta y uno", "setenta y dos", "setenta y tres", "setenta y cuatro", "setenta y cinco", "setenta y seis", "setenta y siete", "setenta y ocho", "setenta y nueve", "ochenta", "ochenta y uno", "ochenta y dos", "ochenta y tres", "ochenta y cuatro", "ochenta y cinco", "ochenta y seis", "ochenta y siete", "ochenta y ocho", "ochenta y nueve", "noventa", "noventa y uno", "noventa y dos", "noventa y tres", "noventa y cuatro", "noventa y cinco", "noventa y seis", "noventa y siete", "noventa y ocho", "noventa y nueve", "cien"],
  "pt-BR": ["zero", "um", "dois", "três", "quatro", "cinco", "seis", "sete", "oito", "nove", "dez", "onze", "doze", "treze", "catorze", "quinze", "dezesseis", "dezessete", "dezoito", "dezenove", "vinte", "vinte e um", "vinte e dois", "vinte e três", "vinte e quatro", "vinte e cinco", "vinte e seis", "vinte e sete", "vinte e oito", "vinte e nove", "trinta", "trinta e um", "trinta e dois", "trinta e três", "trinta e quatro", "trinta e cinco", "trinta e seis", "trinta e sete", "trinta e oito", "trinta e nove", "quarenta", "quarenta e um", "quarenta e dois", "quarenta e três", "quarenta e quatro", "quarenta e cinco", "quarenta e seis", "quarenta e sete", "quarenta e oito", "quarenta e nove", "cinquenta", "cinquenta e um", "cinquenta e dois", "cinquenta e três", "cinquenta e quatro", "cinquenta e cinco", "cinquenta e seis", "cinquenta e sete", "cinquenta e oito", "cinquenta e nove", "sessenta", "sessenta e um", "sessenta e dois", "sessenta e três", "sessenta e quatro", "sessenta e cinco", "sessenta e seis", "sessenta e sete", "sessenta e oito", "sessenta e nove", "setenta", "setenta e um", "setenta e dois", "setenta e três", "setenta e quatro", "setenta e cinco", "setenta e seis", "setenta e sete", "setenta e oito", "setenta e nove", "oitenta", "oitenta e um", "oitenta e dois", "oitenta e três", "oitenta e quatro", "oitenta e cinco", "oitenta e seis", "oitenta e sete", "oitenta e oito", "oitenta e nove", "noventa", "noventa e um", "noventa e dois", "noventa e três", "noventa e quatro", "noventa e cinco", "noventa e seis", "noventa e sete", "noventa e oito", "noventa e nove", "cem"],
  "hr": ["nula", "jedan", "dva", "tri", "četiri", "pet", "šest", "sedam", "osam", "devet", "deset", "jedanaest", "dvanaest", "trinaest", "četrnaest", "petnaest", "šesnaest", "sedamnaest", "osamnaest", "devetnaest", "dvadeset", "dvadeset i jedan", "dvadeset i dva", "dvadeset i tri", "dvadeset i četiri", "dvadeset i pet", "dvadeset i šest", "dvadeset i sedam", "dvadeset i osam", "dvadeset i devet", "trideset", "trideset i jedan", "trideset i dva", "trideset i tri", "trideset i četiri", "trideset i pet", "trideset i šest", "trideset i sedam", "trideset i osam", "trideset i devet", "četrdeset", "četrdeset i jedan", "četrdeset i dva", "četrdeset i tri", "četrdeset i četiri", "četrdeset i pet", "četrdeset i šest", "četrdeset i sedam", "četrdeset i osam", "četrdeset i devet", "pedeset", "pedeset i jedan", "pedeset i dva", "pedeset i tri", "pedeset i četiri", "pedeset i pet", "pedeset i šest", "pedeset i sedam", "pedeset i osam", "pedeset i devet", "šezdeset", "šezdeset i jedan", "šezdeset i dva", "šezdeset i tri", "šezdeset i četiri", "šezdeset i pet", "šezdeset i šest", "šezdeset i sedam", "šezdeset i osam", "šezdeset i devet", "sedamdeset", "sedamdeset i jedan", "sedamdeset i dva", "sedamdeset i tri", "sedamdeset i četiri", "sedamdeset i pet", "sedamdeset i šest", "sedamdeset i sedam", "sedamdeset i osam", "sedamdeset i devet", "osamdeset", "osamdeset i jedan", "osamdeset i dva", "osamdeset i tri", "osamdeset i četiri", "osamdeset i pet", "osamdeset i šest", "osamdeset i sedam", "osamdeset i osam", "osamdeset i devet", "devedeset", "devedeset i jedan", "devedeset i dva", "devedeset i tri", "devedeset i četiri", "devedeset i pet", "devedeset i šest", "devedeset i sedam", "devedeset i osam", "devedeset i devet", "sto"],
  "az": ["sıfır", "bir", "iki", "üç", "dörd", "beş", "altı", "yeddi", "səkkiz", "doqquz", "on", "on bir", "on iki", "on üç", "on dörd", "on beş", "on altı", "on yeddi", "on səkkiz", "on doqquz", "iyirmi", "iyirmi bir", "iyirmi iki", "iyirmi üç", "iyirmi dörd", "iyirmi beş", "iyirmi altı", "iyirmi yeddi", "iyirmi səkkiz", "iyirmi doqquz", "otuz", "otuz bir", "otuz iki", "otuz üç", "otuz dörd", "otuz beş", "otuz altı", "otuz yeddi", "otuz səkkiz", "otuz doqquz", "qırx", "qırx bir", "qırx iki", "qırx üç", "qırx dörd", "qırx beş", "qırx altı", "qırx yeddi", "qırx səkkiz", "qırx doqquz", "əlli", "əlli bir", "əlli iki", "əlli üç", "əlli dörd", "əlli beş", "əlli altı", "əlli yeddi", "əlli səkkiz", "əlli doqquz", "atmış", "atmış bir", "atmış iki", "atmış üç", "atmış dörd", "atmış beş", "atmış altı", "atmış yeddi", "atmış səkkiz", "atmış doqquz", "yetmiş", "yetmiş bir", "yetmiş iki", "yetmiş üç", "yetmiş dörd", "yetmiş beş", "yetmiş altı", "yetmiş yeddi", "yetmiş səkkiz", "yetmiş doqquz", "səqsən", "səqsən bir", "səqsən iki", "səqsən üç", "səqsən dörd", "səqsən beş", "səqsən altı", "səqsən yeddi", "səqsən səkkiz", "səqsən doqquz", "doxsan", "doxsan bir", "doxsan iki", "doxsan üç", "doxsan dörd", "doxsan beş", "doxsan altı", "doxsan yeddi", "doxsan səkkiz", "doxsan doqquz", "bir yüz"],
  "da": ["nul", "en", "to", "tre", "fire", "fem", "seks", "syv", "otte", "ni", "ti", "elleve", "tolv", "tretten", "fjorten", "femten", "seksten", "sytten", "atten", "nitten", "tyve", "enogtyve", "toogtyve", "treogtyve", "fireogtyve", "femogtyve", "seksogtyve", "syvogtyve", "otteogtyve", "niogtyve", "tredive", "enogtredive", "toogtredive", "treogtredive", "fireogtredive", "femogtredive", "seksogtredive", "syvogtredive", "otteogtredive", "niogtredive", "fyrre", "enogfyrre", "toogfyrre", "treogfyrre", "fireogfyrre", "femogfyrre", "seksogfyrre", "syvogfyrre", "otteogfyrre", "niogfyrre", "halvtreds", "enoghalvtreds", "tooghalvtreds", "treoghalvtreds", "fireoghalvtreds", "femoghalvtreds", "seksoghalvtreds", "syvoghalvtreds", "otteoghalvtreds", "nioghalvtreds", "tres", "enogtres", "toogtres", "treogtres", "fireogtres", "femogtres", "seksogtres", "syvogtres", "otteogtres", "niogtres", "halvfjerds", "enoghalvfjerds", "tooghalvfjerds", "treoghalvfjerds", "fireoghalvfjerds", "femoghalvfjerds", "seksoghalvfjerds", "syvoghalvfjerds", "otteoghalvfjerds", "nioghalvfjerds", "firs", "enogfirs", "toogfirs", "treogfirs", "fireogfirs", "femogfirs", "seksogfirs", "syvogfirs", "otteogfirs", "niogfirs", "halvfems", "enoghalvfems", "tooghalvfems", "treoghalvfems", "fireoghalvfems", "femoghalvfems", "seksoghalvfems", "syvoghalvfems", "otteoghalvfems", "nioghalvfems", "hundrede"],
  "uk": ["нуль", "один", "два", "три", "чотири", "пʼять", "шість", "сім", "вісім", "девʼять", "десять", "одинадцять", "дванадцять", "тринадцять", "чотирнадцять", "пʼятнадцять", "шістнадцять", "сімнадцять", "вісімнадцять", "девʼятнадцять", "двадцять", "двадцять один", "двадцять два", "двадцять три", "двадцять чотири", "двадцять пʼять", "двадцять шість", "двадцять сім", "двадцять вісім", "двадцять девʼять", "тридцять", "тридцять один", "тридцять два", "тридцять три", "тридцять чотири", "тридцять пʼять", "тридцять шість", "тридцять сім", "тридцять вісім", "тридцять девʼять", "сорок", "сорок один", "сорок два", "сорок три", "сорок чотири", "сорок пʼять", "сорок шість", "сорок сім", "сорок вісім", "сорок девʼять", "пʼятдесят", "пʼятдесят один", "пʼятдесят два", "пʼятдесят три", "пʼятдесят чотири", "пʼятдесят пʼять", "пʼятдесят шість", "пʼятдесят сім", "пʼятдесят вісім", "пʼятдесят девʼять", "шістдесят", "шістдесят один", "шістдесят два", "шістдесят три", "шістдесят чотири", "шістдесят пʼять", "шістдесят шість", "шістдесят сім", "шістдесят вісім", "шістдесят девʼять", "сімдесят", "сімдесят один", "сімдесят два", "сімдесят три", "сімдесят чотири", "сімдесят пʼять", "сімдесят шість", "сімдесят сім", "сімдесят вісім", "сімдесят девʼять", "вісімдесят", "вісімдесят один", "вісімдесят два", "вісімдесят три", "вісімдесят чотири", "вісімдесят пʼять", "вісімдесят шість", "вісімдесят сім", "вісімдесят вісім", "вісімдесят девʼять", "девʼяносто", "девʼяносто один", "девʼяносто два", "девʼяносто три", "девʼяносто чотири", "девʼяносто пʼять", "девʼяносто шість", "девʼяносто сім", "девʼяносто вісім", "девʼяносто девʼять", "сто"],
  "uz-Latn": ["nol", "bir", "ikki", "uch", "to'rt", "besh", "olti", "yetti", "sakkiz", "to'qqiz", "o'n", "o'n bir", "o'n ikki", "o'n uch", "o'n to'rt", "o'n besh", "o'n olti", "o'n yetti", "o'n sakkiz", "o'n to'qqiz", "yigirma", "yigirma bir", "yigirma ikki", "yigirma uch", "yigirma to'rt", "yigirma besh", "yigirma olti", "yigirma yetti", "yigirma sakkiz", "yigirma to'qqiz", "o'ttiz", "o'ttiz bir", "o'ttiz ikki", "o'ttiz uch", "o'ttiz to'rt", "o'ttiz besh", "o'ttiz olti", "o'ttiz yetti", "o'ttiz sakkiz", "o'ttiz to'qqiz", "qirq", "qirq bir", "qirq ikki", "qirq uch", "qirq to'rt", "qirq besh", "qirq olti", "qirq yetti", "qirq sakkiz", "qirq to'qqiz", "ellik", "ellik bir", "ellik ikki", "ellik uch", "ellik to'rt", "ellik besh", "ellik olti", "ellik yetti", "ellik sakkiz", "ellik to'qqiz", "oltmish", "oltmish bir", "oltmish ikki", "oltmish uch", "oltmish to'rt", "oltmish besh", "oltmish olti", "oltmish yetti", "oltmish sakkiz", "oltmish to'qqiz", "yetmish", "yetmish bir", "yetmish ikki", "yetmish uch", "yetmish to'rt", "yetmish besh", "yetmish olti", "yetmish yetti", "yetmish sakkiz", "yetmish to'qqiz", "sakson", "sakson bir", "sakson ikki", "sakson uch", "sakson to'rt", "sakson besh", "sakson olti", "sakson yetti", "sakson sakkiz", "sakson to'qqiz", "to'qson", "to'qson bir", "to'qson ikki", "to'qson uch", "to'qson to'rt", "to'qson besh", "to'qson olti", "to'qson yetti", "to'qson sakkiz", "to'qson to'qqiz", "yuz"],
  "uz-Cyrl": ["нол", "бир", "икки", "уч", "тўрт", "беш", "олти", "етти", "саккиз", "тўққиз", "ўн", "ўн бир", "ўн икки", "ўн уч", "ўн тўрт", "ўн беш", "ўн олти", "ўн етти", "ўн саккиз", "ўн тўққиз", "йигирма", "йигирма бир", "йигирма икки", "йигирма уч", "йигирма тўрт", "йигирма беш", "йигирма олти", "йигирма етти", "йигирма саккиз", "йигирма тўққиз", "ўттиз", "ўттиз бир", "ўттиз икки", "ўттиз уч", "ўттиз тўрт", "ўттиз беш", "ўттиз олти", "ўттиз етти", "ўттиз саккиз", "ўттиз тўққиз", "қирқ", "қирқ бир", "қирқ икки", "қирқ уч", "қирқ тўрт", "қирқ беш", "қирқ олти", "қирқ етти", "қирқ саккиз", "қирқ тўққиз", "эллик", "эллик бир", "эллик икки", "эллик уч", "эллик тўрт", "эллик беш", "эллик олти", "эллик етти", "эллик саккиз", "эллик тўққиз", "олтмиш", "олтмиш бир", "олтмиш икки", "олтмиш уч", "олтмиш тўрт", "олтмиш беш", "олтмиш олти", "олтмиш етти", "олтмиш саккиз", "олтмиш тўққиз", "етмиш", "етмиш бир", "етмиш икки", "етмиш уч", "етмиш тўрт", "етмиш беш", "етмиш олти", "етмиш етти", "етмиш саккиз", "етмиш тўққиз", "саксон", "саксон бир", "саксон икки", "саксон уч", "саксон тўрт", "саксон беш", "саксон олти", "саксон етти", "саксон саккиз", "саксон тўққиз", "тўқсон", "тўқсон бир", "тўқсон икки", "тўқсон уч", "тўқсон тўрт", "тўқсон беш", "тўқсон олти", "тўқсон етти", "тўқсон саккиз", "тўқсон тўққиз", "юз"],
  "mn": ["тэг", "нэг", "хоёр", "гурав", "дөрөв", "тав", "зургаа", "долоо", "найм", "ес", "арав", "арван нэг", "арван хоёр", "арван гурав", "арван дөрөв", "арван тав", "арван зургаа", "арван долоо", "арван найм", "арван ес", "хорь", "хорин нэг", "хорин хоёр", "хорин гурав", "хорин дөрөв", "хорин тав", "хорин зургаа", "хорин долоо", "хорин найм", "хорин ес", "гуч", "гучин нэг", "гучин хоёр", "гучин гурав", "гучин дөрөв", "гучин тав", "гучин зургаа", "гучин долоо", "гучин найм", "гучин ес", "дөч", "дөчин нэг", "дөчин хоёр", "дөчин гурав", "дөчин дөрөв", "дөчин тав", "дөчин зургаа", "дөчин долоо", "дөчин найм", "дөчин ес", "тавь", "тавин нэг", "тавин хоёр", "тавин гурав", "тавин дөрөв", "тавин тав", "тавин зургаа", "тавин долоо", "тавин найм", "тавин ес", "жар", "жаран нэг", "жаран хоёр", "жаран гурав", "жаран дөрөв", "жаран тав", "жаран зургаа", "жаран долоо", "жаран найм", "жаран ес", "дал", "далан нэг", "далан хоёр", "далан гурав", "далан дөрөв", "далан тав", "далан зургаа", "далан долоо", "далан найм", "далан ес", "ная", "наян нэг", "наян хоёр", "наян гурав", "наян дөрөв", "наян тав", "наян зургаа", "наян долоо", "наян найм", "наян ес", "ер", "ерэн нэг", "ерэн хоёр", "ерэн гурав", "ерэн дөрөв", "ерэн тав", "ерэн зургаа", "ерэн долоо", "ерэн найм", "ерэн ес", "зуу"]
};

export const hundreds = {
  "en": [
    "one hundred",
    "two hundred",
    "three hundred",
    "four hundred",
    "five hundred",
    "six hundred",
    "seven hundred",
    "eight hundred",
    "nine hundred"
  ],
  "ru": [
    "сто",
    "двести",
    "триста",
    "четыреста",
    "пятьсот",
    "шестьсот",
    "семьсот",
    "восемьсот",
    "девятьсот"
  ],
  "es": [
    "cien",
    "doscientos",
    "trescientos",
    "cuatrocientos",
    "quinientos",
    "seiscientos",
    "setecientos",
    "ochocientos",
    "novecientos"
  ],
  "pt-BR": [
    "cem",
    "duzentos",
    "trezentos",
    "quatrocentos",
    "quinhentos",
    "seiscentos",
    "setecentos",
    "oitocentos",
    "novecentos"
  ],
  "hr": [
    "sto",
    "dvjesto",
    "tristo",
    "četiristo",
    "petsto",
    "šeststo",
    "sedamsto",
    "osamsto",
    "devetsto"
  ],
  "az": [
    "bir yüz",
    "iki yüz",
    "üç yüz",
    "dörd yüz",
    "beş yüz",
    "altı yüz",
    "yeddi yüz",
    "səkkiz yüz",
    "doqquz yüz"
  ],
  "da": [
    "hundrede",
    "tohundrede",
    "trehundrede",
    "firehundrede",
    "femhundrede",
    "sekshundrede",
    "syvhundrede",
    "ottehundrede",
    "nihundrede"
  ],
  "uk": [
    "сто",
    "двісті",
    "триста",
    "чотириста",
    "пʼятсот",
    "шістсот",
    "сімсот",
    "вісімсот",
    "девʼятсот"
  ],
  "uz-Latn": [
    "bir yuz",
    "ikki yuz",
    "uch yuz",
    "to'rt yuz",
    "besh yuz",
    "olti yuz",
    "yetti yuz",
    "sakkiz yuz",
    "to'qqiz yuz"
  ],
  "uz-Cyrl": [
    "бир юз",
    "икки юз",
    "уч юз",
    "тўрт юз",
    "беш юз",
    "олти юз",
    "етти юз",
    "саккиз юз",
    "тўққиз юз"
  ],
  "mn": [
    "нэг зуу",
    "хоёр зуу",
    "гурван зуу",
    "дөрвөн зуу",
    "таван зуу",
    "зургаан зуу",
    "долоон зуу",
    "найман зуу",
    "есөн зуу"
  ]
};

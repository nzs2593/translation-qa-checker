const encoder = new TextEncoder();
const decoder = new TextDecoder();
const columns = ["source", "translation", "root", "row_id"];
const XMLNS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";

function escapeXml(value) {
  return String(value ?? "").replace(/&/gu, "&amp;").replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;").replace(/"/gu, "&quot;").replace(/'/gu, "&apos;");
}

function crc32(bytes) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ -1) >>> 0;
}

function zipFiles(files) {
  const locals = [];
  const centers = [];
  let offset = 0;
  for (const [name, xml] of Object.entries(files)) {
    const filename = encoder.encode(name);
    const data = encoder.encode(xml);
    const checksum = crc32(data);
    const local = new Uint8Array(30 + filename.length + data.length);
    const l = new DataView(local.buffer);
    l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true);
    l.setUint32(14, checksum, true); l.setUint32(18, data.length, true); l.setUint32(22, data.length, true);
    l.setUint16(26, filename.length, true);
    local.set(filename, 30); local.set(data, 30 + filename.length);
    const center = new Uint8Array(46 + filename.length);
    const c = new DataView(center.buffer);
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true);
    c.setUint32(16, checksum, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
    c.setUint16(28, filename.length, true); c.setUint32(42, offset, true);
    center.set(filename, 46);
    locals.push(local); centers.push(center); offset += local.length;
  }
  const centralSize = centers.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, centers.length, true);
  e.setUint16(10, centers.length, true); e.setUint32(12, centralSize, true); e.setUint32(16, offset, true);
  return new Blob([...locals, ...centers, end], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}

export function createGlossaryWorkbook(rows, sourceLabel, targetLabel) {
  const values = [[...columns], ...rows.map((row) => [row.source ?? "", row.translation ?? "", row.root ?? "", row.id ?? ""])];
  const sheetRows = values.map((row, index) => `<row r="${index + 1}">${row.map((value, column) =>
    `<c r="${String.fromCharCode(65 + column)}${index + 1}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`).join("")}</row>`).join("");
  const sheet = `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="${XMLNS}"><sheetViews><sheetView workbookViewId="0"/></sheetViews><cols><col min="1" max="2" width="42" customWidth="1"/><col min="3" max="3" width="28" customWidth="1"/><col min="4" max="4" width="12" hidden="1" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData></worksheet>`;
  return zipFiles({
    "[Content_Types].xml": `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    "_rels/.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${XMLNS}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${escapeXml(`${sourceLabel} to ${targetLabel}`.slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    "xl/worksheets/sheet1.xml": sheet
  });
}

async function readZipEntry(buffer, name) {
  const view = new DataView(buffer);
  let end = -1;
  for (let at = view.byteLength - 22; at >= Math.max(0, view.byteLength - 65557); at--) {
    if (view.getUint32(at, true) === 0x06054b50) { end = at; break; }
  }
  if (end < 0) throw new Error("Файл Excel повреждён.");
  let at = view.getUint32(end + 16, true);
  const count = view.getUint16(end + 10, true);
  for (let i = 0; i < count; i++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error("Файл Excel повреждён.");
    const method = view.getUint16(at + 10, true);
    const size = view.getUint32(at + 20, true);
    const length = view.getUint16(at + 28, true);
    const extra = view.getUint16(at + 30, true);
    const comment = view.getUint16(at + 32, true);
    const filename = decoder.decode(new Uint8Array(buffer, at + 46, length));
    if (filename === name) {
      const local = view.getUint32(at + 42, true);
      if (view.getUint32(local, true) !== 0x04034b50) throw new Error("Файл Excel повреждён.");
      const dataAt = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const bytes = new Uint8Array(buffer, dataAt, size);
      if (method === 0) return decoder.decode(bytes);
      if (method !== 8 || typeof DecompressionStream === "undefined") throw new Error("Формат сжатия Excel не поддерживается.");
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      return decoder.decode(await new Response(stream).arrayBuffer());
    }
    at += 46 + length + extra + comment;
  }
  return null;
}

function parseXml(xml) {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.getElementsByTagName("parsererror").length) throw new Error("Ошибка XML в файле Excel.");
  return document;
}

export async function readGlossaryWorkbook(file, expectedSource, expectedTarget) {
  if (file.size > 8_000_000) throw new Error("Файл Excel слишком большой (максимум 8 МБ).");
  const buffer = await file.arrayBuffer();
  const workbookXml = await readZipEntry(buffer, "xl/workbook.xml");
  const workbookName = workbookXml && parseXml(workbookXml).getElementsByTagNameNS(XMLNS, "sheet")[0]?.getAttribute("name");
  if (workbookName?.includes(" to ") && workbookName !== `${expectedSource} to ${expectedTarget}`.slice(0, 31))
    throw new Error(`Файл предназначен для другого языка. Сначала выгрузите ${expectedTarget} из CHECKform.`);
  const sheetXml = await readZipEntry(buffer, "xl/worksheets/sheet1.xml");
  if (!sheetXml) throw new Error("Не найден первый лист Excel. Используйте выгрузку CHECKform как шаблон.");
  const sharedXml = await readZipEntry(buffer, "xl/sharedStrings.xml");
  const strings = sharedXml ? Array.from(parseXml(sharedXml).getElementsByTagNameNS(XMLNS, "si"), (node) =>
    Array.from(node.getElementsByTagNameNS(XMLNS, "t"), (part) => part.textContent).join("")) : [];
  const sheet = parseXml(sheetXml);
  const rows = Array.from(sheet.getElementsByTagNameNS(XMLNS, "row"), (row) => {
    const cells = Array(32).fill("");
    for (const cell of row.getElementsByTagNameNS(XMLNS, "c")) {
      const columnName = cell.getAttribute("r")?.match(/^[A-Z]+/u)?.[0];
      const column = columnName ? [...columnName].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1 : -1;
      if (!Number.isInteger(column)) continue;
      const type = cell.getAttribute("t");
      const raw = type === "inlineStr" ? cell.getElementsByTagNameNS(XMLNS, "is")[0]?.textContent :
        cell.getElementsByTagNameNS(XMLNS, "v")[0]?.textContent;
      cells[column] = type === "s" ? strings[Number(raw)] ?? "" : raw ?? "";
    }
    return cells;
  });
  const headers = rows[0]?.map((value) => value.trim().toLocaleLowerCase()) ?? [];
  const column = (names) => headers.findIndex((value) => names.includes(value));
  const sourceIndex = column(["source", "оригинал", "исходный термин", expectedSource.toLocaleLowerCase()]);
  const targetIndex = column(["translation", "target", "перевод", "целевой термин", expectedTarget.toLocaleLowerCase()]);
  const rootIndex = column(["root", "корень"]);
  const idIndex = column(["row_id", "id", "номер"]);
  if (sourceIndex < 0 || targetIndex < 0)
    throw new Error("В Excel нужны столбцы source и translation (или Оригинал и Перевод).");
  return rows.slice(1).filter((row) => row.some((cell) => cell.trim())).map((row) => ({
    id: row[idIndex]?.trim() ?? "", source: row[sourceIndex]?.trim() ?? "",
    translation: row[targetIndex]?.trim() ?? "", root: row[rootIndex]?.trim() ?? ""
  }));
}

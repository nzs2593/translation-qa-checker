"""Extract the supplied Croatian terminology base without changing its terms."""

import json
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "data" / "HR TB.xlsx"
OUTPUT = ROOT / "src" / "croatian-glossary-data.js"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"


def main():
    with zipfile.ZipFile(SOURCE) as workbook:
        strings = [
            "".join(node.text or "" for node in item.iter(NS + "t"))
            for item in ET.fromstring(workbook.read("xl/sharedStrings.xml")).findall(NS + "si")
        ]
        sheet = ET.fromstring(workbook.read("xl/worksheets/sheet1.xml"))
        entries = []
        for row in sheet.findall(".//" + NS + "sheetData/" + NS + "row"):
            cells = {}
            for cell in row.findall(NS + "c"):
                value = cell.find(NS + "v")
                if value is None:
                    continue
                column = re.match(r"[A-Z]+", cell.attrib["r"]).group()
                cells[column] = strings[int(value.text)] if cell.get("t") == "s" else value.text
            source = (cells.get("A") or "").strip()
            target = (cells.get("D") or "").strip()
            if source and target and not source.startswith(">>L<<"):
                entry = {"source": source, "target": target}
                note = (cells.get("E") or "").strip()
                if note:
                    entry["note"] = note
                entries.append(entry)
    OUTPUT.write_text(
        "// Generated from data/HR TB.xlsx; rerun scripts/build-croatian-glossary.py.\n"
        + "export const CROATIAN_TERMS = "
        + json.dumps(entries, ensure_ascii=False, separators=(",", ":"))
        + ";\n", encoding="utf-8"
    )
    print(f"Wrote {len(entries)} Croatian term pairs to {OUTPUT}")


if __name__ == "__main__":
    main()

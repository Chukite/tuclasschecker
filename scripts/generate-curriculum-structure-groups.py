"""Extract reliable curriculum credit groups from the local TU document collection.

Usage:
  python scripts/generate-curriculum-structure-groups.py "E:/Chukite/TU Faculty"

The app consumes the generated JSON; pypdf is only needed when refreshing it.
Only numbered groups whose credit totals reconcile to the program total are
included. Course lists remain separately curated in curriculum.ts.
"""

from __future__ import annotations

import json
import logging
import re
import sys
from pathlib import Path
from typing import Any

from pypdf import PdfReader


REPO_ROOT = Path(__file__).resolve().parents[1]
SOURCE_ROOT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("E:/Chukite/TU Faculty")
OUTPUT_PATH = Path(sys.argv[2]) if len(sys.argv) > 2 else REPO_ROOT / "src/data/curriculum-structure-groups.json"
CURRICULUM_SOURCE = REPO_ROOT / "src/lib/curriculum.ts"
CATALOG_PATH = REPO_ROOT / "src/data/curriculum-catalog.json"

logging.getLogger("pypdf").setLevel(logging.ERROR)


def string_array(block: str, key: str) -> list[str]:
    match = re.search(rf"\b{key}:\s*\[([^\]]*)\]", block)
    if not match:
        return []
    return re.findall(r'"((?:\\.|[^"\\])*)"', match.group(1))


def array_object_blocks(source: str, declaration: str) -> list[str]:
    start = source.find(declaration)
    if start < 0:
        raise ValueError(f"Could not find {declaration} in curriculum.ts")
    source = source[start + len(declaration):]

    blocks: list[str] = []
    depth = 0
    quote: str | None = None
    escaped = False
    block_start = -1
    for index, character in enumerate(source):
        if quote:
            if escaped:
                escaped = False
            elif character == "\\":
                escaped = True
            elif character == quote:
                quote = None
            continue
        if character in ('"', "'", "`"):
            quote = character
        elif character == "{":
            if depth == 0:
                block_start = index
            depth += 1
        elif character == "}":
            depth -= 1
            if depth == 0 and block_start >= 0:
                blocks.append(source[block_start:index + 1])
                block_start = -1
        elif character == "]" and depth == 0:
            break
    return blocks


def matcher_blocks(source: str) -> list[str]:
    return array_object_blocks(source, "const detailMatchers: DetailMatcher[] = [")


def read_matchers() -> list[dict[str, Any]]:
    source = CURRICULUM_SOURCE.read_text(encoding="utf-8")
    matchers = []
    for block in matcher_blocks(source):
        faculty = re.search(r'\bfacultyId:\s*"([^"]+)"', block)
        document = re.search(r'\bsourceDocument:\s*"([^"]+)"', block)
        credits = re.search(r"\btotalCredits:\s*(\d+)", block)
        pathways = re.search(r"\bpathways:\s*architecturePathways\((\d+)\s*,\s*(\d+)\)", block)
        if not faculty or not document or not (credits or pathways):
            continue
        matchers.append({
            "facultyId": faculty.group(1),
            "includes": string_array(block, "includes"),
            "excludes": string_array(block, "excludes"),
            "sourceDocument": document.group(1),
            "totalCredits": int(credits.group(1)) if credits else None,
            "pathwayCredits": [int(pathways.group(1)), int(pathways.group(2))] if pathways else [],
        })
    return matchers


def read_pathways() -> list[dict[str, Any]]:
    source = CURRICULUM_SOURCE.read_text(encoding="utf-8")
    pathways = []
    for block in array_object_blocks(source, "const tepPathways: CurriculumPathway[] = ["):
        pathway_id = re.search(r'\bid:\s*"([^"]+)"', block)
        document = re.search(r'\bsourceDocument:\s*"([^"]+)"', block)
        credits = re.search(r"\btotalCredits:\s*(\d+)", block)
        if pathway_id and document and credits:
            pathways.append({
                "id": pathway_id.group(1),
                "sourceDocument": document.group(1).replace("\\", "/"),
                "totalCredits": int(credits.group(1)),
            })
    return pathways


def find_matcher(program: dict[str, Any], matchers: list[dict[str, Any]]) -> dict[str, Any] | None:
    name = f"{program['nameTh']} {program['nameEn']}".casefold()
    return next((item for item in matchers
                 if item["facultyId"] == program["facultyId"]
                 and all(part.casefold() in name for part in item["includes"])
                 and not any(part.casefold() in name for part in item["excludes"])), None)


THAI_PRESENTATION_MARKS = str.maketrans({
    "\uf701": "\u0e34",  # ิ
    "\uf703": "\u0e36",  # ึ
    "\uf705": "\u0e48",  # ่
    "\uf706": "\u0e49",  # ้
    "\uf709": "\u0e4c",  # ์
    "\uf70a": "\u0e48",  # ่
    "\uf70b": "\u0e49",  # ้
    "\uf70e": "\u0e4c",  # ์
    "\uf710": "\u0e31",  # ั
    "\uf712": "\u0e47",  # ็
})


def normalize_text(value: str) -> str:
    # pypdf may expose Thai combining marks as presentation-form characters.
    return " ".join(value.translate(THAI_PRESENTATION_MARKS).split())


def source_pages(document: Path) -> list[str]:
    reader = PdfReader(str(document), strict=False)
    return [page.extract_text() or "" for page in reader.pages]


def structure_page_indexes(pages: list[str]) -> list[int]:
    indexes = []
    for index, text in enumerate(pages):
        normalized = normalize_text(text).casefold()
        has_structure = any(term in normalized for term in (
            "โครงสร้างหลักสูตร", "structure and components", "structures and components", "curriculum structure",
        ))
        if has_structure and ("หน่วยกิต" in normalized or "credit" in normalized or re.search(r"\d", normalized)):
            indexes.append(index)
    return indexes


def structure_section_prefix(page_text: str) -> tuple[int, int] | None:
    for line in page_text.splitlines():
        normalized = normalize_text(line)
        if "โครงสร้างหลักสูตร" not in normalized:
            continue
        match = re.search(r"\b(\d+)\.(\d+)\b", normalized)
        if match:
            return int(match.group(1)), int(match.group(2))
    return None


def section_lines(pages: list[str], start: int) -> list[str]:
    lines: list[str] = []
    prefix = structure_section_prefix(pages[start])
    if prefix:
        chapter, section = prefix
        heading_pattern = re.compile(rf"^\s*{chapter}\.{section}(?:\s|$)")
        next_section_pattern = re.compile(rf"^\s*{chapter}\.{section}\.2(?:\.\d+)?\b")
    else:
        heading_pattern = re.compile(
            r"โครงสร้างหลักสูตร|structures? and components|curriculum structure",
            re.IGNORECASE,
        )
        next_section_pattern = None
    collecting = False
    for page_index in range(start, min(start + 4, len(pages))):
        page_lines = [normalize_text(line) for line in pages[page_index].splitlines()]
        for line in page_lines:
            if not collecting and (heading_pattern.search(line) if not prefix else heading_pattern.match(line)
                                   and "โครงสร้างหลักสูตร" in line):
                collecting = True
            if collecting and (
                (next_section_pattern and next_section_pattern.match(line))
                or (not prefix and re.search(
                    r"curriculum outline|details of the curriculum|course outline|first year|semester i",
                    line,
                    re.IGNORECASE,
                ))
                or (not prefix and ("รวมหน่วยกิต" in line or re.match(r"^\s*total\s+\d", line, re.IGNORECASE)))
            ):
                return lines
            if collecting:
                lines.append(line)
    return lines


def parse_credit_group_variants(lines: list[str]) -> list[list[dict[str, Any]]]:
    parsed: dict[tuple[int, ...], dict[str, Any]] = {}
    heading_pattern = re.compile(r"^\s*(\d+(?:\.\d+)*)(?:\s*[.)]\s*|\s+)(.+)$")
    unit_credit_pattern = re.compile(r"(\d{1,3})\s*(?:หน่วยกิต|credits?)", re.IGNORECASE)
    trailing_values_pattern = re.compile(r"^(?P<label>.+?)\s+(?P<values>\d{1,3}(?:\s+\d{1,3}){1,3})\s*$")

    def parse_entry(line: str) -> dict[str, Any] | None:
        heading = heading_pattern.match(line)
        if not heading:
            return None
        number = tuple(int(part) for part in heading.group(1).split("."))
        remainder = normalize_text(heading.group(2))
        credit_matches = list(unit_credit_pattern.finditer(remainder))
        if credit_matches:
            label = remainder[:credit_matches[0].start()]
            credits = [int(match.group(1)) for match in credit_matches]
        else:
            trailing_values = trailing_values_pattern.match(remainder)
            if not trailing_values:
                return None
            label = trailing_values.group("label")
            credits = [int(value) for value in trailing_values.group("values").split()]

        label = normalize_text(label).strip(" -:;·•")
        if (len(number) > 4 or any(part > 99 for part in number) or not label
                or re.search(r"รวม|total|duration|ระยะเวลา", label, re.IGNORECASE)):
            return None
        return {"number": number, "label": label, "creditsByColumn": credits}

    def starts_new_heading(line: str) -> bool:
        return bool(heading_pattern.match(line))

    index = 0
    while index < len(lines):
        line = lines[index]
        entry = parse_entry(line)
        if not entry and heading_pattern.match(line):
            combined = [line]
            for following in lines[index + 1:index + 6]:
                if starts_new_heading(following):
                    break
                combined.append(following)
                entry = parse_entry(normalize_text(" ".join(combined)))
                if entry:
                    break
        index += 1
        if entry:
            parsed[entry["number"]] = entry

    variants = []
    if parsed:
        column_count = max(len(entry["creditsByColumn"]) for entry in parsed.values())
        for column in range(column_count):
            entries = []
            for entry in parsed.values():
                values = entry["creditsByColumn"]
                if len(values) == 1 or column < len(values):
                    entries.append({
                        "number": entry["number"],
                        "label": entry["label"],
                        "credits": values[0] if len(values) == 1 else values[column],
                    })
            variants.append(entries)

    # Some Thai PDFs extract the category labels as one column and all credit
    # amounts as separate lines underneath. Rejoin those columns only when the
    # count of labels and credit values forms an exact rectangular table.
    category_start = next((i for i, line in enumerate(lines)
                           if line.strip().casefold() in {"หมวดวิชา", "curriculum category", "course category"}), None)
    if category_start is not None:
        table_rows: list[dict[str, Any]] = []
        credits: list[int] = []
        current_parent: tuple[int, ...] | None = None
        child_counts: dict[tuple[int, ...], int] = {}
        loose_heading = re.compile(r"^\s*(\d+(?:\.\d+)*)(?:\s*[.)]\s*|\s+)(.+)$")
        loose_credit = re.compile(r"^\s*\(?([0-9]{1,3})\)?\s*(?:หน่วยกิต|credits?)\)?\s*$", re.IGNORECASE)
        collecting_credits = False
        for line in lines[category_start + 1:]:
            amount = loose_credit.match(line)
            if amount:
                collecting_credits = True
                credits.append(int(amount.group(1)))
                if table_rows and len(credits) >= len(table_rows) * 2 and len(credits) % len(table_rows) == 0:
                    break
                continue
            if collecting_credits:
                continue

            heading = loose_heading.match(line)
            if heading:
                number = tuple(int(part) for part in heading.group(1).split("."))
                label = normalize_text(heading.group(2)).strip(" -:;·•")
                if len(number) <= 4 and label and not re.search(r"รวม|total|duration|ระยะเวลา", label, re.IGNORECASE):
                    table_rows.append({"number": number, "label": label})
                    current_parent = number
                continue

            bullet = re.match(r"^\s*[-–•]\s*(.+)$", line)
            if bullet and current_parent:
                child_counts[current_parent] = child_counts.get(current_parent, 0) + 1
                table_rows.append({
                    "number": current_parent + (child_counts[current_parent],),
                    "label": normalize_text(bullet.group(1)).strip(" -:;·•"),
                })
                continue

            if line.strip().casefold() in {"วิชาเลือกเสรี", "free electives"}:
                top_level = [row["number"][0] for row in table_rows if len(row["number"]) == 1]
                table_rows.append({"number": (max(top_level, default=0) + 1,), "label": line.strip()})
                current_parent = None

        if table_rows and len(credits) >= len(table_rows) * 2 and len(credits) % len(table_rows) == 0:
            columns = len(credits) // len(table_rows)
            for column in range(columns):
                variants.append([
                    {**row, "credits": credits[column * len(table_rows) + index]}
                    for index, row in enumerate(table_rows)
                ])
    return variants


def english_group_name(label: str) -> str:
    normalized = label.casefold()
    if "ศึกษาทั่วไป" in normalized or "general education" in normalized:
        return "General education"
    if "เลือกเสรี" in normalized or "free elective" in normalized:
        return "Free electives"
    if "พื้นฐานทางวิทยาศาสตร์และคณิตศาสตร์" in normalized:
        return "Science and mathematics foundation"
    if "พื้นฐานวิชาชีพ" in normalized:
        return "Professional foundation"
    if "วิชาเฉพาะพื้นฐาน" in normalized:
        return "Specialized foundation"
    if "วิชาเฉพาะด้าน" in normalized:
        return "Major-specific courses"
    if "วิชาชีพสาธารณสุข" in normalized:
        return "Public health professional courses"
    if "วิชาชีพ" in normalized:
        return "Professional courses"
    if "วิชาแกน" in normalized or "core" in normalized:
        return "Core courses"
    if "วิชาเอก" in normalized or "major" in normalized:
        return "Major courses"
    if "วิชาโท" in normalized or "minor" in normalized:
        return "Minor courses"
    if "วิชาเลือก" in normalized or "elective" in normalized:
        return "Electives"
    if "วิชาบังคับ" in normalized or "required" in normalized:
        return "Required courses"
    if "วิชาเฉพาะ" in normalized or "specialized" in normalized:
        return "Specialized courses"
    translations = {
        "กลุ่มวิชาพื้นฐานสาขา": "Program foundation",
        "กลุ่มวิชาหลัก": "Major courses",
        "กลุ่มวิชาเทคโนโลยี": "Technology courses",
        "กลุ่มวิชาสนับสนุน": "Supporting courses",
        "กลุ่มวิชาออกแบบภูมิสถาปัตยกรรม": "Landscape architecture design",
        "วิทยานิพนธ์": "Thesis",
        "วิชาเลือก/วิชาโท": "Electives / minor",
    }
    for thai, english in translations.items():
        if thai in normalized:
            return english
    return label


def build_groups(entries: list[dict[str, Any]], total_credits: int) -> list[dict[str, Any]]:
    by_number = {entry["number"]: entry for entry in entries}
    top_level = [entry for entry in entries if len(entry["number"]) == 1]
    if len(top_level) < 2 or sum(entry["credits"] for entry in top_level) != total_credits:
        return []

    included: set[tuple[int, ...]] = {entry["number"] for entry in top_level}
    for parent_number in sorted(by_number, key=lambda item: (len(item), item)):
        children = [entry for entry in entries
                    if len(entry["number"]) == len(parent_number) + 1
                    and entry["number"][:-1] == parent_number]
        parent = by_number[parent_number]
        if children and sum(child["credits"] for child in children) == parent["credits"]:
            included.update(child["number"] for child in children)

    result = []
    for entry in sorted((item for item in entries if item["number"] in included),
                        key=lambda item: item["number"]):
        number = entry["number"]
        group_id = "source-structure-" + "-".join(str(part) for part in number)
        parent_number = number[:-1]
        result.append({
            "id": group_id,
            "nameTh": entry["label"],
            "nameEn": english_group_name(entry["label"]),
            "parentId": ("source-structure-" + "-".join(str(part) for part in parent_number)) if parent_number else None,
            "requiredCredits": entry["credits"],
            "matchPriority": 10,
        })
    return result


def extract_structure(pages: list[str], total_credits: int) -> tuple[int | None, list[dict[str, Any]]]:
    candidates: list[tuple[int, list[dict[str, Any]]]] = []
    for start in structure_page_indexes(pages):
        for entries in parse_credit_group_variants(section_lines(pages, start)):
            groups = build_groups(entries, total_credits)
            if groups:
                candidates.append((start + 1, groups))
    if not candidates:
        return None, []

    signatures = {
        tuple((group["id"], group["nameTh"], group["requiredCredits"], group.get("parentId")) for group in groups)
        for _, groups in candidates
    }
    if len(signatures) == 1:
        return candidates[0]

    # A shared PDF can contain several programs with the same degree total.
    # Keep only group definitions that agree across every matching structure.
    groups_by_id = [{group["id"]: group for group in groups} for _, groups in candidates]
    common_ids = set(groups_by_id[0]).intersection(*(set(groups) for groups in groups_by_id[1:]))
    common = {
        group_id: groups_by_id[0][group_id]
        for group_id in common_ids
        if all(
            groups[group_id]["nameTh"] == groups_by_id[0][group_id]["nameTh"]
            and groups[group_id]["requiredCredits"] == groups_by_id[0][group_id]["requiredCredits"]
            and groups[group_id].get("parentId") == groups_by_id[0][group_id].get("parentId")
            for groups in groups_by_id[1:]
        )
    }
    roots = [group for group in common.values() if not group.get("parentId")]
    if sum(group["requiredCredits"] for group in roots) != total_credits:
        return None, []

    included = {group["id"] for group in roots}
    for parent in sorted(common.values(), key=lambda group: group["id"].count("-")):
        children = [group for group in common.values() if group.get("parentId") == parent["id"]]
        if children and sum(group["requiredCredits"] for group in children) == parent["requiredCredits"]:
            included.update(group["id"] for group in children)
    return candidates[0][0], [group for group in common.values() if group["id"] in included]


def main() -> None:
    if not SOURCE_ROOT.exists():
        raise FileNotFoundError(f"TU curriculum source directory not found: {SOURCE_ROOT}")
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    matchers = read_matchers()
    documents: dict[str, dict[str, Any]] = {}
    attempted: set[tuple[str, int]] = set()

    for program in catalog["programs"]:
        matcher = find_matcher(program, matchers)
        if not matcher:
            continue
        source_document = matcher["sourceDocument"].replace("\\", "/")
        if not source_document.lower().endswith(".pdf"):
            continue
        document = SOURCE_ROOT.joinpath(*source_document.split("/"))
        if not document.is_file():
            continue

        expected_totals = [matcher["totalCredits"]] if matcher["totalCredits"] is not None else matcher["pathwayCredits"]
        new_totals = []
        for total_credits in expected_totals:
            key = (source_document, total_credits)
            if key in attempted:
                continue
            attempted.add(key)
            new_totals.append(total_credits)
        if not new_totals:
            continue
        try:
            pages = source_pages(document)
        except Exception as error:
            print(f"Skipped unreadable PDF {source_document}: {error}", file=sys.stderr)
            continue
        for total_credits in new_totals:
            page_number, groups = extract_structure(pages, total_credits)
            if not groups:
                continue
            structure_key = f"{source_document}::{total_credits}"
            documents[structure_key] = {
                "sourceDocument": source_document,
                "totalCredits": total_credits,
                "page": page_number,
                "groups": groups,
            }

    for pathway in read_pathways():
        source_document = pathway["sourceDocument"]
        total_credits = pathway["totalCredits"]
        key = (source_document, total_credits)
        if key in attempted:
            continue
        attempted.add(key)
        document = SOURCE_ROOT.joinpath(*source_document.split("/"))
        if not document.is_file():
            continue
        try:
            pages = source_pages(document)
        except Exception as error:
            print(f"Skipped unreadable PDF {source_document}: {error}", file=sys.stderr)
            continue
        page_number, groups = extract_structure(pages, total_credits)
        if groups:
            structure_key = f"{source_document}::{total_credits}"
            documents[structure_key] = {
                "sourceDocument": source_document,
                "totalCredits": total_credits,
                "page": page_number,
                "groups": groups,
            }

    payload = {
        "provenance": {
            "inventory": "TU-Faculty-Major-Inventory.csv",
            "sourceDirectory": "TU Faculty",
            "note": "Official credit groups are included only when their numbered source totals reconcile to the verified degree total. Individual course lists remain separately curated.",
        },
        "structures": documents,
    }
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Generated {len(documents)} source-backed credit structures at {OUTPUT_PATH}")


if __name__ == "__main__":
    main()

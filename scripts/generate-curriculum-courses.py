"""Build the Study Report course lists from local official curriculum sources.

Usage:
  python scripts/generate-curriculum-courses.py "E:/Chukite/TU Faculty"

The extractor keeps source page numbers and only marks a course required,
elective, or a choice when a nearby curriculum heading says so.  The source
PDFs and HTML snapshots remain the authority; this generated JSON is app data.
"""

from __future__ import annotations

import argparse
import hashlib
import html
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from typing import Any

from pypdf import PdfReader


REPO_ROOT = Path(__file__).resolve().parents[1]
CURRICULUM_SOURCE = REPO_ROOT / "src/lib/curriculum.ts"
CATALOG_PATH = REPO_ROOT / "src/data/curriculum-catalog.json"
OUTPUT_PATH = REPO_ROOT / "src/data/curriculum-courses.json"
SOURCE_REVIEWS = json.loads(
    (REPO_ROOT / "scripts/curriculum-source-reviews.json").read_text(encoding="utf-8")
)["documents"]
CREDIT_REPAIRS = json.loads(
    (REPO_ROOT / "scripts/curriculum-credit-repairs.json").read_text(encoding="utf-8")
)["documents"]
VALIDATED_CREDIT_REPAIR_DOCUMENTS: set[str] = set()
VALIDATED_SOURCE_REVIEW_DOCUMENTS: set[str] = set()

# Keep the shared Business Communication core available to each major.
PROGRAM_SHARED_COURSE_CODES = {
    "liberal-arts-421ed5f7b08c": [
        "EB100", "EB101", "EB102", "EB103", "EB104", "EB200", "EB201", "EB202", "EB300", "EB301",
    ],
    "liberal-arts-6b72ecfbffe7": [
        "EB100", "EB101", "EB102", "EB103", "EB104", "EB200", "EB201", "EB202", "EB300", "EB301",
    ],
    "liberal-arts-4c617d4ab779": [
        "EB100", "EB101", "EB102", "EB103", "EB104", "EB200", "EB201", "EB202", "EB300", "EB301",
    ],
    "liberal-arts-831f11f1ecac": [
        "EB100", "EB101", "EB102", "EB103", "EB104", "EB200", "EB201", "EB202", "EB300", "EB301",
    ],
}

# Own2566 PDFp18 explicitly permits BC English students to take major electives
# from the Chinese, Japanese and Korean major sections. Other BC majors retain
# their own headings and elective pools.
PROGRAM_ALLOWED_MAJOR_HEADINGS = {
    "liberal-arts-6b72ecfbffe7": [
        "ภาษาอังกฤษเชิงธุรกิจ", "ภาษาจีนเชิงธุรกิจ", "ภาษาญี่ปุ่นเชิงธุรกิจ", "ภาษาเกาหลีเชิงธุรกิจ",
    ],
}

COURSE_CODE_RE = re.compile(
    r"(?<![A-Z0-9])(?P<code>[A-Z]{2,6}\s*\d{3,4}(?:[A-Z](?=\s|$))?)(?!\d)"
)
COURSE_CREDIT_RE = re.compile(
    r"(?<![A-Za-z0-9.])(?P<credits>(?:[0-9]|[12]\d|30)(?:\.\d+)?)\s*"
    r"\(\s*(?:\d+(?:\.\d+)?|[xX])\s*[-–]\s*"
    r"(?:\d+(?:\.\d+)?|[xX])\s*[-–]\s*(?:\d+(?:\.\d+)?|[xX])\s*\)",
    re.IGNORECASE,
)
TEXT_CREDIT_RE = re.compile(
    r"(?<![A-Za-z0-9.])(?P<credits>(?:[0-9]|[12]\d|30)(?:\.\d+)?)\s*(?:credits?\b|หน่วยกิต)",
    re.IGNORECASE,
)
GROUP_CREDIT_RE = re.compile(
    r"(?<![A-Za-z0-9])(?P<credits>\d{1,3}(?:\.\d+)?)\s*(?:credits?\b|หน่วยกิต)",
    re.IGNORECASE,
)
THAI_COURSE_RE = re.compile(
    r"(?P<prefix>[\u0e00-\u0e7f]{1,8})\s*\.?\s*(?P<number>\d{2,4})\s*"
    r"(?P<title>[\u0e00-\u0e7f][^\n]{1,115}?)\s+"
    r"(?P<credits>(?:[0-9]|[12]\d|30)(?:\.\d+)?)\s*\(",
)
THAI_COURSE_CODE_RE = re.compile(r"^\s*[฀-๿]{1,8}\s*\.?\s*\d{2,4}\s*$")
HEADING_RE = re.compile(
    r"วิชา|หมวด|course|major|concentration|elective|required|compulsory|"
    r"option|semester|year|บังคับ|เลือก|แกน|foundation|core|โครงสร้าง",
    re.IGNORECASE,
)
MAJOR_RE = re.compile(
    r"^\s*(?:(?:\d+(?:\.\d+)*[.)]?|\(\s*\d+(?:\.\d+)*\s*\))\s*)?"
    r"(?:สาขาวิชาเอก|วิชาเอก|เอก|สาขา)\s*([^\n]{2,100})$",
    re.IGNORECASE,
)
ENGLISH_MAJOR_RE = re.compile(
    r"^\s*(?:\d+(?:\.\d+)*[.)]?\s*)?(?:major\s+(?:in|of)|concentration\s+(?:in|of))\s+([^\n]{2,90})$",
    re.IGNORECASE,
)


def string_array(block: str, key: str) -> list[str]:
    match = re.search(rf"\b{key}:\s*\[([^\]]*)\]", block)
    if not match:
        return []
    return re.findall(r'"((?:\\.|[^"\\])*)"', match.group(1))


def array_object_blocks(source: str, declaration: str) -> list[str]:
    start = source.find(declaration)
    if start < 0:
        return []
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


def read_matchers() -> list[dict[str, Any]]:
    source = CURRICULUM_SOURCE.read_text(encoding="utf-8")
    matchers: list[dict[str, Any]] = []
    for block in array_object_blocks(source, "const detailMatchers: DetailMatcher[] = ["):
        faculty = re.search(r'\bfacultyId:\s*"([^"]+)"', block)
        document = re.search(r'\bsourceDocument:\s*"([^"]+)"', block)
        if not faculty or not document:
            continue
        includes = string_array(block, "includes")
        excludes = string_array(block, "excludes")
        if not includes:
            continue
        matchers.append({
            "facultyId": faculty.group(1),
            "includes": includes,
            "excludes": excludes,
            "sourceDocument": document.group(1).replace("\\", "/"),
            "sourceDocuments": [item.replace("\\", "/") for item in string_array(block, "sourceDocuments")],
        })
    return matchers


def read_pathways() -> list[dict[str, str]]:
    source = CURRICULUM_SOURCE.read_text(encoding="utf-8")
    pathways: list[dict[str, str]] = []
    for block in array_object_blocks(source, "const tepPathways: CurriculumPathway[] = ["):
        pathway_id = re.search(r'\bid:\s*"([^"]+)"', block)
        document = re.search(r'\bsourceDocument:\s*"([^"]+)"', block)
        if pathway_id and document:
            pathways.append({
                "id": pathway_id.group(1),
                "sourceDocument": document.group(1).replace("\\", "/"),
            })
    return pathways


def find_matcher(program: dict[str, Any], matchers: list[dict[str, Any]]) -> dict[str, Any] | None:
    name = f"{program['nameTh']} {program['nameEn']}".casefold()
    return next((item for item in matchers
                 if item["facultyId"] == program["facultyId"]
                 and all(part.casefold() in name for part in item["includes"])
                 and not any(part.casefold() in name for part in item["excludes"])), None)


COURSE_SOURCE_DOCUMENT_OVERRIDES = {
    # The distribution form has codes and grades, but no course titles. Use
    # the same-year full curriculum for the catalog and retain the form for
    # the hand-reviewed credit structure in curriculum.ts.
    "Sociology-and-Anthropology/BA-Soc-Res-2566-Structure.pdf":
        "Sociology-and-Anthropology/BA-Soc-Res-2566-PLOs.pdf",
    "College-of-Innovation/BSI-Student-Manual-2024.pdf":
        "Official-Web-Source-Pages/Registrar-Innovation-10021408.html",
    "College-of-Innovation/dX-Curriculum-2024.pdf":
        "Official-Web-Source-Pages/Registrar-Innovation-10021407.html",
    "Official-Web-Source-Pages/College-of-Innovation-BMCI-English.html":
        "Official-Web-Source-Pages/Registrar-Innovation-10021406.html",
}

SOCIAL_RESEARCH_DOCUMENT = "Sociology-and-Anthropology/BA-Soc-Res-2566-PLOs.pdf"
# Full curriculum pp.7-9, cross-checked with the 2566 distribution form p.1.
SOCIAL_RESEARCH_REQUIRED_CODES = frozenset((
    "AN201", "AN310", "AN333", "SA110", "SO201", "SO401",
    "SA211", "SA313", "SA411", "SA418", "SO216", "SO310", "SO312", "EL202",
))
SOCIAL_RESEARCH_CHOICE_CODES = frozenset((
    "SO210", "SO241", "SO314", "SO318", "SO321", "SO331", "SO411", "SO413", "SO418", "SO419",
    "AN241", "AN311", "AN418", "AN420", "AN443", "SA232", "SA315", "SA316",
))

SOCIAL_POLICY_INTERNATIONAL_DOCUMENT = (
    "Official-Web-Source-Pages/Social-Policy-Development-International.html"
)
SOCIAL_POLICY_INTERNATIONAL_COURSE_GROUPS = {
    **{
        code: ("required", "วิชาศึกษาทั่วไป", "General education")
        for code in (
            "TU100", "TU101", "TU102", "TU103", "TU104", "TU105", "TU106",
            "TU113", "SPD111", "SPD206",
        )
    },
    **{
        code: ("required", "วิชาบังคับนอกสาขา", "Compulsory courses outside SPD")
        for code in ("SO201", "PY200", "PO211", "LA100", "EC210")
    },
    **{
        code: ("required", "กลุ่มวิชาพื้นฐานทางสังคมศาสตร์", "Fundamental social science courses")
        for code in ("SPD201", "SPD202", "SPD203", "SPD204")
    },
    **{
        code: ("required", "กลุ่มวิชาพื้นฐานทางสังคมสงเคราะห์ศาสตร์", "Fundamental social administration courses")
        for code in ("SPD205", "SPD207", "SPD319")
    },
    **{
        code: ("required", "วิชาบังคับในสาขา", "Major compulsory courses")
        for code in (
            "SPD208", "SPD209", "SPD310", "SPD311", "SPD312", "SPD313",
            "SPD314", "SPD315", "SPD316", "SPD317", "SPD318", "SPD416",
        )
    },
    **{
        code: ("required", "วิชาบูรณาการ", "Comprehensive courses")
        for code in ("SPD339", "SPD418", "SPD419")
    },
    **{
        code: ("elective", "วิชาเลือก", "Elective courses")
        for code in ("SPD440", "SPD441", "SPD442", "SPD443", "SPD444", "SPD445", "SPD446")
    },
}

BUSINESS_COMMUNICATION_SIP_DOCUMENT = "Liberal-Arts/BA-Business-Communication-SIP-Current.pdf"
BUSINESS_COMMUNICATION_SIP_COURSE_GROUPS: dict[str, tuple[str, str, str, str | None]] = {
    **{
        code: ("required", "วิชาแกนหลัก", "Core courses", None)
        for code in (
            "LAS230", "LAS231", "EB200", "EB201", "EB300", "BUS100", "BUS101",
            "BUS102", "BUS200", "BUS300", "BUS301", "BUS302",
        )
    },
    **{
        code: ("listed", "วิชาเอกภาษาอังกฤษเชิงธุรกิจ (ขึ้นกับแผนที่เลือก)", "Business English major requirements (track dependent)", "ภาษาอังกฤษเชิงธุรกิจ")
        for code in ("EB110", "EB130", "EB131", "EB132", "EB210", "EB211", "EB230", "EB231", "EB250", "EB270")
    },
    **{
        code: ("listed", "วิชาเอกภาษาจีนเชิงธุรกิจ (ขึ้นกับแผนที่เลือก)", "Business Chinese major requirements (track dependent)", "ภาษาจีนเชิงธุรกิจ")
        for code in ("CB110", "CB111", "CB120", "CB121", "CB210", "CB211", "CB220", "CB221", "CB230", "CB240")
    },
    **{
        code: ("listed", "วิชาเอกภาษาญี่ปุ่นเชิงธุรกิจ (ขึ้นกับแผนที่เลือก)", "Business Japanese major requirements (track dependent)", "ภาษาญี่ปุ่นเชิงธุรกิจ")
        for code in ("JB110", "JB111", "JB120", "JB121", "JB210", "JB211", "JB220", "JB221", "JB230", "JB240")
    },
    **{
        code: ("listed", "วิชาเอกภาษาเกาหลีเชิงธุรกิจ (ขึ้นกับแผนที่เลือก)", "Business Korean major requirements (track dependent)", "ภาษาเกาหลีเชิงธุรกิจ")
        for code in ("KB110", "KB111", "KB120", "KB121", "KB210", "KB211", "KB220", "KB221", "KB230", "KB240")
    },
    **{
        code: ("elective", "วิชาเลือกเอกภาษาอังกฤษเชิงธุรกิจ", "Business English major electives", "ภาษาอังกฤษเชิงธุรกิจ")
        for code in ("EB313", "EB314", "EB338", "EB348")
    },
    **{
        code: ("elective", "วิชาเลือกเอกภาษาจีนเชิงธุรกิจ", "Business Chinese major electives", "ภาษาจีนเชิงธุรกิจ")
        for code in ("CB313", "CB315", "CB353", "CB363")
    },
    **{
        code: ("elective", "วิชาเลือกเอกภาษาญี่ปุ่นเชิงธุรกิจ", "Business Japanese major electives", "ภาษาญี่ปุ่นเชิงธุรกิจ")
        for code in ("JB313", "JB323", "JB324", "JB354")
    },
    **{
        code: ("elective", "วิชาเลือกเอกภาษาเกาหลีเชิงธุรกิจ", "Business Korean major electives", "ภาษาเกาหลีเชิงธุรกิจ")
        for code in ("KB313", "KB315", "KB353", "KB383")
    },
    **{
        code: ("elective", "วิชาเลือกเสรี (ตัวอย่างในเอกสาร)", "Free electives (sample courses)", None)
        for code in (
            "BUS156", "BUS356", "BUS357", "EB386", "EB387", "CB346", "CB348", "CB387",
            "JB346", "JB347", "JB487", "KB356", "KB357", "KB486",
        )
    },
    **{
        code: ("required", "วิชาบังคับที่ SolBridge", "Required courses at SolBridge", None)
        for code in (
            "BUS110", "DAT101", "MAT121A", "BUS208C", "BUS204", "INF204A", "FIN305",
            "BUS308B", "IBS301", "BUS325B",
        )
    },
    **{
        code: ("elective", "วิชาเลือกเฉพาะทางที่ SolBridge (ตัวอย่าง)", "SolBridge specialization electives (sample courses)", None)
        for code in (
            "FIN407", "FIN412B", "FIN424", "FIN404", "ENT366", "FIN499", "MKT311", "MKT401C", "MKT300",
            "BUS410B", "MIB320", "MIB415", "ENT315", "BUS381", "ENT302A", "GEN261", "TEC261", "TEC330",
            "DAT302", "DAT301", "DAT403", "BUS312", "BUS311", "ACE499",
        )
    },
    **{
        code: ("required", "วิชาบังคับก่อนเดินทางไป SolBridge", "Required before travel to SolBridge", None)
        for code in ("BUS280", "BUS281")
    },
}
BUSINESS_COMMUNICATION_SIP_COURSE_NAME_OVERRIDES = {
    "EB130": "Strategic Business Writing and Digital Correspondence 1",
    "EB131": "Strategic Business Writing and Digital Correspondence 2",
    "CB110": "Pre-intermediate Chinese 1",
    "CB111": "Pre-intermediate Chinese 2",
    "CB120": "Communicative Chinese 1",
    "CB121": "Communicative Chinese 2",
    "JB110": "Pre-intermediate Japanese 1",
    "JB111": "Pre-intermediate Japanese 2",
    "JB120": "Communicative Japanese 1",
    "JB121": "Communicative Japanese 2",
    "KB110": "Pre-intermediate Korean 1",
    "KB111": "Pre-intermediate Korean 2",
    "KB120": "Communicative Korean 1",
    "KB121": "Communicative Korean 2",
    "BUS280": "Business Project",
    "BUS281": "Short-Term Internship",
}

REGISTRAR_TRACK_HEADINGS = {
    "Official-Web-Source-Pages/Registrar-Science-Agricultural-Technology-Plant-2566.html":
        "เทคโนโลยีการผลิตพืช (Plant Production Technology)",
    "Official-Web-Source-Pages/Registrar-Science-Agricultural-Technology-Animal-2566.html":
        "เทคโนโลยีการผลิตสัตว์ (Animal Production Technology)",
    "Official-Web-Source-Pages/Registrar-Science-Agricultural-Technology-Soil-2566.html":
        "การจัดการดินและอารักขาพืช (Soil Management and Plant Protection)",
}


def course_source_document(
    program: dict[str, Any], matcher: dict[str, Any] | None
) -> str | None:
    if matcher:
        source_document = matcher["sourceDocument"]
        return COURSE_SOURCE_DOCUMENT_OVERRIDES.get(source_document, source_document)
    if program["facultyId"] == "siit":
        # The inventory includes a combined SIIT entry alongside individual majors.
        return "SIIT/SIIT-Undergraduate-Catalog-2026.pdf"
    return None


def course_source_documents(
    program: dict[str, Any], matcher: dict[str, Any] | None
) -> list[str]:
    if matcher:
        documents = matcher.get("sourceDocuments") or [matcher["sourceDocument"]]
        return [COURSE_SOURCE_DOCUMENT_OVERRIDES.get(item, item) for item in documents]
    document = course_source_document(program, matcher)
    return [document] if document else []


THAI_PRESENTATION_MARKS = str.maketrans({
    "\uf701": "\u0e34",  # ิ
    "\uf703": "\u0e36",  # ึ
    "\uf704": "\u0e37",  # ื
    "\uf705": "\u0e48",  # ่
    "\uf706": "\u0e49",  # ้
    "\uf709": "\u0e4c",  # ์
    "\uf70a": "\u0e48",  # ่
    "\uf70b": "\u0e49",  # ้
    "\uf70e": "\u0e4c",  # ์
    "\uf710": "\u0e31",  # ั
    "\uf712": "\u0e47",  # ็
    "\uf713": "\u0e48",  # ่
    "\uf714": "\u0e49",  # ้
})


def normalize_text(value: str) -> str:
    return " ".join(value.translate(THAI_PRESENTATION_MARKS).split())


class VisibleTextParser(HTMLParser):
    """Collect visible HTML text and keep table/paragraph boundaries."""

    BLOCK_TAGS = {
        "address", "article", "br", "dd", "div", "dt", "h1", "h2", "h3", "h4",
        "h5", "li", "p", "section", "td", "th", "tr",
    }
    SKIP_TAGS = {"script", "style", "noscript"}

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self.skip_depth = 0

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag in self.SKIP_TAGS:
            self.skip_depth += 1
        elif self.skip_depth == 0 and tag in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag in self.SKIP_TAGS:
            self.skip_depth = max(0, self.skip_depth - 1)
        elif self.skip_depth == 0 and tag in self.BLOCK_TAGS:
            self.parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self.skip_depth == 0 and data.strip():
            self.parts.append(data.strip())


class HTMLTableRowsParser(HTMLParser):
    """Read table cell text for official pages that publish course titles without codes."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.table_depth = 0
        self.in_row = False
        self.in_cell = False
        self.cells: list[str] = []
        self.cell_parts: list[str] = []
        self.rows: list[list[str]] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "table":
            self.table_depth += 1
        elif self.table_depth and tag == "tr":
            self.in_row = True
            self.cells = []
        elif self.in_row and tag in {"td", "th"}:
            self.in_cell = True
            self.cell_parts = []

    def handle_endtag(self, tag: str) -> None:
        if self.in_cell and tag in {"td", "th"}:
            self.cells.append(normalize_text(" ".join(self.cell_parts)))
            self.in_cell = False
        elif self.table_depth and tag == "tr":
            if self.cells:
                self.rows.append(self.cells)
            self.in_row = False
        elif tag == "table":
            self.table_depth = max(0, self.table_depth - 1)

    def handle_data(self, data: str) -> None:
        if self.in_cell and data.strip():
            self.cell_parts.append(data.strip())


def read_pages(document: Path) -> list[str]:
    if document.suffix.casefold() == ".pdf":
        extraction_mode = "layout" if document.name in LAYOUT_PDF_NAMES else "plain"
        return [
            page.extract_text(extraction_mode=extraction_mode) or ""
            for page in PdfReader(str(document), strict=False).pages
        ]
    if document.suffix.casefold() == ".html":
        parser = VisibleTextParser()
        parser.feed(document.read_text(encoding="utf-8", errors="ignore"))
        return [html.unescape(" ".join(parser.parts))]
    return []


def clean_title(value: str) -> str:
    value = normalize_text(value).strip(" .,:;–—-\t")
    # Remove only an explicit trailing credit plus lecture/practice/self-study
    # tuple. The preceding course sequence number belongs to the title.
    value = re.sub(r"\s+\d+(?:\.\d+)?\s*\(\s*\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?\s*[-–]\s*\d+(?:\.\d+)?\s*\)\s*$", "", value)
    # A trailing number can be part of the title (Calculus 2, Project 1).
    # Page numbers must be removed by the table/page parser, not from titles.
    return value.rstrip(" .,:;–—-")


def thai_course_name(lines: list[str], line_index: int) -> str | None:
    for code_index in reversed(range(max(0, line_index - 32), line_index)):
        if not THAI_COURSE_CODE_RE.fullmatch(normalize_text(lines[code_index])):
            continue
        for title_index in range(code_index + 1, line_index):
            candidate = normalize_text(lines[title_index])
            if (not candidate or COURSE_CODE_RE.search(candidate)
                    or COURSE_CREDIT_RE.search(candidate) or TEXT_CREDIT_RE.search(candidate)
                    or THAI_COURSE_CODE_RE.fullmatch(candidate)):
                continue
            if re.search(r"[฀-๿]", candidate) and len(candidate) <= 150:
                return clean_title(candidate)

    for previous in reversed(lines[max(0, line_index - 2):line_index]):
        match = THAI_COURSE_RE.search(normalize_text(previous))
        if match:
            name = clean_title(match.group("title"))
            if 2 <= len(name) <= 120:
                return name
    return None


def thai_course_name_for_code(lines: list[str], line_index: int, code: str) -> str | None:
    """Pair an English course code with its Thai code/title on nearby table rows."""
    number_match = re.search(r"\d{2,4}", code)
    if not number_match:
        return None
    target_number = number_match.group(0)
    candidates = sorted(
        range(max(0, line_index - 5), min(len(lines), line_index + 3)),
        key=lambda index: (abs(index - line_index), index > line_index),
    )
    thai_row = re.compile(
        r"(?P<code>[\u0e00-\u0e7f]{1,8})\s*\.?\s*"
        r"(?P<number>\d{2,4})\s*(?P<title>[^\n]+)"
    )
    for candidate_index in candidates:
        candidate = normalize_text(lines[candidate_index])
        match = thai_row.search(candidate)
        if not match or match.group("number") != target_number:
            continue
        title = match.group("title")
        credit = COURSE_CREDIT_RE.search(title) or TEXT_CREDIT_RE.search(title)
        if credit:
            title = title[:credit.start()]
        title = clean_title(title)
        if len(title) >= 2 and re.search(r"[\u0e00-\u0e7f]", title):
            return title
    return None


def next_course_titles(lines: list[str], line_index: int) -> tuple[str | None, str | None]:
    """Collect wrapped Thai and English title lines following a standalone course code."""
    thai_parts: list[str] = []
    english_parts: list[str] = []
    for next_index in range(line_index + 1, min(len(lines), line_index + 18)):
        candidate = normalize_text(lines[next_index])
        if not candidate:
            continue
        if (COURSE_CODE_RE.search(candidate) or COURSE_CREDIT_RE.search(candidate)
                or TEXT_CREDIT_RE.search(candidate) or THAI_COURSE_CODE_RE.fullmatch(candidate)):
            break
        if candidate.casefold() in {"or", "หรือ"}:
            continue
        if len(candidate) > 150:
            break
        cleaned = clean_title(candidate)
        if not cleaned:
            continue
        if re.search(r"[\u0e00-\u0e7f]", cleaned):
            thai_parts.append(cleaned)
        elif re.search(r"[A-Za-z]", cleaned):
            english_parts.append(cleaned)
    return (
        clean_title(" ".join(thai_parts)) or None,
        clean_title(" ".join(english_parts)) or None,
    )


def nearby_course_credit(lines: list[str], line_index: int) -> re.Match[str] | None:
    current = COURSE_CODE_RE.search(lines[line_index])
    number = re.search(r"\d{3,4}", current.group("code")).group() if current else None
    thai_row = re.compile(r"^\s*[ก-๿]{1,8}\s*\.?\s*(\d{2,4})(?:\s|$)")
    for previous_index in reversed(range(max(0, line_index - 12), line_index)):
        previous = normalize_text(lines[previous_index])
        thai_code = thai_row.match(previous)
        if thai_code and number and thai_code.group(1) != number:
            break
        # A preceding group heading such as "25 หน่วยกิต" is not a
        # course credit. Bare credit totals only qualify on the course's
        # own coded Thai line; lecture/practice tuples can occupy a row
        # above the English code in the bilingual tables.
        credit = COURSE_CREDIT_RE.search(previous)
        if thai_code and number and thai_code.group(1) == number:
            # Internship credits can precede hours instead of a numeric
            # lecture/practice tuple: "1 (ไม่น้อยกว่า 150 ชั่วโมง)".
            credit = credit or THAI_COURSE_RE.search(previous) or TEXT_CREDIT_RE.search(previous)
            # Never borrow the preceding pool total if this course's own
            # Thai row does not expose a parseable credit value.
            if not credit:
                break
        if credit:
            return credit
        if COURSE_CODE_RE.search(previous):
            break
    for next_index in range(line_index + 1, min(len(lines), line_index + 8)):
        following = normalize_text(lines[next_index])
        if not following:
            continue
        if COURSE_CODE_RE.search(following):
            break
        thai_code = thai_row.match(following)
        if thai_code and number and thai_code.group(1) != number:
            break
        # Uncoded headings below the title can also carry the next pool's
        # total. Only the explicit lecture/practice tuple is safe here.
        credit = COURSE_CREDIT_RE.search(following)
        if credit:
            return credit
    return None


def course_group_context(lines: list[str], line_index: int) -> tuple[str | None, str, str | None]:
    pending_choice = False
    nearest_group: str | None = None
    for previous in reversed(lines[max(0, line_index - 500):line_index]):
        line = normalize_text(previous).strip(" \t-–•·")
        if not line or len(line) > 240 or COURSE_CODE_RE.search(line):
            continue
        if re.fullmatch(r"(?:or|หรือ|and/or)", line, re.IGNORECASE):
            pending_choice = True
            continue
        heading = re.sub(
            r"^(?:\(?\d+(?:\.\d+)*\)?[.)]?|[ก-ฮ][.)])\s*",
            "",
            line,
        ).strip()
        heading_lower = heading.casefold()
        known_heading = heading.startswith((
            "หมวด", "กลุ่มวิชา", "วิชาเอก", "สาขาวิชาเอก", "วิชาเฉพาะ", "วิชาแกน",
            "วิชาบังคับ", "วิชาเลือก", "วิชาศึกษาทั่วไป", "วิชาพื้นฐาน", "วิชาโท",
            "รายวิชาบังคับ", "รายวิชาเลือก", "รายวิชาแกน", "เอกการจัดการ",
            "วิชาชีพ", "วิชาความรู้พื้นฐาน", "เลือกศึกษา", "เลือกเรียน", "บังคับเรียน",
            "เลือก", "บังคับ",
        )) or re.match(
            r"^(?:general education|core courses?|major courses?|required courses?|"
            r"elective courses?|free electives?|speciali[sz]ed courses?|semester(?:\s+[ivx0-9]+)?|"
            r"year\s+[ivx0-9]+|option\s+[ivx0-9]+|track\s+[ivx0-9]+|"
            r"choose(?:\s+at\s+least)?\b|select(?:\s+at\s+least)?\b|must\s+complete\s+\d+)",
            heading,
            re.IGNORECASE,
        )
        if not known_heading or not HEADING_RE.search(line):
            continue
        explicit_choice = bool(re.search(
            r"บังคับเลือก|เลือกศึกษา|เลือกเรียน|เลือกอย่างน้อย|เลือกนอก|เลือกได้|"
            r"(?:เลือก|choose|select)\s*(?:อย่างน้อย\s*)?\d+|"
            r"(?:choose|select)\s+at\s+least|\bchoice\b",
            heading,
            re.I,
        ))
        explicit_type = bool(re.search(
            r"บังคับเลือก|วิชาเลือก|วิชาบังคับ|\b(?:required|compulsory|mandatory|core|elective|free electives?)\b",
            heading,
            re.I,
        ))
        if re.search(r"สอบได้|วิชาบังคับก่อน|prerequisite|(?:the\s+curriculum|program\s+aims?)", line, re.I):
            continue
        heading = re.sub(r"\s+\d{1,3}\s*(?:หน่วยกิต|credits?\b).*$", "", heading, flags=re.I).strip()
        lower = heading.casefold()
        if nearest_group is None:
            nearest_group = heading or line
        if pending_choice or explicit_choice:
            return nearest_group, "choice", nearest_group
        if "วิชาเลือก" in lower or "วิชาเอกเลือก" in lower or re.search(r"\b(?:elective|option)\b", lower):
            return nearest_group, "elective", nearest_group
        if heading.startswith(("วิชาชีพ", "วิชาพื้นฐาน", "วิชาความรู้พื้นฐาน", "วิชาแกน", "วิชาเฉพาะด้าน")):
            return nearest_group, "required", nearest_group
        if "บังคับ" in lower or re.search(r"\b(?:required|compulsory|mandatory|core)\b", lower):
            return nearest_group, "required", nearest_group
        # A nearby group can be a subtype under a required/elective heading.
        # Keep its name for display while walking back to the explicit parent.
        if explicit_type and nearest_group == heading:
            return nearest_group, "listed", nearest_group
    return nearest_group, "listed", nearest_group


def major_heading_for_line(line: str) -> str | None:
    line = normalize_text(line).strip()
    if len(line) > 120:
        return None
    if re.search(r"โท\s*สาขาวิชาเอก|วิชาโท", line):
        return None
    match = MAJOR_RE.match(line)
    if match:
        section_number = re.match(r"^\s*(\d+(?:\.\d+)+)[.)]?\s+", line)
        parenthesized_section = re.match(r"^\s*\(\s*\d+(?:\.\d+)*\s*\)\s+", line)
        if (not parenthesized_section
                and (not section_number or section_number.group(1).split(".")[0] == "1")):
            return None
        candidate = clean_title(match.group(1))
        if (not candidate or any(term in candidate.casefold() for term in (
                "บังคับ", "เลือก", "ตามหลักสูตร", "หน่วยกิต", "รายวิชา", "สอบได้", "นักศึกษา",
            )) or re.match(r"(?:courses?|core|required|elective)\b", candidate, re.I)):
            return None
        return candidate
    match = ENGLISH_MAJOR_RE.match(line)
    if match:
        candidate = clean_title(match.group(1))
        if candidate and not re.search(r"\b(?:courses?|requirements?|credits?)\b", candidate, re.I):
            return candidate
    # SIIT catalogs title each year-by-year course block with "XX Curriculum: N Credits".
    match = re.search(r"\b([A-Z][A-Za-z]{0,4})\s+Curriculum\s*:\s*\d{3}\s+Credits\b", line, re.I)
    if match:
        return match.group(1)
    return None


def fine_arts_textile_fashion_major_for_line(line: str) -> tuple[bool, str | None]:
    """Track the two explicit major sections and their shared curriculum sections."""
    line = normalize_text(line).strip()
    if re.match(r"^2\.3\.1(?:[.\s)]|$)", line):
        return True, "ออกแบบสิ่งทอ"
    if re.match(r"^2\.3\.2(?:[.\s)]|$)", line):
        return True, "ออกแบบแฟชั่น"
    if re.match(r"^7\.4\.6\.1(?:[.\s)]|$)", line):
        return True, "ออกแบบสิ่งทอ"
    if re.match(r"^7\.4\.6\.2(?:[.\s)]|$)", line):
        return True, "ออกแบบแฟชั่น"

    # These headings introduce shared core/elective sections or other
    # curriculum requirements, so a previously active major must be cleared.
    if re.match(r"^2\.(?:1|2|3|4|5|6)(?:[.\s)]|$)", line):
        return True, None
    if re.match(r"^7\.4\.(?:4|5|6|7|8)(?:[.\s)]|$)", line):
        return True, None
    return False, None


def si_lampang_major_for_line(line: str) -> str | None:
    """Read the numbered major tracks in the Lampang interdisciplinary plan."""
    match = re.match(r"^\s*2\.2\.[1-7]\s+([^\n]{2,90})$", normalize_text(line))
    if not match:
        return None
    heading = clean_title(match.group(1))
    heading = re.sub(r"\s+จ\s*า?\s*นวน.*$", "", heading)
    heading = re.sub(r"\s+\d+\s*หน่วยกิต.*$", "", heading)
    heading = re.sub(r"^เอก\s*", "", heading)
    if not heading or re.search(r"บังคับ|เลือก|หน่วยกิต|วิชาเอก", heading):
        return None
    return heading


def parse_course_pages(pages: list[str], source_document: str) -> list[dict[str, Any]]:
    entries: dict[tuple[str, str, str], dict[str, Any]] = {}
    active_major: str | None = None
    normalized_document = source_document.replace("\\", "/")
    la_major_prefixes = (
        liberal_arts_major_prefix_map(pages)
        if normalized_document == LIBERAL_ARTS_CORE_DOCUMENT
        else {}
    )
    if normalized_document == LIBERAL_ARTS_CORE_DOCUMENT:
        start_page, end_page = LIBERAL_ARTS_COURSE_PAGES
    elif normalized_document == FASHION_TEXTILE_DOCUMENT:
        start_page, end_page = FASHION_TEXTILE_COURSE_PAGES
    elif normalized_document == POLITICAL_SCIENCE_THAI_DOCUMENT:
        start_page, end_page = POLITICAL_SCIENCE_COURSE_PAGES
    elif normalized_document == SIIT_CATALOG_2026_DOCUMENT:
        start_page, end_page = SIIT_MAJOR_PAGE_RANGE
    elif normalized_document in SOURCE_COURSE_PAGE_RANGES:
        start_page, end_page = SOURCE_COURSE_PAGE_RANGES[normalized_document]
    else:
        start_page, end_page = 1, len(pages)

    previous_course_context_lines: list[str] = []
    for page_number, page_text in enumerate(pages, start=1):
        if page_number < start_page:
            previous_course_context_lines = [normalize_text(line) for line in page_text.splitlines()][-500:]
            continue
        if page_number > end_page:
            break
        if normalized_document == SIIT_CATALOG_2026_DOCUMENT and page_number not in SIIT_COURSE_PAGES:
            previous_course_context_lines = [normalize_text(line) for line in page_text.splitlines()][-500:]
            continue
        siit_page_major = (
            siit_major_for_page(page_number)
            if normalized_document == SIIT_CATALOG_2026_DOCUMENT
            else None
        )
        lines = [normalize_text(line) for line in page_text.splitlines()]
        context_offset = len(previous_course_context_lines)
        context_lines = previous_course_context_lines + lines
        for line_index, line in enumerate(lines):
            if normalized_document == FASHION_TEXTILE_DOCUMENT:
                recognized_heading, major = fine_arts_textile_fashion_major_for_line(line)
                if recognized_heading:
                    active_major = major
            else:
                major = major_heading_for_line(line)
                if normalized_document == "Interdisciplinary-Studies/SI-Lampang-Course-Plan-2023.pdf":
                    major = si_lampang_major_for_line(line) or major
                if major:
                    active_major = major

            matches = list(COURSE_CODE_RE.finditer(line))
            for match in matches:
                if re.search(r"วิชาบังคับก่อน|prerequisite", line, re.I):
                    continue
                code = re.sub(r"\s+", "", match.group("code")).upper()
                if normalized_document == LIBERAL_ARTS_CORE_DOCUMENT:
                    prefix_match = re.match(r"[A-Z]+", code)
                    course_major = la_major_prefixes.get(prefix_match.group(0)) if prefix_match else None
                    if page_number < 42:
                        course_major = None
                elif normalized_document == SIIT_CATALOG_2026_DOCUMENT:
                    course_major = siit_page_major
                    if course_major:
                        active_major = course_major
                elif normalized_document == POLITICAL_SCIENCE_THAI_DOCUMENT:
                    course_major = active_major or political_science_major_for_code(code)
                else:
                    course_major = active_major
                tail = line[match.end():]
                tail_credit_match = COURSE_CREDIT_RE.search(tail) or TEXT_CREDIT_RE.search(tail)
                if tail_credit_match:
                    tail = tail[:tail_credit_match.start()]
                credit_match = tail_credit_match or nearby_course_credit(context_lines, context_offset + line_index)
                name = clean_title(tail)
                nearby_th: str | None = None
                nearby_en: str | None = None
                if not name:
                    nearby_th, nearby_en = next_course_titles(lines, line_index)
                    name = nearby_en or nearby_th or ""
                if not name or len(name) < 3 or re.search(r"\b(?:or|and)\s+[A-Z]{2,6}\s*\d{3,4}\b", name):
                    continue
                if COURSE_CODE_RE.search(name):
                    continue
                # Numbered curriculum headings are sometimes extracted on the
                # same line as a course code. Keep them out of course titles.
                if re.search(
                    r"\b\d+(?:\.\d+)*\s+.{0,90}\b\d{1,3}\s+credits?\b|"
                    r"\b(?:total|subtotal|structure and components|details of the curriculum)\b|"
                    r"\b\d+\s*(?:courses?|semesters?)\s+credits?\b",
                    name,
                    re.IGNORECASE,
                ):
                    continue
                if not re.search(r"[A-Za-z\u0e00-\u0e7f]", name):
                    continue

                credits: int | float | None = None
                if credit_match:
                    credits_value = float(credit_match.group("credits"))
                    credits = int(credits_value) if credits_value.is_integer() else credits_value
                if credits is None:
                    previous_credit = nearby_course_credit(context_lines, context_offset + line_index)
                    if previous_credit:
                        credit_value = float(previous_credit.group("credits"))
                        credits = int(credit_value) if credit_value.is_integer() else credit_value

                name_th = nearby_th or thai_course_name_for_code(context_lines, context_offset + line_index, code) or thai_course_name(lines, line_index)
                if re.search(r"[\u0e00-\u0e7f]", name):
                    name_th = name_th or name
                    name_en = nearby_en
                else:
                    name_en = nearby_en or name

                group_name, category, group_th = course_group_context(
                    context_lines,
                    context_offset + line_index,
                )
                group_en = None
                if group_name:
                    group_en = english_group_name(group_name)
                    if group_en == group_name and not re.search(r"[A-Za-z]", group_en):
                        group_en = None

                # Study plans contain elective examples too. A semester/year
                # heading alone does not establish a compulsory requirement.
                if re.match(
                    r"^(?:track\s+[1-9ivx]|senior project track|overseas exchange track|"
                    r"extended training track|startup(?: business building)? track)",
                    group_en or "",
                    re.IGNORECASE,
                ) and category == "listed":
                    category = "choice"

                record = {
                    "code": code,
                    "nameTh": name_th,
                    "nameEn": name_en,
                    "credits": credits,
                    "category": category,
                    "groupTh": group_th,
                    "groupEn": group_en,
                    "majorHeading": course_major,
                    "page": page_number,
                }
                key = (code, re.sub(r"\W+", "", (active_major or "").casefold()), "")
                existing = entries.get(key)
                category_rank = {"required": 4, "choice": 3, "elective": 2, "listed": 1}
                current_score = (category_rank[category], bool(credits), len(name_en or name_th or ""))
                existing_score = (
                    category_rank[existing["category"]],
                    bool(existing["credits"]),
                    len(existing.get("nameEn") or existing.get("nameTh") or ""),
                ) if existing else None
                if existing is None or current_score > existing_score:
                    entries[key] = record
        previous_course_context_lines = context_lines[-500:]

    rows = sorted(entries.values(), key=lambda item: (item["page"], item["code"], item["category"]))
    if normalized_document == "Interdisciplinary-Studies/SUMA-Curriculum-2569.pdf":
        course_counts: dict[str, int] = {}
        for row in rows:
            group = row.get("groupTh")
            if group:
                course_counts[group] = course_counts.get(group, 0) + 1
        for row in rows:
            if row["category"] == "listed" and row.get("groupTh") and course_counts[row["groupTh"]] == 1:
                row["category"] = "required"
    if normalized_document == SIIT_CATALOG_2026_DOCUMENT:
        return normalize_siit_shared_courses(rows)
    return rows


def english_group_name(label: str) -> str:
    normalized = label.casefold()
    translations = {
        "วิชาบังคับเลือก": "Required choice",
        "วิชาเอกบังคับ": "Major required courses",
        "วิชาเอกเลือก": "Major elective courses",
        "วิชาศึกษาทั่วไป": "General education",
        "general education": "General education",
        "วิชาเฉพาะ": "Specialized courses",
        "วิชาเฉพาะด้าน": "Major-specific courses",
        "วิชาแกน": "Core courses",
        "วิชาบังคับ": "Required courses",
        "วิชาเลือก": "Elective courses",
        "วิชาเอก": "Major courses",
        "วิชาโท": "Minor courses",
        "วิชาเลือกเสรี": "Free electives",
        "free electives": "Free electives",
        "วิทยานิพนธ์": "Thesis",
        "หมวดความเท่าทันโลกและสังคม": "Global awareness and social literacy",
        "หมวดสุนทรียะและทักษะการสื่อสาร": "Aesthetics and communication skills",
        "หมวดคณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี": "Mathematics, science and technology",
        "หมวดสุขภาวะและทักษะแห่งอนาคต": "Well-being and future skills",
        "หมวดการบริการสังคมและการเรียนรู้จากการปฏิบัติ": "Social services and experiential learning",
    }
    for thai, english in translations.items():
        if thai in normalized:
            return english
    return label


def registrar_course_category(heading: str, inherited: str) -> str:
    normalized = heading.casefold()
    if ("บังคับเลือก" in normalized
            or re.search(r"(?:เลือก|choose|select)\s*(?:(?:ศึกษา|เรียน)\s*)?(?:จำนวน\s*)?\d+\s*(?:วิชา|courses?)?", normalized)
            or re.search(r"\b(?:choose|select)\s+\d+\b", normalized)):
        return "choice"
    if "วิชาเลือกเสรี" in normalized or re.search(r"\bfree electives?\b", normalized):
        return "elective"
    if "วิชาเลือก" in normalized or re.search(r"\belective\b", normalized):
        return "elective"
    if ("บังคับ" in normalized or "ต้องเรียน" in normalized or "ต้องศึกษา" in normalized
            or re.search(r"\b(?:required|compulsory|mandatory|core)\b", normalized)):
        return "required"
    if ("วิชาแกน" in normalized or "วิชาพื้นฐาน" in normalized
            or "วิชาชีพ" in normalized or "วิชาเฉพาะด้าน" in normalized
            or "วิชาบังคับภาษา" in normalized):
        return "required"
    if re.match(r"^\s*1(?:\.\d+)*\b", normalized) and "หมวด" in normalized:
        return "choice"
    if ("วิชาเฉพาะ" in normalized or "วิชาศึกษาทั่วไป" in normalized
            or "วิชาเอก" in normalized or "วิชาโท" in normalized):
        return "listed"
    if re.search(r"\bpart\s*2\b", normalized) and "select" in normalized:
        return "elective"
    return inherited


def split_registrar_course_title(value: str) -> tuple[str | None, str | None]:
    title = clean_title(value)
    english = re.search(r"(?<!^)(?P<english>[A-Z][A-Z0-9 ,/&'().:–—-]{2,})$", title)
    if english and re.search(r"[\u0e00-\u0e7f]", title[:english.start()]):
        name_th = clean_title(title[:english.start()]) or None
        name_en = clean_title(english.group("english")) or None
        return name_th, name_en
    if re.search(r"[\u0e00-\u0e7f]", title):
        return title or None, None
    return None, title or None


def parse_registrar_course_tables(source_root: Path, source_document: str) -> list[dict[str, Any]]:
    """Read coded curriculum rows and their group/credit cells from Registrar HTML."""
    path = source_root.joinpath(*source_document.split("/"))
    if not path.is_file():
        return []
    parser = HTMLTableRowsParser()
    parser.feed(path.read_text(encoding="utf-8", errors="ignore"))

    entries: dict[str, dict[str, Any]] = {}
    current_group: str | None = None
    current_category = "listed"
    group_credit_targets: dict[str, int | float] = {}
    major_heading = REGISTRAR_TRACK_HEADINGS.get(source_document)
    for row in parser.rows:
        cells = [normalize_text(cell) for cell in row if normalize_text(cell)]
        if not cells:
            continue
        is_course_offering = source_document in HTML_COURSE_TABLE_DOCUMENTS
        if is_course_offering and "course code" in " ".join(cells).casefold():
            continue
        code_matches = list(COURSE_CODE_RE.finditer(cells[0]))
        # Notes can mention several codes and a group credit target. They are
        # not course-table rows, even if the first cell contains a course code.
        if len(code_matches) != 1 or not COURSE_CODE_RE.fullmatch(cells[0]):
            code_matches = []
        if not code_matches:
            label = " ".join(cells)
            if COURSE_CODE_RE.search(label):
                continue
            if label.casefold() in {"รหัสวิชา รายวิชา หน่วยกิต", "course code course credits"}:
                continue
            if len(label) > 180:
                continue
            target_match = COURSE_CREDIT_RE.search(label) or GROUP_CREDIT_RE.search(label)
            target_credits: int | float | None = None
            if target_match:
                target_value = float(target_match.group("credits"))
                target_credits = int(target_value) if target_value.is_integer() else target_value
            cleaned_heading = re.sub(
                r"\s+\d{1,3}\s*(?:หน่วยกิต|credits?\b).*$", "", label, flags=re.I
            ).strip()
            if not cleaned_heading or re.search(r"\b(?:total|รวม)\b", cleaned_heading, re.I):
                continue
            if "สาขาวิชาเอก" in cleaned_heading or "วิชาเอก" in cleaned_heading:
                detected_major = major_heading_for_line(cleaned_heading)
                if detected_major:
                    major_heading = detected_major
            current_group = clean_title(cleaned_heading) or current_group
            current_category = registrar_course_category(cleaned_heading, current_category)
            if current_group and target_credits is not None:
                group_credit_targets[current_group] = target_credits
            continue

        title_value = (
            cells[1] if is_course_offering and len(cells) > 1
            else " ".join(cells[1:-1]) if len(cells) > 2
            else (cells[1] if len(cells) > 1 else "")
        )
        if not title_value:
            continue
        name_th, name_en = split_registrar_course_title(title_value)
        if not (name_th or name_en) or len(name_th or name_en or "") < 3:
            continue

        credits: int | float | None = None
        credit_cell = cells[-2] if is_course_offering and len(cells) > 2 else cells[-1]
        credit_match = COURSE_CREDIT_RE.search(credit_cell) or TEXT_CREDIT_RE.search(credit_cell)
        if credit_match:
            credit_value = float(credit_match.group("credits"))
            credits = int(credit_value) if credit_value.is_integer() else credit_value
        else:
            number = re.fullmatch(r"\s*((?:[0-9]|[12]\d|30)(?:\.\d+)?)\s*", credit_cell)
            if number:
                credit_value = float(number.group(1))
                credits = int(credit_value) if credit_value.is_integer() else credit_value

        for match in code_matches:
            code = re.sub(r"\s+", "", match.group("code")).upper()
            group_en = english_group_name(current_group) if current_group else None
            if group_en == current_group and current_group and not re.search(r"[A-Za-z]", group_en):
                group_en = None
            record = {
                "code": code,
                "nameTh": name_th,
                "nameEn": name_en,
                "credits": credits,
                "category": current_category,
                "groupTh": current_group,
                "groupEn": group_en,
                "majorHeading": major_heading,
                "page": 1,
            }
            existing = entries.get(code)
            rank = {"required": 4, "choice": 3, "elective": 2, "listed": 1}
            score = (rank[current_category], bool(credits), len(name_en or name_th or ""))
            existing_score = (
                rank[existing["category"]], bool(existing["credits"]),
                len(existing.get("nameEn") or existing.get("nameTh") or ""),
            ) if existing else None
            if existing is None or score > existing_score:
                entries[code] = record

    rows = list(entries.values())
    group_course_totals: dict[str, int | float] = {}
    for row in rows:
        group = row.get("groupTh")
        if group:
            group_course_totals[group] = group_course_totals.get(group, 0) + (row.get("credits") or 0)
    for row in rows:
        group = row.get("groupTh")
        target = group_credit_targets.get(group or "")
        if row["category"] != "listed" or target is None:
            continue
        listed_total = group_course_totals.get(group or "", 0)
        if listed_total == target:
            row["category"] = "required"
        elif listed_total > target:
            row["category"] = "choice"

    return sorted(rows, key=lambda item: (item["category"], item["code"]))


SIIT_SECTION_ALIASES = (
    ("business and supply chain analytics", "BA"),
    ("การวิเคราะห์ธุรกิจและโซ่อุปทาน", "BA"),
    ("civil engineering", "CE"),
    ("วิศวกรรมโยธา", "CE"),
    ("chemical engineering", "ChE"),
    ("วิศวกรรมเคมี", "ChE"),
    ("computer engineering", "CPE"),
    ("วิศวกรรมคอมพิวเตอร์", "CPE"),
    ("digital engineering", "DE"),
    ("วิศวกรรมดิจิทัล", "DE"),
    ("electrical engineering", "EE"),
    ("วิศวกรรมไฟฟ้า", "EE"),
    ("industrial engineering", "IE"),
    ("วิศวกรรมอุตสาหการ", "IE"),
    ("mechanical engineering", "ME"),
    ("วิศวกรรมเครื่องกล", "ME"),
)

MAJOR_HEADING_ALIASES = (
    ("finance", ("การเงิน",)),
    ("marketing", ("การตลาด",)),
    ("accounting", ("การบัญชี",)),
    ("management information systems", ("ระบบสารสนเทศเพื่อการจัดการ", "ระบบสารสนเทศ")),
    ("operations management", ("บริหารการปฏิบัติการ", "การปฏิบัติการ")),
    ("organization, entrepreneurship and human resource", ("การบริหารองค์การ", "การประกอบการ", "ทรัพยากรมนุษย์")),
    ("international business, logistics and transportation", ("ธุรกิจระหว่างประเทศ", "โลจิสติกส์", "การขนส่ง")),
    ("real estate", ("ธุรกิจอสังหาริมทรัพย์",)),
    ("library and information science", ("บรรณารักษศาสตร์และสารสนเทศศาสตร์",)),
    ("history", ("ประวัติศาสตร์",)),
    ("philosophy", ("ปรัชญา",)),
    ("linguistics", ("ภาษาศาสตร์",)),
    ("english literature", ("ภาษาและวรรณคดีอังกฤษ",)),
    ("spanish and latin american studies", ("สเปนและลาตินอเมริกันศึกษา",)),
    ("french", ("ภาษาฝรั่งเศส",)),
    ("german", ("ภาษาเยอรมัน",)),
    ("russian", ("ภาษารัสเซีย",)),
    ("chinese language and culture", ("ภาษาและวัฒนธรรมจีน",)),
    ("japanese", ("ภาษาญี่ปุ่น",)),
)

LIBERAL_ARTS_CORE_DOCUMENT = "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf"
LIBERAL_ARTS_COURSE_PAGES = (38, 82)
FASHION_TEXTILE_DOCUMENT = "Fine-Arts/Textile-and-Fashion-Design-Curriculum.pdf"
FASHION_TEXTILE_COURSE_PAGES = (15, 20)
POLITICAL_SCIENCE_THAI_DOCUMENT = "Political-Science/BPolSci-Thai-2566.pdf"
POLITICAL_SCIENCE_COURSE_PAGES = (11, 21)
SIIT_CATALOG_2026_DOCUMENT = "SIIT/SIIT-Undergraduate-Catalog-2026.pdf"
SIIT_MAJOR_CODES = ("BA", "CE", "ChE", "CPE", "DE", "EE", "IE", "ME")
SIIT_MAJOR_PAGE_RANGE = (24, 39)
SIIT_COURSE_PAGES = frozenset(range(25, 40, 2))
LAYOUT_PDF_NAMES = {
    "DDS-Thai-Course-Specification-2568.pdf",
    "DDS-Bilingual-Course-Details-2568.pdf",
}
SOURCE_COURSE_PAGE_RANGES = {
    "Sociology-and-Anthropology/BA-Soc-Res-2566-PLOs.pdf": (7, 14),
    "Engineering/TEP-Chemical-Engineering-Curriculum-2025.pdf": (7, 12),
    "Engineering/TEP-Civil-Engineering-Curriculum-2023.pdf": (8, 13),
    "Engineering/TEP-Electrical-Engineering-Curriculum-2025.pdf": (8, 13),
    "Engineering/TEP-Mechanical-Engineering-Curriculum-2023.pdf": (7, 12),
    "Engineering/TEPE-Chemical-Engineering-Management-2025.pdf": (9, 14),
    "Engineering/TEPE-Civil-Real-Estate-Development-2023.pdf": (10, 15),
    "Engineering/TEPE-Electrical-Data-Engineering-2023.pdf": (11, 16),
    "Interdisciplinary-Studies/SUMA-Curriculum-2569.pdf": (8, 12),
    "Interdisciplinary-Studies/SI-Lampang-Course-Plan-2023.pdf": (16, 48),
    "Allied-Health/BSc-Sports-Management-2567.pdf": (7, 11),
    "Allied-Health/BSc-Sports-Coaching-2567.pdf": (9, 14),
    "Public-Health/BSc-Innovative-Health-Promotion-2566-Full.pdf": (12, 17),
    "Public-Health/BSc-Community-Health-2566-Full.pdf": (12, 17),
    "Public-Health/BSc-Environmental-Health-2566-Full.pdf": (14, 19),
    "Public-Health/BSc-Occupational-Health-Safety-2566-Full.pdf": (13, 18),
    "Science-and-Technology/BSc-Computer-Networks-and-Cybersecurity-2568.pdf": (18, 56),
    "Science-and-Technology/BSc-Food-Science-Technology-2566.pdf": (16, 24),
    "Interdisciplinary-Studies/DSI-Data-Science-Innovation-2566.pdf": (12, 18),
    "Dentistry/DDS-Thai-Course-Specification-2568.pdf": (6, 52),
    "Dentistry/DDS-Bilingual-Course-Details-2568.pdf": (6, 55),
}
SOURCE_COURSE_PAGE_RANGES.update({
    document: tuple(review["pageRange"])
    for document, review in SOURCE_REVIEWS.items()
    if "pageRange" in review
})
COURSE_NAME_ONLY_TABLES = {
    "Official-Web-Source-Pages/College-of-Innovation-BMCI-English.html": "core-table",
    "Official-Web-Source-Pages/College-of-Innovation-BSI-English.html": "core-table",
    "Official-Web-Source-Pages/College-of-Innovation-dX-English.html": "after-summary",
}
HTML_COURSE_TABLE_DOCUMENTS = {
    "Official-Web-Source-Pages/OIA-UDDI-Course-Offering-2025.html",
}


def liberal_arts_major_prefix_map(pages: list[str]) -> dict[str, str]:
    """Align the 2566 Liberal Arts major index with the following course-code blocks."""
    headings = [
        heading
        for line in (pages[40].splitlines() if len(pages) > 40 else [])
        if (heading := major_heading_for_line(line))
        and re.match(r"^\s*2\.2\.\d+", normalize_text(line))
    ]
    prefixes: list[str] = []
    for page in pages[41:82]:  # PDF pages 42–82 contain the 11 major course blocks.
        for match in COURSE_CODE_RE.finditer(page):
            prefix_match = re.match(r"[A-Z]+", re.sub(r"\s+", "", match.group("code")).upper())
            if prefix_match and prefix_match.group(0) not in prefixes:
                prefixes.append(prefix_match.group(0))
    if len(headings) != len(prefixes):
        print(
            f"Warning: {LIBERAL_ARTS_CORE_DOCUMENT} has {len(headings)} numbered majors "
            f"but {len(prefixes)} course prefixes; only aligned sections will be assigned.",
            file=sys.stderr,
        )
    return dict(zip(prefixes, headings))


def siit_major_for_page(page_number: int) -> str | None:
    first_page, last_page = SIIT_MAJOR_PAGE_RANGE
    if not first_page <= page_number <= last_page:
        return None
    return SIIT_MAJOR_CODES[(page_number - first_page) // 2]


def political_science_major_for_code(code: str) -> str | None:
    match = re.match(r"^PO(\d{3})$", code)
    if not match:
        return None
    first_digit = int(match.group(1)[0])
    if first_digit <= 3:
        return "การเมืองการปกครอง"
    if first_digit <= 6:
        return "บริหารรัฐกิจ"
    return "การระหว่างประเทศ"


def normalize_siit_shared_courses(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Keep codes listed in every SIIT curriculum once as common courses."""
    majors_by_code: dict[str, set[str]] = {}
    for row in rows:
        heading = row.get("majorHeading")
        if heading:
            majors_by_code.setdefault(row["code"], set()).add(heading)

    by_key: dict[tuple[str, str | None], dict[str, Any]] = {}
    for row in rows:
        normalized = dict(row)
        headings = majors_by_code.get(row["code"], set())
        if headings == set(SIIT_MAJOR_CODES):
            normalized["majorHeading"] = None
        key = (normalized["code"], normalized.get("majorHeading"))
        existing = by_key.get(key)
        score = (
            bool(normalized.get("credits")),
            len(normalized.get("nameEn") or normalized.get("nameTh") or ""),
        )
        existing_score = (
            bool(existing.get("credits")),
            len(existing.get("nameEn") or existing.get("nameTh") or ""),
        ) if existing else None
        if existing is None or score > existing_score:
            by_key[key] = normalized
    return sorted(by_key.values(), key=lambda row: (row["page"], row["code"], row["category"]))


def extract_name_only_courses(source_root: Path, source_document: str) -> list[dict[str, Any]]:
    table_mode = COURSE_NAME_ONLY_TABLES.get(source_document)
    if not table_mode:
        return []
    path = source_root.joinpath(*source_document.split("/"))
    if not path.is_file():
        return []
    parser = HTMLTableRowsParser()
    parser.feed(path.read_text(encoding="utf-8", errors="ignore"))
    if table_mode == "core-table":
        start_index = next((
            index + 1 for index, row in enumerate(parser.rows)
            if len(row) > 1 and all(cell.casefold() == "core courses" for cell in row)
        ), None)
    else:
        start_index = next((
            index + 1 for index, row in enumerate(parser.rows)
            if row and row[0].casefold() == "total"
        ), None)
    if start_index is None:
        return []

    courses: list[dict[str, Any]] = []
    seen_names: set[str] = set()
    for row in parser.rows[start_index:]:
        for cell in row:
            name = clean_title(cell)
            key = compact(name)
            if (len(name) < 4 or not key or key in seen_names
                    or re.search(r"\b(?:credits?|total)\b", name, re.I)
                    or re.match(r"^module\s+\d+\s*:", name, re.I)):
                continue
            seen_names.add(key)
            courses.append({
                "code": None,
                "nameTh": name if re.search(r"[฀-๿]", name) else None,
                "nameEn": None if re.search(r"[฀-๿]", name) else name,
                "credits": None,
                "category": "required",
                "groupTh": None,
                "groupEn": "Core courses",
                "majorHeading": None,
                "page": 0,
            })
    return courses


def siit_sections_for_program(program: dict[str, Any], matcher: dict[str, Any]) -> list[str]:
    name = " ".join([program["nameTh"], program["nameEn"], *matcher.get("includes", [])]).casefold()
    sections: list[str] = []
    for needle, section in SIIT_SECTION_ALIASES:
        if needle.casefold() in name and section not in sections:
            sections.append(section)
    return sections


def compact(value: str) -> str:
    value = re.sub(r"\s+\d{1,3}\s*(?:หน่วยกิต|credits?\b).*$", "", value, flags=re.I)
    return re.sub(r"[^a-z0-9\u0e00-\u0e7f]+", "", value.casefold())


def program_matches_heading(program: dict[str, Any], heading: str) -> bool:
    heading_key = compact(heading).replace("ยูเรเซีย", "ยูเรเชีย")
    if len(heading_key) < 3:
        return False
    program_text = f"{program['nameTh']} {program['nameEn']}".casefold()
    program_key = compact(program_text).replace("ยูเรเซีย", "ยูเรเชีย")
    if heading_key in program_key or program_key and program_key in heading_key:
        return True
    for english, thai_aliases in MAJOR_HEADING_ALIASES:
        if english in program_text and any(compact(alias) in heading_key for alias in thai_aliases):
            return True
    return False


def apply_source_review(courses: list[dict[str, Any]], document: str) -> list[dict[str, Any]]:
    """Apply only the explicit, document-scoped corrections in the review log."""
    review = SOURCE_REVIEWS.get(document)
    if not review:
        return courses
    result: list[dict[str, Any]] = []
    seen: set[str] = set()
    for original in courses:
        row = dict(original)
        code = row.get("code") or ""
        if review.get("clearMajorHeadings"):
            row["majorHeading"] = None
        if review.get("defaultCategory"):
            row["category"] = review["defaultCategory"]
        for rule in review.get("rules", []):
            if "courseCodes" in rule and code not in rule["courseCodes"]:
                continue
            if "codePrefix" in rule and not code.startswith(rule["codePrefix"]):
                continue
            if "groupPrefix" in rule and not (row.get("groupTh") or "").startswith(rule["groupPrefix"]):
                continue
            if code in rule.get("excludeCourseCodes", []):
                continue
            if "pageRange" in rule and not rule["pageRange"][0] <= row["page"] <= rule["pageRange"][1]:
                continue
            for field in ("category", "groupTh", "groupEn"):
                if field in rule:
                    row[field] = rule[field]
        if code in review.get("creditOverrides", {}):
            row["credits"] = review["creditOverrides"][code]
        if review.get("deduplicateByCode") and code:
            if code in seen:
                continue
            seen.add(code)
        result.append(row)
    replacements = review.get("courseReplacements", [])
    replaced_codes = {row["code"] for row in replacements}
    if review.get("replaceAllCourses"):
        result = []
    if replaced_codes:
        result = [row for row in result if row["code"] not in replaced_codes] + replacements
    excluded_codes = set(review.get("excludeCourseCodes", []))
    if excluded_codes:
        result = [row for row in result if row["code"] not in excluded_codes]
    return result


BE_CURRICULUM_2023_DOCUMENT = "Official-Web-Source-Pages/Economics-International-Curriculum-2023-Full.html"


def parse_be_curriculum_rows(rows: list[list[str]]) -> list[dict[str, Any]]:
    """Use only the full catalog's code/title/own-credit cells, not its study-plan mentions."""
    entries: dict[str, dict[str, Any]] = {}
    for cells in rows:
        if len(cells) != 3:
            continue
        code = re.sub(r"\s+", "", normalize_text(cells[0])).upper()
        if not COURSE_CODE_RE.fullmatch(code) or "Category:" not in cells[1]:
            continue
        title, label = normalize_text(cells[1]).split("Category:", 1)
        label = re.split(r"Course Description:|Prerequisite", label)[0].strip()
        credit_match = COURSE_CREDIT_RE.fullmatch(normalize_text(cells[2]))
        if not credit_match:
            raise ValueError(f"Unreviewed B.E. credit cell: {code}: {cells[2]}")
        credit = float(credit_match.group("credits"))
        category = "elective"
        if label.startswith("Compulsory Course for"):
            category = "required"
        elif label.startswith(("Compulsory Elective", "Required Course for", "Capstone Project")):
            category = "choice"
        entries[code] = {
            "code": code, "nameTh": None, "nameEn": title.strip(),
            "credits": int(credit) if credit.is_integer() else credit,
            "category": category, "groupTh": None, "groupEn": label,
            "majorHeading": None, "page": 1,
        }
    return list(entries.values())


def parse_source(source_root: Path, source_document: str, cache: dict[str, list[dict[str, Any]]]) -> list[dict[str, Any]]:
    normalized = source_document.replace("\\", "/")
    review_sha = SOURCE_REVIEWS.get(normalized, {}).get("sha256")
    if review_sha and normalized not in VALIDATED_SOURCE_REVIEW_DOCUMENTS:
        actual_sha = hashlib.sha256((source_root / normalized).read_bytes()).hexdigest()
        if actual_sha != review_sha:
            raise ValueError(f"Source changed; review the scoped corrections before regenerating: {normalized}")
        for evidence in SOURCE_REVIEWS[normalized].get("additionalEvidenceDocuments", []):
            evidence_document = evidence["sourceDocument"]
            evidence_sha = hashlib.sha256((source_root / evidence_document).read_bytes()).hexdigest()
            if evidence_sha != evidence["sha256"]:
                raise ValueError(f"Evidence source changed; review the scoped corrections before regenerating: {evidence_document}")
        VALIDATED_SOURCE_REVIEW_DOCUMENTS.add(normalized)
    if (normalized not in cache and review_sha
            and SOURCE_REVIEWS[normalized].get("replaceAllCourses")
            and SOURCE_REVIEWS[normalized].get("courseReplacements")):
        # A complete reviewed replacement discards every parser result.
        # Validate the source and supporting hashes above, then reuse those
        # exact reviewed cells without re-extracting the discarded PDF text.
        cache[normalized] = apply_source_review([], normalized)
    if normalized not in cache:
        path = source_root.joinpath(*normalized.split("/"))
        if not path.is_file():
            cache[normalized] = []
        else:
            try:
                if normalized == BE_CURRICULUM_2023_DOCUMENT:
                    parser = HTMLTableRowsParser()
                    parser.feed(path.read_text(encoding="utf-8"))
                    courses = parse_be_curriculum_rows(parser.rows)
                else:
                    courses = (
                    parse_registrar_course_tables(source_root, normalized)
                    if normalized.startswith("Official-Web-Source-Pages/Registrar-")
                    or normalized in HTML_COURSE_TABLE_DOCUMENTS
                    else parse_course_pages(read_pages(path), normalized)
                    )
                if normalized == SOCIAL_RESEARCH_DOCUMENT:
                    # These pages enumerate the actual pools. Continued pages
                    # must not lose their type when the heading is on p.10.
                    for row in courses:
                        if row["code"] in SOCIAL_RESEARCH_REQUIRED_CODES:
                            row["category"] = "required"
                        elif row["code"] in SOCIAL_RESEARCH_CHOICE_CODES:
                            row.update(category="choice", groupTh="วิชาบังคับเลือก", groupEn="Required electives")
                        elif 10 <= row["page"] <= 14:
                            row.update(category="elective", groupTh="วิชาเลือกในคณะ", groupEn="Faculty electives")
                elif normalized == SOCIAL_POLICY_INTERNATIONAL_DOCUMENT:
                    courses_by_code = {row["code"]: row for row in courses if row.get("code")}
                    missing_codes = set(SOCIAL_POLICY_INTERNATIONAL_COURSE_GROUPS) - set(courses_by_code)
                    if missing_codes:
                        print(
                            f"Warning: {normalized} is missing listed curriculum codes: "
                            f"{', '.join(sorted(missing_codes))}",
                            file=sys.stderr,
                        )
                    courses = []
                    for code, (category, group_th, group_en) in SOCIAL_POLICY_INTERNATIONAL_COURSE_GROUPS.items():
                        row = courses_by_code.get(code)
                        if not row:
                            continue
                        courses.append({
                            **row,
                            "credits": 3,
                            "category": category,
                            "groupTh": group_th,
                            "groupEn": group_en,
                            "majorHeading": None,
                        })
                elif normalized == BUSINESS_COMMUNICATION_SIP_DOCUMENT:
                    courses_by_code = {row["code"]: row for row in courses if row.get("code")}
                    missing_codes = set(BUSINESS_COMMUNICATION_SIP_COURSE_GROUPS) - set(courses_by_code)
                    if missing_codes:
                        print(
                            f"Warning: {normalized} is missing listed curriculum codes: "
                            f"{', '.join(sorted(missing_codes))}",
                            file=sys.stderr,
                        )
                    courses = []
                    for code, (category, group_th, group_en, major_heading) in BUSINESS_COMMUNICATION_SIP_COURSE_GROUPS.items():
                        row = courses_by_code.get(code)
                        if not row:
                            continue
                        courses.append({
                            **row,
                            "nameEn": BUSINESS_COMMUNICATION_SIP_COURSE_NAME_OVERRIDES.get(code, row.get("nameEn")),
                            "category": category,
                            "groupTh": group_th,
                            "groupEn": group_en,
                            "majorHeading": major_heading,
                        })
                courses.extend(extract_name_only_courses(source_root, normalized))
                cache[normalized] = apply_source_review(courses, normalized)
            except Exception as error:  # Preserve the run and report each unreadable source.
                print(f"Skipped unreadable source {normalized}: {error}", file=sys.stderr)
                cache[normalized] = []
    if SOURCE_REVIEWS.get(normalized, {}).get("preserveExistingRows"):
        cache[normalized] = apply_source_review(cache[normalized], normalized)
    repair = CREDIT_REPAIRS.get(normalized)
    if repair:
        if normalized not in VALIDATED_CREDIT_REPAIR_DOCUMENTS:
            actual_sha = hashlib.sha256((source_root / normalized).read_bytes()).hexdigest()
            if actual_sha != repair["sha256"]:
                raise ValueError(f"Source changed; review credit repairs before regenerating: {normalized}")
            VALIDATED_CREDIT_REPAIR_DOCUMENTS.add(normalized)
        values = {(r["code"], r["page"]): r["credits"] for r in repair["repairs"]}
        for row in cache[normalized]:
            key = (row.get("code"), row.get("page"))
            if row.get("credits") is None and key in values:
                row["credits"] = values[key]
    return cache[normalized]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_root", nargs="?", default="E:/Chukite/TU Faculty")
    parser.add_argument("output", nargs="?", default=str(OUTPUT_PATH))
    parser.add_argument("--reviewed-only", action="store_true",
                        help="Refresh reviewed documents and preserve other existing course rows.")
    args = parser.parse_args()

    source_root = Path(args.source_root)
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    matchers = read_matchers()
    pathways = read_pathways()
    cache: dict[str, list[dict[str, Any]]] = {}
    if args.reviewed_only:
        existing = json.loads(OUTPUT_PATH.read_text(encoding="utf-8"))
        reviewed = {name for name, review in SOURCE_REVIEWS.items()
                    if not review.get("preserveExistingRows")} | {SOCIAL_RESEARCH_DOCUMENT}
        cache.update({document: source["courses"] for document, source in existing["documents"].items()
                      if document not in reviewed})
    program_matchers = {program["id"]: find_matcher(program, matchers) for program in catalog["programs"]}

    document_use_counts: dict[str, int] = {}
    for program in catalog["programs"]:
        matcher = program_matchers[program["id"]]
        for document in course_source_documents(program, matcher):
            if document.casefold().endswith((".pdf", ".html")):
                document_use_counts[document] = document_use_counts.get(document, 0) + 1

    program_catalogs: dict[str, dict[str, Any]] = {}
    programs_with_courses = 0
    for program in catalog["programs"]:
        matcher = program_matchers[program["id"]]
        source_documents = [
            document for document in course_source_documents(program, matcher)
            if document.casefold().endswith((".pdf", ".html"))
        ]
        if not source_documents:
            continue
        rows: list[dict[str, Any]] = []
        for source_document in source_documents:
            rows.extend(
                {**row, "_sourceDocument": source_document}
                for row in parse_source(source_root, source_document, cache)
            )
        reused_documents = {
            document for document in source_documents if document_use_counts.get(document, 1) > 1
        }
        matching_headings = sorted({
            row["majorHeading"] for row in rows
            if row.get("_sourceDocument") in reused_documents
            and row.get("majorHeading")
            and program_matches_heading(program, row["majorHeading"])
        })
        if program["facultyId"] == "siit" and reused_documents:
            matching_headings = siit_sections_for_program(program, matcher or {})
        if program["id"] in PROGRAM_ALLOWED_MAJOR_HEADINGS:
            matching_headings = PROGRAM_ALLOWED_MAJOR_HEADINGS[program["id"]]
        available_rows = rows
        if matching_headings:
            headings = set(matching_headings)
            available_rows = [
                row for row in rows
                if row.get("_sourceDocument") not in reused_documents
                or not row.get("majorHeading")
                or row["majorHeading"] in headings
            ]
        if available_rows:
            programs_with_courses += 1
        reference: dict[str, Any] = {"sourceDocument": source_documents[0]}
        if len(source_documents) > 1:
            reference["sourceDocuments"] = source_documents
        if matching_headings:
            reference["majorHeadings"] = matching_headings
        shared_course_codes = PROGRAM_SHARED_COURSE_CODES.get(program["id"])
        if shared_course_codes:
            reference["courseCodes"] = shared_course_codes
        program_catalogs[program["id"]] = reference

    pathway_catalogs: dict[str, dict[str, Any]] = {}
    for pathway in pathways:
        parse_source(source_root, pathway["sourceDocument"], cache)
        pathway_catalogs[pathway["id"]] = {
            "sourceDocument": pathway["sourceDocument"],
        }

    referenced_documents = {
        document
        for reference in [*program_catalogs.values(), *pathway_catalogs.values()]
        for document in reference.get("sourceDocuments", [reference["sourceDocument"]])
    }
    source_documents = {
        document: {
            "sourceDocument": document,
            "courses": rows,
            **({"sourceKind": "course-offering"} if document in HTML_COURSE_TABLE_DOCUMENTS else {}),
        }
        for document, rows in sorted(cache.items()) if document in referenced_documents
    }
    total_course_entries = sum(len(source["courses"]) for source in source_documents.values())

    output = Path(args.output)
    output.parent.mkdir(parents=True, exist_ok=True)
    result = {
        "provenance": {
            "inventory": "TU-Faculty-Major-Inventory.csv",
            "sourceDirectory": str(source_root),
            "note": "Course titles and codes are extracted from mapped official curriculum PDFs and saved official HTML pages. Scoped reviews distinguish fixed requirements, alternative pools and listed options. A sourced course list does not certify every graduation condition or approved outside-course option.",
            "programsWithCourses": programs_with_courses,
            "programsWithSourceDocuments": len(program_catalogs),
            "pathwaysWithCourses": sum(bool(source_documents.get(item["sourceDocument"], {}).get("courses")) for item in pathway_catalogs.values()),
            "uniqueSourceDocuments": len(source_documents),
            "uniqueCourseEntries": total_course_entries,
        },
        "documents": source_documents,
        "programs": program_catalogs,
        "pathways": pathway_catalogs,
    }
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Generated course lists for {programs_with_courses}/{len(program_catalogs)} sourced programs "
        f"and {result['provenance']['pathwaysWithCourses']}/{len(pathway_catalogs)} pathways "
        f"from {len(source_documents)} source documents ({total_course_entries} unique course entries) at {output}"
    )


if __name__ == "__main__":
    main()

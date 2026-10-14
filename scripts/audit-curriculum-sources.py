"""Check every effective Study Report row against the recorded official sources.

Text presence and nearby numbers are extraction checks, not certification of
eligibility. No program is marked fully verified by this script. Exact course
rules, cohorts, grades and exclusions need field-specific review.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
import runpy
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

import pymupdf
from bs4 import BeautifulSoup
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "node_modules/.cache/curriculum-audit"
MARKS = str.maketrans({"\uf701": "ิ", "\uf703": "ึ", "\uf704": "ื", "\uf705": "่", "\uf706": "้", "\uf709": "์", "\uf70a": "่", "\uf70b": "้", "\uf70e": "์", "\uf710": "ั", "\uf712": "็", "\uf713": "่", "\uf714": "้"})


def read_json(path, default=None):
    return json.loads(path.read_text(encoding="utf-8")) if path.is_file() else default


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def compact(value):
    return re.sub(r"[^a-z0-9ก-๿]", "", unicodedata.normalize("NFKC", (value or "").translate(MARKS)).casefold())


def year_number(value):
    if not value or not str(value).isdigit():
        return None
    number = int(value)
    return number - 543 if number > 2400 else number


def review_child_credit_targets(groups):
    """Distinguish explicitly authored child minimums from complete splits."""
    mismatches, minimums = [], []
    for parent in groups:
        children = [g for g in groups if g.get("parentId") == parent["id"]]
        target = parent.get("requiredCredits")
        if target is None or not children or any(g.get("requiredCredits") is None for g in children):
            continue
        child_sum = sum(g["requiredCredits"] for g in children)
        details = {"parentId": parent["id"], "parentCredits": target, "childCredits": child_sum}
        if parent.get("childCreditsAreMinimums") and child_sum <= target:
            minimums.append(details)
        elif child_sum != target:
            mismatches.append(details)
    return mismatches, minimums


def html_course_rows(soup):
    rows = defaultdict(list)
    for tr in soup.find_all("tr"):
        cells = [c.get_text(" ", strip=True) for c in tr.find_all(["td", "th"], recursive=False)]
        if len(cells) >= 3 and re.fullmatch(r"[A-Z]{2,6}\s*\d{3,4}[A-Z]?", cells[0]):
            credit = re.fullmatch(r"\d+(?:\.\d+)?", cells[-1])
            if credit:
                rows[compact(cells[0])].append({"credits": float(cells[-1]), "title": " ".join(cells[1:-1])})
    return dict(rows)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--effective", type=Path, required=True)
    parser.add_argument("--source-root", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    effective = read_json(args.effective)
    raw = read_json(ROOT / "src/data/curriculum-courses.json")
    source_reviews = read_json(ROOT / "scripts/curriculum-source-reviews.json")["documents"]
    credit_repairs = read_json(ROOT / "scripts/curriculum-credit-repairs.json", {"documents": {}})["documents"]
    reviews = read_json(args.output / "reviews.json", {"programs": {}})
    research = read_json(args.output / "research-sources.json", [])
    candidates = read_json(args.output / "registrar-candidates.json", [])
    pdf_table_cache = read_json(CACHE / "pdf-table-rows.json", {})
    pdf_table_version = runpy.run_path(str(ROOT / "scripts/extract-bilingual-curriculum-table.py"))["EXTRACTION_VERSION"]
    english_table_version = runpy.run_path(str(ROOT / "scripts/extract-english-curriculum-table.py"))["EXTRACTION_VERSION"]
    candidate_by_program = {r["id"]: r for r in candidates}
    urls = defaultdict(set)
    manifest_path = args.source_root / "TU-Document-Manifest.csv"
    if manifest_path.is_file():
        with manifest_path.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                name = (row.get("local_path") or "").replace("\\", "/")
                prefix = args.source_root.as_posix().rstrip("/") + "/"
                if name.casefold().startswith(prefix.casefold()):
                    name = name[len(prefix):]
                if row.get("official_source_url"):
                    urls[name].add(row["official_source_url"])
    for r in research:
        if r.get("sourceDocument") and r.get("url"):
            urls[r["sourceDocument"]].add(r["url"])
    for name, review in source_reviews.items():
        if review.get("officialUrl"):
            urls[name].add(review["officialUrl"])

    documents = set(raw["documents"]) | set(source_reviews)
    for review in source_reviews.values():
        for evidence in review.get("additionalEvidenceDocuments", []):
            documents.add(evidence["sourceDocument"])
            if evidence.get("url"):
                urls[evidence["sourceDocument"]].add(evidence["url"])
        for evidence in review.get("nameEvidence", []) + review.get("creditEvidence", []):
            if evidence.get("sourceDocument"):
                documents.add(evidence["sourceDocument"])
    for p in effective["programs"]:
        if p.get("sourceDocument"):
            documents.add(p["sourceDocument"])
            if p.get("sourceUrl"):
                urls[p["sourceDocument"]].add(p["sourceUrl"])
        for name in reviews["programs"].get(p["id"], {}).get("evidenceDocuments", []):
            documents.add(name)
    documents |= {r["sourceDocument"] for r in research if r.get("sourceDocument")}
    # Reuse extracted text only when the hash of the local source still matches.
    extracted = read_json(CACHE / "pdf-text.json", {}) | read_json(CACHE / "html-text.json", {})
    texts, ledger, readers = {}, {}, {}
    for name in sorted(documents):
        path = args.source_root / name
        source = {"document": name, "urls": sorted(urls[name]), "available": path.is_file()}
        if not path.suffix:
            source["kind"] = "virtual-collection"
        if not path.is_file():
            ledger[name] = source
            continue
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        source["sha256"] = sha
        source["kind"] = "pdf" if path.suffix.casefold() == ".pdf" else "html"
        cached = extracted.get(name, {})
        if source["kind"] == "pdf":
            if cached.get("sha256") == sha:
                pages = cached["pages"]
            else:
                with pymupdf.open(path) as pdf:
                    pages = [p.get_text(sort=True) for p in pdf]
            course_rows = {}
        else:
            soup = BeautifulSoup(path.read_text(encoding="utf-8", errors="replace"), "html.parser")
            course_rows = html_course_rows(soup)
            for t in soup(["script", "style", "nav", "footer", "header"]):
                t.decompose()
            pages = [soup.get_text(" ", strip=True)]
        source["pages"] = len(pages)
        source["tableCourseRows"] = sum(map(len, course_rows.values()))
        source["curriculumYearEvidence"] = []
        source["degreeTotalEvidence"] = []
        year_pattern = re.compile(r"(?:หลักสูตร(?:ฉบับ)?(?:ปรับปรุง|ใหม่)|ฉบับปรับปรุง|revised\s+curriculum|curriculum\s+revised)[^\n]{0,70}?(25\d{2}|20\d{2})", re.I)
        total_pattern = re.compile(r"(?:จำนวนหน่วยกิตรวมตลอดหลักสูตร|จ\s*านวนหน่วยกิตรวมตลอดหลักสูตร|total\s+credit\s+requirement)[\s\S]{0,70}?(\d{3})\s*(?:หน่วยกิต|credits?)", re.I)
        for page_number, page_text in enumerate(pages[:40], 1):
            normalized_text = unicodedata.normalize("NFKC", page_text.translate(MARKS))
            if page_number <= 4:
                for match in year_pattern.finditer(normalized_text):
                    source["curriculumYearEvidence"].append({"year": match[1], "page": page_number, "excerpt": match[0]})
            for match in total_pattern.finditer(normalized_text):
                source["degreeTotalEvidence"].append({"credits": int(match[1]), "page": page_number, "excerpt": match[0]})
        source["fieldReview"] = source_reviews.get(name)
        expected_review_hash = (source["fieldReview"] or {}).get("sha256")
        if expected_review_hash:
            source["fieldReviewHashMatches"] = expected_review_hash == sha
        texts[name] = {"pages": pages, "rows": course_rows, "norm": [compact(p) for p in pages]}
        ledger[name] = source
    write_json(args.output / "source-ledger.json", list(ledger.values()))

    # These are omission-review leads, including prerequisite references and
    # courses intentionally outside a scoped list. They are never auto-added.
    code_candidates = []
    code_pattern = re.compile(r"(?<![A-Z0-9])([A-Z]{2,6})\s*(\d{3,4})(?!\d)")
    for name, document in raw["documents"].items():
        known = {c["code"] for c in document["courses"] if c.get("code")}
        known.update(source_reviews.get(name, {}).get("excludeCourseCodes", []))
        seen_codes = defaultdict(set)
        scoped_pages = source_reviews.get(name, {}).get("pageRange")
        for page_number, page_text in enumerate(texts.get(name, {}).get("pages", []), 1):
            if scoped_pages and not scoped_pages[0] <= page_number <= scoped_pages[1]:
                continue
            for match in code_pattern.finditer(page_text):
                code = match[1] + match[2]
                if code not in known:
                    seen_codes[code].add(page_number)
        code_candidates.extend({"document": name, "code": code, "pages": sorted(pages),
            "status": "unreviewed source mention; may be a prerequisite, other-major course, exclusion or omitted course"}
            for code,pages in sorted(seen_codes.items()))
    write_json(args.output / "source-code-candidates.json", code_candidates)

    def source_page(name, page, c):
        source = texts.get(name)
        if source is None:
            return "", ""
        index = max(page - 1, 0)
        if index >= len(source["pages"]):
            return "", ""
        text = source["pages"][index]
        normalized = source["norm"][index]
        # A second PDF engine recovers the English/numeric glyphs missing from
        # MuPDF in several official files. Keep this separate from corrections.
        if ledger[name]["kind"] == "pdf" and any(c.get(k) and compact(c[k]) not in normalized for k in ("code", "nameTh", "nameEn")):
            try:
                if name not in readers:
                    readers[name] = PdfReader(args.source_root / name)
                alternate = readers[name].pages[index].extract_text() or ""
                text += "\n" + alternate
                normalized += compact(alternate)
            except Exception:
                pass
        return text, normalized

    stats = Counter()
    program_results = []
    evidence_count = 0
    evidence_path = args.output / "course-evidence.jsonl"
    with evidence_path.open("w", encoding="utf-8", newline="\n") as evidence_file:
        for p in effective["programs"]:
            scopes = [(None, p)] + [(r["id"], r) for r in p.get("pathways", [])]
            scope_results = []
            manual = reviews["programs"].get(p["id"], {})
            candidate_records = candidate_by_program.get(p["id"], {}).get("candidates", [])
            for pathway_id, scope in scopes:
                rows = scope.get("courseList", {}).get("courses", [])
                counts = Counter()
                by_code = defaultdict(list)
                for number, c in enumerate(rows, 1):
                    evidence_count += 1
                    name = c.get("sourceDocument") or scope.get("courseList", {}).get("sourceDocument") or p.get("sourceDocument")
                    text, normalized = source_page(name, c.get("page", 1), c)
                    checks = {}
                    for field in ("code", "nameTh", "nameEn"):
                        value = c.get(field)
                        checks[field] = "absent-in-app" if not value else "text-present" if compact(value) in normalized else "text-not-found"
                    review_hash_matches = ledger.get(name, {}).get("fieldReviewHashMatches") is not False
                    replacement = next((r for r in source_reviews.get(name, {}).get("courseReplacements", [])
                        if r["code"] == c.get("code") and r["page"] == c.get("page")), None)
                    if not review_hash_matches:
                        replacement = None
                    if replacement and checks["code"] == "text-not-found":
                        checks["code"] = "reviewed-code-replacement; see-source-review"
                    # A scanned amendment can have no extractable title text.
                    # Accept only explicit, exact field evidence tied to its
                    # own code/page and a matching SHA, never any replacement.
                    if ledger.get(name, {}).get("fieldReviewHashMatches") is True:
                        for evidence in source_reviews.get(name, {}).get("nameEvidence", []):
                            if evidence["code"] != c.get("code") or evidence.get("rowPage", evidence["page"]) != c.get("page"):
                                continue
                            evidence_name = evidence.get("sourceDocument", name)
                            if not evidence.get("sha256") or evidence["sha256"] != ledger.get(evidence_name, {}).get("sha256"):
                                continue
                            for field in ("nameTh", "nameEn"):
                                if c.get(field) and evidence.get(field) == c[field]:
                                    checks[field] = "reviewed-course-title; see-source-review"
                    credit = c.get("credits")
                    source_rows = texts.get(name, {}).get("rows", {}).get(compact(c.get("code")), [])
                    pdf_record = pdf_table_cache.get(name, {})
                    own_pdf_rows = []
                    if (pdf_record.get("sha256") == ledger.get(name, {}).get("sha256")
                            and pdf_record.get("extractionVersion") == pdf_table_version):
                        own_pdf_rows = [r for r in pdf_record.get("pages", {}).get(str(c.get("page")), [])
                                        if r["code"] == c.get("code")]
                    if (pdf_record.get("sha256") == ledger.get(name, {}).get("sha256")
                            and pdf_record.get("englishExtractionVersion") == english_table_version):
                        own_pdf_rows += [r for r in pdf_record.get("englishPages", {}).get(str(c.get("page")), [])
                                         if r["code"] == c.get("code")]
                    own_pdf_credits = {r["credits"] for r in own_pdf_rows}
                    if credit is None:
                        checks["credits"] = "absent-in-app"
                    elif source_rows:
                        checks["credits"] = "table-cell-match" if any(r["credits"] == credit for r in source_rows) else "table-cell-mismatch"
                    elif len(own_pdf_credits) == 1:
                        checks["credits"] = "own-pdf-row-match" if credit in own_pdf_credits else "own-pdf-row-mismatch"
                    else:
                        # A proximity check deliberately does not certify the
                        # association of a PDF number with a course row.
                        code = c.get("code") or ""
                        parts = re.fullmatch(r"([A-Z]+)(\d+)([A-Z]?)", code)
                        windows = []
                        if parts:
                            pattern = re.escape(parts[1]) + r"\s*" + re.escape(parts[2]) + re.escape(parts[3]) + r"(?!\d)"
                            windows = [text[max(0,m.start()-230):m.end()+180] for m in re.finditer(pattern, text)]
                        numeric = re.compile(r"(?<![\d.])" + re.escape(f"{credit:g}") + r"(?![\d.])\s*(?:\(|credits?\b|หน่วยกิต)", re.I)
                        checks["credits"] = "nearby-number-present" if any(numeric.search(w) for w in windows) else "needs-row-review"
                    repair = credit_repairs.get(name, {})
                    if repair.get("sha256") == ledger.get(name, {}).get("sha256") and any(
                        r["code"] == c.get("code") and r["page"] == c.get("page") and r["credits"] == credit
                        for r in repair.get("repairs", [])
                    ):
                        checks["credits"] = "pdf-table-cell-match"
                    if replacement and replacement.get("credits") == credit and credit is not None:
                        checks["credits"] = "reviewed-source-value; see-source-review"
                    review = source_reviews.get(name, {})
                    if review_hash_matches and credit is not None and any(
                        e["code"] == c.get("code") and e["credits"] == credit
                        for e in review.get("creditEvidence", [])
                    ):
                        checks["credits"] = "reviewed-course-credit; see-source-review"
                    checks["category"] = "field-reviewed" if name in manual.get("categoryDocuments", []) else "not-field-reviewed"
                    if manual.get("fixedCompulsoryListReviewed"):
                        checks["category"] = "fixed-compulsory-list-reviewed; other-pools-unconfirmed"
                    flags = []
                    if not review_hash_matches:
                        checks["category"] = "source-changed-since-field-review"
                        flags.append("source:changed-since-field-review")
                    for field in ("code", "nameTh", "nameEn", "credits"):
                        if checks[field] in ("text-not-found", "absent-in-app", "table-cell-mismatch", "own-pdf-row-mismatch", "needs-row-review"):
                            if field in ("nameTh", "nameEn") and checks[field] == "absent-in-app":
                                continue
                            flags.append(field + ":" + checks[field])
                    if c.get("code"):
                        by_code[c["code"]].append(c)
                    registry_comparison = []
                    for candidate in candidate_records[:3]:
                        if candidate.get("score", 0) < .7:
                            continue
                        document = "Official-Web-Source-Pages/Registrar-Audit-" + candidate["programId"] + ".html"
                        variants = texts.get(document, {}).get("rows", {}).get(compact(c.get("code")), [])
                        if variants:
                            registry_comparison.append({"document": document, "candidateScore": candidate["score"],
                                "matchNotApproved": True, "year": candidate["cells"][1],
                                "credits": sorted({r["credits"] for r in variants}),
                                "appCreditAgrees": credit is not None and any(r["credits"] == credit for r in variants)})
                    row = {"programId": p["id"], "pathwayId": pathway_id, "row": number, "code": c.get("code"),
                        "credits": credit, "category": c.get("category"), "document": name, "page": c.get("page"),
                        "checks": checks, "flags": flags, "fullyVerified": False}
                    if registry_comparison:
                        row["registrarCandidates"] = registry_comparison
                    if own_pdf_rows:
                        row["ownPdfCreditRows"] = [{"credits": r["credits"], "page": r["page"], "boxes": r["evidence"]}
                                                   for r in own_pdf_rows]
                    evidence_file.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
                    counts.update(flags)
                    if not flags:
                        counts["no-text-extraction-flags"] += 1
                    stats.update(flags)
                    stats["category:" + checks["category"]] += 1
                groups = scope.get("requirementGroups", [])
                roots = [g for g in groups if not g.get("parentId")]
                total = scope.get("totalCredits", p.get("totalCredits"))
                flags = []
                required_credits = sum(next((r["credits"] for r in cs if r["credits"] is not None), 0)
                    for cs in by_code.values() if any(r["category"] == "required" for r in cs))
                credit_conflicts = {code: sorted({str(r["credits"]) for r in cs}) for code,cs in by_code.items() if len({r["credits"] for r in cs}) > 1}
                type_conflicts = {code: sorted({r["category"] for r in cs}) for code,cs in by_code.items() if "required" in {r["category"] for r in cs} and len({r["category"] for r in cs}) > 1}
                if total and required_credits > total:
                    flags.append("compulsory-credits-exceed-degree")
                if total and roots and all(g.get("requiredCredits") is not None for g in roots) and sum(g["requiredCredits"] for g in roots) != total:
                    flags.append("root-credit-total-mismatch")
                child_mismatches, child_minimums = review_child_credit_targets(groups)
                if child_mismatches:
                    flags.append("child-credit-split-needs-review")
                if credit_conflicts:
                    flags.append("conflicting-course-credits")
                if type_conflicts:
                    flags.append("conflicting-compulsory-classification")
                if counts["source:changed-since-field-review"]:
                    flags.append("source-changed-since-field-review")
                if not groups and not scope.get("pathways"):
                    flags.append("no-explicit-credit-structure")
                if not rows and not scope.get("pathways"):
                    flags.append("no-course-list")
                if total is None and not scope.get("pathways"):
                    flags.append("degree-total-unconfirmed")
                if pathway_id is None:
                    app_year = year_number(p.get("curriculumYear"))
                    source_years = {year_number(r["year"]) for r in ledger.get(p.get("sourceDocument"), {}).get("curriculumYearEvidence", [])}
                    if app_year is None:
                        flags.append("curriculum-version-unconfirmed")
                    elif len(source_years) == 1 and app_year not in source_years:
                        flags.append("curriculum-year-source-mismatch")
                    source_totals = {r["credits"] for r in ledger.get(p.get("sourceDocument"), {}).get("degreeTotalEvidence", [])}
                    if total and len(source_totals) == 1 and total not in source_totals:
                        flags.append("degree-total-source-mismatch")
                if counts.get("credits:absent-in-app"):
                    flags.append("missing-course-credits")
                scope_results.append({"pathwayId": pathway_id, "courses": len(rows), "totalCredits": total,
                    "requiredCourseCredits": required_credits, "groups": len(groups), "flags": flags,
                    "extractionFlags": dict(counts), "creditConflicts": credit_conflicts, "categoryConflicts": type_conflicts,
                    "childCreditMismatches": child_mismatches, "reviewedChildCreditMinimums": child_minimums})
            program_results.append({"id": p["id"], "facultyId": p["facultyId"], "nameTh": p["nameTh"], "nameEn": p["nameEn"],
                "curriculumYear": p["curriculumYear"], "totalCredits": p["totalCredits"], "sourceDocument": p["sourceDocument"],
                "sourceUrl": p["sourceUrl"], "status": "partially-field-reviewed" if manual else "source-screened; semantic-review-pending",
                "fullyVerified": False, "review": manual or None, "scopes": scope_results,
                "remaining": manual.get("remaining", []) + ["Verify complete course pools, cohort applicability, grades, exemptions and all credit exclusions."]})
    summary = {"reviewedAt": reviews.get("reviewedAt", "2026-10-08"), "faculties": len(effective["faculties"]),
        "programs": len(program_results), "programsWithFieldReviews": sum(bool(p["review"]) for p in program_results),
        "fullyVerifiedPrograms": 0, "rawSourceDocuments": len(raw["documents"]), "rawCourseRows": sum(len(d["courses"]) for d in raw["documents"].values()),
        "effectiveCourseRowsIncludingPathways": evidence_count, "sourceFiles": len(ledger),
        "sourceCodeCandidatesNotInCatalog": len(code_candidates),
        "unavailableSourceFiles": [n for n,s in ledger.items() if not s["available"] and s.get("kind") != "virtual-collection"], "rowFlags": dict(stats),
        "programFlags": dict(Counter(f for p in program_results for f in p["scopes"][0]["flags"])),
        "limitations": ["A text match is not proof of curriculum eligibility or credit correctness.",
            "Registrar candidates are search leads, not approved program/cohort matches.",
            "No program is certified 100 percent correct; unresolved rules are listed per program."]}
    write_json(args.output / "programs.json", program_results)
    write_json(args.output / "summary.json", summary)
    lines = ["# Study Report curriculum audit", "", "Audit date: " + summary["reviewedAt"] + ".", "",
        f"All **{summary['programs']} catalog entries in {summary['faculties']} faculties/schools** were screened, including **{evidence_count:,} effective course rows** and the separate pathway lists.", "",
        f"**{summary['programsWithFieldReviews']} entries have targeted field reviews. Fully verified programs: 0.** Source-text screening does not prove that a course is compulsory, eligible for a particular block, applicable to a student's cohort, or sufficient for graduation.", "",
        "See [review findings and corrections](findings.md), [per-program data](programs.json), [every course row](course-evidence.jsonl), [source hashes and URLs](source-ledger.json), [source-code omission leads](source-code-candidates.json), and [counts](summary.json).", "",
        "## Status key", "", "- **Field review**: the specific fields documented in reviews.json were checked; other rules remain pending.",
        "- **Screened**: source presence/extraction checks completed; course eligibility and full structure still require review.",
        "- A numeric credit-tree reconciliation is an arithmetic check, not semantic verification.", "",
        "## Every faculty and program", "", "| Faculty | Program | Year | Credits | Courses | Status | Findings |", "|---|---|---:|---:|---:|---|---|"]
    faculty_names = {f["id"]: f["nameEn"] for f in effective["faculties"]}
    for p in program_results:
        s = p["scopes"][0]
        flags = ", ".join(s["flags"]) or "Full rules pending"
        label = p["nameEn"] or p["nameTh"]
        label = label.replace("|", "\\|")
        lines.append(f"| {faculty_names[p['facultyId']]} | {label} (`{p['id']}`) | {p['curriculumYear'] or '—'} | {p['totalCredits'] or '—'} | {s['courses']} | {'Field review' if p['review'] else 'Screened'} | {flags} |")
    lines += ["", "## Reproduce", "", "```powershell", 'python -m pip install pymupdf pypdf beautifulsoup4',
        'node scripts/audit-curriculum.mjs "E:/Chukite/TU Faculty"', "```", "",
        "The source files remain outside the repository. The source ledger records SHA-256 values so a later download can be compared with the inspected version. No credentials or student records are used.", ""]
    (args.output / "README.md").write_text("\n".join(lines), encoding="utf-8")
    print(json.dumps({k: v for k,v in summary.items() if k not in ("rowFlags", "limitations", "unavailableSourceFiles")}, ensure_ascii=False))


if __name__ == "__main__":
    main()

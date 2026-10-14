"""Check existing course credits against their own PDF table rows.

This is an evidence screen, not a curriculum eligibility certification. No
application data is changed. Candidates retain source hashes and PDF boxes.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import runpy
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "node_modules/.cache/curriculum-audit/pdf-table-rows.json"
TABLE = runpy.run_path(str(Path(__file__).with_name("extract-bilingual-curriculum-table.py")))
EXTRACT = TABLE["extract_page"]
ENGLISH = runpy.run_path(str(Path(__file__).with_name("extract-english-curriculum-table.py")))


def review_omission_candidate(candidate, document_review):
    """Attach an exact-code, source-hash decision without certifying eligibility."""
    result = {**candidate, "reviewStatus": "pending"}
    if not document_review:
        return result
    if document_review.get("sha256") != candidate["sha256"]:
        raise ValueError(f'Source changed; review omission decisions: {candidate["document"]}')
    decisions = [d for d in document_review.get("decisions", [])
                 if candidate["code"] in d.get("courseCodes", [])]
    if len(decisions) > 1:
        raise ValueError(f'Duplicate omission decisions: {candidate["document"]}/{candidate["code"]}')
    if decisions:
        decision = decisions[0]
        if not decision.get("evidencePages") or not decision.get("reason"):
            raise ValueError('Omission decisions require source pages and a reason.')
        result.update(reviewStatus="reviewed-open" if decision.get("stillOpen") else "reviewed-no-named-table-omission",
                      review=decision)
    return result


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("source_root", type=Path, nargs="?", default=Path("E:/Chukite/TU Faculty"))
    ap.add_argument("--output", type=Path, default=ROOT / "docs/curriculum-audit")
    args = ap.parse_args()
    raw = json.loads((ROOT / "src/data/curriculum-courses.json").read_text(encoding="utf-8"))
    reviews = json.loads((ROOT / "scripts/curriculum-source-reviews.json").read_text(encoding="utf-8"))["documents"]
    omission_reviews = json.loads((ROOT / "scripts/curriculum-pdf-omission-reviews.json").read_text(encoding="utf-8"))["documents"]
    cache = json.loads(CACHE.read_text(encoding="utf-8")) if CACHE.is_file() else {}
    candidates = []
    omissions = []
    screened = 0
    supplemental_rows_skipped = 0
    pdf_pages = 0
    for name, source in raw["documents"].items():
        path = args.source_root / name
        if path.suffix.lower() != ".pdf" or not path.is_file():
            continue
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        record = cache.get(name, {})
        if record.get("sha256") != sha or record.get("extractionVersion") != TABLE["EXTRACTION_VERSION"]:
            record = {"sha256": sha, "extractionVersion": TABLE["EXTRACTION_VERSION"], "pages": {}}
        if record.get("englishExtractionVersion") != ENGLISH["EXTRACTION_VERSION"]:
            record["englishExtractionVersion"] = ENGLISH["EXTRACTION_VERSION"]
            record["englishPages"] = {}
        with pymupdf.open(path) as pdf:
            pdf_pages += len(pdf)
            # A missing entire table page cannot be found by scanning only
            # pages that already produced application rows.
            for page in range(1, len(pdf) + 1):
                if str(page) not in record["pages"] and 1 <= page <= len(pdf):
                    record["pages"][str(page)] = EXTRACT(pdf[page - 1])
                if str(page) not in record["englishPages"]:
                    record["englishPages"][str(page)] = ENGLISH["extract_page"](pdf[page - 1])
        cache[name] = record
        known_codes = {c["code"] for c in source["courses"]}
        known_codes.update(reviews.get(name, {}).get("excludeCourseCodes", []))
        missing = {}
        for page_rows in [*record["pages"].values(), *record["englishPages"].values()]:
            for row in page_rows:
                if row["code"] not in known_codes:
                    missing.setdefault(row["code"], []).append(row)
        for code, source_rows in missing.items():
            omissions.append(review_omission_candidate({"document": name, "sha256": sha, "code": code,
                              "ownPdfRows": source_rows, "approved": False,
                              "scope": "Candidate missing from this source's extracted rows; may belong to an old curriculum, another program or a description-only reference. The recorded decision concerns the named table only, not full eligibility."},
                              omission_reviews.get(name)))
        for course in source["courses"]:
            if (course.get("sourceDocument") or name) != name:
                supplemental_rows_skipped += 1
                continue
            matches = [r for r in record["pages"].get(str(course.get("page")), [])
                       if r["code"] == course.get("code")]
            matches += [r for r in record["englishPages"].get(str(course.get("page")), [])
                        if r["code"] == course.get("code")]
            values = {r["credits"] for r in matches}
            if len(values) != 1:
                continue
            screened += 1
            if course.get("credits") not in values:
                candidates.append({"document": name, "sha256": sha, "appRow": course,
                                   "ownPdfRows": matches, "approved": False,
                                   "scope": "Own-row coordinate comparison; curriculum eligibility and source inconsistencies still require review."})
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    CACHE.write_text(json.dumps(cache, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    args.output.mkdir(parents=True, exist_ok=True)
    out = args.output / "pdf-row-candidates.json"
    out.write_text(json.dumps({"pdfPagesScreened": pdf_pages, "screenedRawRows": screened,
                               "candidateCount": len(candidates), "candidates": candidates,
                               "supplementalRowsSkippedForOwnPdfCreditScreen": supplemental_rows_skipped,
                               "reviewedOmissionCandidateCount": sum(c["reviewStatus"] != "pending" for c in omissions),
                               "openReviewedOmissionCandidateCount": sum(c["reviewStatus"] == "reviewed-open" for c in omissions),
                               "unreviewedOmissionCandidateCount": sum(c["reviewStatus"] == "pending" for c in omissions),
                               "omissionCandidateCount": len(omissions), "omissionCandidates": omissions},
                              ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"pdfPagesScreened": pdf_pages, "screenedRawRows": screened,
                      "creditDifferences": len(candidates), "omissionCandidates": len(omissions),
                      "reviewedOmissions": sum(c["reviewStatus"] != "pending" for c in omissions),
                      "openReviewedOmissions": sum(c["reviewStatus"] == "reviewed-open" for c in omissions),
                      "unreviewedOmissions": sum(c["reviewStatus"] == "pending" for c in omissions)}))


if __name__ == "__main__":
    main()

"""Synchronize scoped source-review evidence without certifying programs.

Run audit-curriculum.mjs first to export the current effective app catalog,
then rerun the audit after this log refresh.
"""
import argparse
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--reviewed-at", type=date.fromisoformat, default=date.today())
    args = parser.parse_args()
    effective = read("node_modules/.cache/curriculum-audit/effective.json")
    sources = read("scripts/curriculum-source-reviews.json")["documents"]
    requirements = read("src/data/curriculum-reviewed-requirements.json")
    raw = read("src/data/curriculum-courses.json")
    reviews = read("docs/curriculum-audit/reviews.json")
    for program in effective["programs"]:
        documents = {program.get("sourceDocument")}
        reference = raw["programs"].get(program["id"], {})
        documents.update(reference.get("sourceDocuments", [reference.get("sourceDocument")]))
        for scope in [program, *program.get("pathways", [])]:
            courses = scope.get("courseList", {})
            documents.add(courses.get("sourceDocument"))
            documents.update(r.get("sourceDocument") for r in courses.get("courses", []))
        matched = sorted(d for d in documents if d in sources)
        if not matched:
            continue
        review = reviews["programs"].setdefault(program["id"], {
            "scope": [], "evidenceDocuments": [], "remaining": [], "fullyVerified": False,
        })
        review["fullyVerified"] = False
        # Keep old review notes available, and expose the current evidence
        # separately so resolved or superseded findings are not current claims.
        review["currentSourceDocuments"] = matched
        review["currentSourceUncertainties"] = list(dict.fromkeys(
            uncertainty for document in matched
            for uncertainty in sources[document].get("uncertainties", [])
        ))
        message = "Page- and SHA-scoped course row corrections recorded in scripts/curriculum-source-reviews.json; this does not certify every program requirement."
        if message not in review["scope"]:
            review["scope"].append(message)
        for document in matched:
            source = sources[document]
            record = {k: source[k] for k in ["sha256", "pageRange", "evidencePages", "creditOverrides", "scope", "additionalEvidenceDocuments"] if k in source}
            record.update(replacementCourseCodes=sorted({r["code"] for r in source.get("courseReplacements", [])}),
                          reviewedRuleCount=len(source.get("rules", [])),
                          replaceAllCourses=bool(source.get("replaceAllCourses")))
            review.setdefault("sourceRowReviews", {})[document] = record
            for evidence in [document, *[x["sourceDocument"] for x in source.get("additionalEvidenceDocuments", [])]]:
                if evidence not in review["evidenceDocuments"]:
                    review["evidenceDocuments"].append(evidence)
            for uncertainty in source.get("uncertainties", []):
                if uncertainty not in review["remaining"]:
                    review["remaining"].append(uncertainty)
        if program["id"] in requirements:
            review["fixedCompulsoryListReviewed"] = True
            message = "Reviewed credit blocks and fixed/alternative course sets recorded in src/data/curriculum-reviewed-requirements.json; conditional graduation rules remain open."
            if message not in review["scope"]:
                review["scope"].append(message)
            note = requirements[program["id"]].get("sourceNoteEn")
            review["currentRequirementNote"] = note
            if note and note not in review["remaining"]:
                review["remaining"].append(note)
    reviews["reviewedAt"] = args.reviewed_at.isoformat()
    reviews["scope"] = "Field-specific reviews only. No whole-program certification."
    (ROOT / "docs/curriculum-audit/reviews.json").write_text(json.dumps(reviews, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"programsWithFieldReviews": len(reviews["programs"]), "fullyVerifiedPrograms": 0}))


if __name__ == "__main__":
    main()

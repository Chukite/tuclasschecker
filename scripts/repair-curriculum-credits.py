"""Recover missing credits from a course's own PDF table cell.

Only fills nulls. A repair requires an exact course-code match on the recorded
page, a Credit(s) table heading above it, and a single numeric cell in that
column on the same baseline. It never infers credits from a pool total or a
sample course count. Outputs an evidence log; --apply writes the null repairs.
"""
from __future__ import annotations
import argparse
import hashlib
import json
import re
from pathlib import Path

import pymupdf

ROOT = Path(__file__).resolve().parents[1]
CODE = re.compile(r"[A-Z]{2,6}\d{3,4}[A-Z]?")
NUMBER = re.compile(r"\d+(?:\.\d+)?")


def cells(page):
    words = page.get_text("words", sort=True)
    headers = [w for w in words if re.fullmatch(r"credits?", w[4], re.I)]
    result = {}
    for i, w in enumerate(words):
        code = w[4]
        right = w[2]
        if not CODE.fullmatch(code):
            if re.fullmatch(r"[A-Z]{2,6}", code) and i + 1 < len(words):
                n = words[i+1]
                if re.fullmatch(r"\d{3,4}[A-Z]?", n[4]) and abs(w[1]-n[1]) < 2 and 0 <= n[0]-w[2] < 20:
                    code += n[4]
                    right = n[2]
                else:
                    continue
            else:
                continue
        y = (w[1] + w[3]) / 2
        row = []
        for n in words:
            if not NUMBER.fullmatch(n[4]) or float(n[4]) > 30:
                continue
            if n[0] <= right + 15 or abs((n[1]+n[3])/2-y) > 3:
                continue
            # A standalone title digit cannot qualify unless it is aligned to
            # a Credits header. Prerequisite codes are not numeric cells.
            aligned = [h for h in headers if h[3] < w[1] and n[0] >= h[0]-12 and n[2] <= h[2]+16]
            if not aligned:
                continue
            # Do not borrow the numeric cell from a second course column.
            between = [v for v in words if CODE.fullmatch(v[4]) and right < v[0] < n[0] and abs((v[1]+v[3])/2-y)<3]
            if between:
                continue
            row.append({"credits": float(n[4]), "codeBox": list(w[:4]), "creditBox": list(n[:4]),
                        "headerBox": list(max(aligned,key=lambda h:h[1])[:4])})
        if len(row) == 1:
            result.setdefault(code, []).append(row[0])
    return {code: values[0] for code,values in result.items() if len({v["credits"] for v in values}) == 1}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("source_root", type=Path, nargs="?", default=Path("E:/Chukite/TU Faculty"))
    ap.add_argument("--apply", action="store_true")
    args = ap.parse_args()
    catalog_path = ROOT / "src/data/curriculum-courses.json"
    data = json.loads(catalog_path.read_text(encoding="utf-8"))
    evidence_path = ROOT / "scripts/curriculum-credit-repairs.json"
    previous = json.loads(evidence_path.read_text(encoding="utf-8")) if evidence_path.is_file() else {"documents": {}}
    evidence = previous["documents"]
    count = 0
    for name, document in data["documents"].items():
        missing = [r for r in document["courses"] if r["credits"] is None and r.get("code")]
        if not missing or not name.lower().endswith(".pdf"):
            continue
        path = args.source_root / name
        with pymupdf.open(path) as pdf:
            parsed = {p: cells(pdf[p-1]) for p in {r["page"] for r in missing} if 1 <= p <= len(pdf)}
        sha = hashlib.sha256(path.read_bytes()).hexdigest()
        repairs = evidence.setdefault(name, {"sha256": sha, "repairs": []})
        if repairs["sha256"] != sha:
            raise ValueError("Source changed since the previous credit repair: " + name)
        for r in missing:
            found = parsed.get(r["page"], {}).get(r["code"])
            if not found:
                continue
            proof = {"code": r["code"], "page": r["page"], **found}
            if proof not in repairs["repairs"]:
                repairs["repairs"].append(proof)
            if args.apply:
                r["credits"] = found["credits"]
            count += 1
        if not repairs["repairs"]:
            evidence.pop(name)
    evidence_path.write_text(json.dumps({"reviewedAt": "2026-10-08", "scope": "Missing credits recovered from aligned PDF table cells; does not establish course eligibility.", "documents": evidence}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if args.apply:
        catalog_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"candidateRepairs": count, "documents": len(evidence), "applied": args.apply}))


if __name__ == "__main__":
    main()

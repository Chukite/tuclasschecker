"""Extract a bounded Thai/English PDF table by row coordinates.

This helper produces review candidates only. A course requires its exact
English code, a preceding Thai code with the same number in the code column,
and exactly one numeric credit cell on that Thai row. Text is clipped before
the next coded row, so a PDF's column reading order cannot concatenate titles.
The caller must approve the pages' curriculum version and course eligibility.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import pymupdf

ENGLISH_CODE = re.compile(r"^([A-Z]{2,6})\s*\.?\s*(\d{3,4}[A-Z]?)$")
THAI_CODE = re.compile(r"^[ก-๿]{1,8}\s*\.?\s*(\d{2,4})$")
NUMBER = re.compile(r"^(?:[0-9]|[12]\d|30)(?:\.\d+)?$")
CREDIT_START = re.compile(r"^((?:[0-9]|[12]\d|30)(?:\.\d+)?)(?=\(|$)")
EXTRACTION_VERSION = 14


def extract_page(page):
    words = page.get_text("words", sort=True)
    # Headings/instructions may be indented farther than the code column.
    # Inspect whole baselines so a separate "2.4)" token still bounds the
    # preceding row, without treating ordinary title words as headings.
    baselines = []
    for word in sorted(words, key=lambda w: (w[1], w[0])):
        line = next((line for line in reversed(baselines[-3:]) if abs(line[0] - word[1]) < 2), None)
        if line is None:
            baselines.append([word[1], [word]])
        else:
            line[1].append(word)
    section_baselines = []
    for y, line in baselines:
        value = " ".join(w[4] for w in sorted(line, key=lambda w: w[0]))
        if (re.match(r"^\s*\d+(?:\.\d+)*[.)]?\s*(?:วิชา(?:เฉพาะ|พื้นฐาน|แกน|บังคับ|เลือก|โท|พัฒนา)|หมวด|กลุ่ม)", value)
                or re.match(r"^\s*(?:\d+[.)]?\s*)?(?:และเลือกศึกษา(?:อีก)?|นักศึกษา(?:ต้อง|จะต้อง|สามารถ|เลือกเรียน)|การศึกษา(?:วิชาโท|เพื่อรับ)|หมายเหตุ|ส่วนที่\s*\d)", value)
                or re.match(r"^\s*[ก-ฮ][.]\s*แผนการศึกษา", value)):
            section_baselines.append(y)
    codes = []
    thai = []
    for i, word in enumerate(words):
        # Code and number can be separate PDF words. Only join adjacent words
        # on the same baseline, never a title or a numeric credit column.
        variants = [(word[4], tuple(word[:4]))]
        if i + 1 < len(words):
            nxt = words[i + 1]
            # Some architecture tables put the prefix and number in separate
            # columns, up to24 points apart (for example IA315 and สน251).
            # A joined candidate still has to match a complete course code.
            if abs(word[1] - nxt[1]) < 2 and 0 <= nxt[0] - word[2] < 26:
                variants.append((word[4] + nxt[4], (word[0], word[1], nxt[2], max(word[3], nxt[3]))))
        for value, box in variants:
            # Asterisks identify design studios in some official tables.
            # They do not make the next course cease to be a row boundary.
            value = value.lstrip("*†‡")
            en = ENGLISH_CODE.fullmatch(value)
            th = THAI_CODE.fullmatch(value)
            if en:
                codes.append((en.group(1) + en.group(2), box))
                break
            if th:
                thai.append((th.group(1), box))
                break
    # BJM prints the same Latin code on both its Thai and English title
    # lines. Treat the upper line as an anchor only when its own baseline
    # contains Thai title text; the lower code must match in full.
    latin_thai = [(code, box) for code, box in codes if any(
        re.search(r"[ก-๿]", w[4]) and abs(w[1] - box[1]) < 3
        and box[2] < w[0] < page.rect.width * .72 for w in words
    )]
    # Continuation pages may omit the credit header. Training rows often
    # print a plain1 or9 with an hours note rather than a lecture tuple.
    # Locate the column using at least two tuple-bearing coded Thai rows;
    # a later section total or an English title number cannot establish it.
    credit_column_cells = []
    for w in words:
        if not CREDIT_START.match(w[4]) or w[0] <= page.rect.width * .5:
            continue
        has_tuple = "(" in w[4] or any(v[4].startswith("(") and abs(v[1] - w[1]) < 3
                                            and 0 <= v[0] - w[2] < 25 for v in words)
        on_coded_row = any(abs(w[1] - b[1]) < 3 and w[0] > b[2] + 120 for _, b in [*thai, *latin_thai])
        if has_tuple and on_coded_row:
            credit_column_cells.append(w)
    result = []
    for code, box in codes:
        number = re.search(r"\d+", code).group()
        candidates = [(n, b) for n, b in thai if n == number
                      and abs(b[0] - box[0]) < 14 and 0 < box[1] - b[1] < 65]
        candidates += [(number, b) for anchor_code, b in latin_thai if anchor_code == code
                       and abs(b[0] - box[0]) < 14 and 0 < box[1] - b[1] < 65]
        if not candidates:
            continue
        _, anchor = max(candidates, key=lambda item: item[1][1])
        below = [b[1] for _, b in [*thai, *latin_thai]
                 if abs(b[0] - anchor[0]) < 14 and b[1] > box[1] + 2]
        bottom = min(below, default=page.rect.height)
        # A row can span multiple title lines, but cannot extend across a
        # section or page just because the last code has no successor.
        bottom = min(bottom, box[1] + 100)
        # The last row of a section ends before the next heading. Otherwise
        # headings and repeated column labels become part of its title.
        heading_y = [w[1] for w in words if w[1] > box[1] + 3
                     and (re.match(r"^(?:\d+(?:\.\d+)*[.)]?\s*)?(?:หมวด|กลุ[่\uf705\uf70a]?มวิชา|รหัสวิชา|ชื่อวิชา)", w[4])
                          or (w[0] <= min(anchor[0], box[0]) + 3
                              and re.match(r"^(?:วิชาเฉพาะ|วิชาพื้นฐาน|วิชาแกน|วิชาบังคับ|วิชาเลือก|วิชาโท|นักศึกษา|ให้นักศึกษา|กำหนดให้นักศึกษา)", w[4])))]
        bottom = min([bottom, *heading_y, *[y for y in section_baselines if y > box[1] + 3]])
        nums = []
        following_nums = []
        for w in words:
            value = CREDIT_START.match(w[4])
            if (not value or w[0] <= max(box[2] + 120, page.rect.width * .5)
                    or not anchor[1] - 2 <= w[1] < bottom - 2):
                continue
            tuple_attached = "(" in w[4]
            tuple_follows = any(v[4].startswith("(") and abs(v[1] - w[1]) < 3
                                and 0 <= v[0] - w[2] < 25 for v in words)
            unit_follows = any(v[4] == "หน่วยกิต" and abs(v[1] - w[1]) < 3
                               and 0 <= v[0] - w[2] < 25 for v in words)
            aligned_header = any(("หน่วยกิต" in h[4] or h[4].lower() in ["credit", "credits"])
                                 and h[3] < anchor[1] and h[0] - 8 <= w[0] <= h[2] + 8
                                 for h in words)
            aligned_column = abs(w[1] - anchor[1]) < 3 and len({round(v[1], 1) for v in credit_column_cells
                                                                             if abs(v[0] - w[0]) < 4}) >= 2
            if tuple_attached or tuple_follows or unit_follows or aligned_header or aligned_column:
                candidate = (w, float(value.group(1)))
                if abs(w[1] - anchor[1]) < 3:
                    nums.append(candidate)
                elif w[1] <= box[1] + 25 and (tuple_attached or tuple_follows or unit_follows):
                    following_nums.append(candidate)
        # Internship credits can appear below the bilingual title and use an
        # hours note instead of a lecture/practice tuple. Only use a unique
        # explicit credit cell within this coded row when no aligned one exists.
        if not nums:
            nums = following_nums
        if len(nums) != 1:
            continue
        credit, credit_value = nums[0]
        # Several official tables leave only 3–4 points after the code. A
        # four-point inset drops the entire first word of those titles.
        left = min(box[2], anchor[2]) + .5
        right = credit[0] - 3
        # Thai and English prefixes have different widths. Clip each title
        # after its own code rather than after the wider of the two codes.
        selected = [w for w in words if (anchor[2] if w[1] < box[1] - 2 else box[2]) + .5 <= w[0] < right
                    and anchor[1] - 2 <= w[1] < bottom - 2]
        lines = []
        for w in sorted(selected, key=lambda item: (round(item[1] / 3), item[0])):
            if not lines or abs(lines[-1][0] - w[1]) > 3:
                lines.append((w[1], [w[4]]))
            else:
                lines[-1][1].append(w[4])
        th, en = [], []
        for _, parts in lines:
            value = " ".join(parts).strip()
            # Some training tables put a Thai hours note on the English
            # title baseline. It is not part of either bilingual title.
            # Without this boundary the English line is misclassified Thai
            # and the entire otherwise-valid credit row is discarded.
            hours_note = re.search(r"\(\s*(?:ไม่น้อยกว่า|ฝึกปฏิบัติ|ฝึกงานไม่น้อยกว่า|ปฏิบัติงาน)", value)
            if hours_note:
                value = value[:hours_note.start()].strip()
            if not value:
                continue
            if re.search(r"[ก-๿]", value):
                th.append(value)
            elif re.search(r"[A-Za-z]", value):
                en.append(value)
        if not th or not en:
            continue
        result.append({"code": code, "nameTh": " ".join(th), "nameEn": " ".join(en),
                       "credits": credit_value, "page": page.number + 1,
                       "evidence": {"codeBox": list(box), "thaiCodeBox": list(anchor),
                                    "creditBox": list(credit[:4]), "titleBox": [left, anchor[1], right, bottom]}})
    return result


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("pdf", type=Path)
    ap.add_argument("pages", nargs="+", type=int)
    args = ap.parse_args()
    with pymupdf.open(args.pdf) as pdf:
        rows = [r for p in args.pages for r in extract_page(pdf[p - 1])]
    print(json.dumps(rows, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()

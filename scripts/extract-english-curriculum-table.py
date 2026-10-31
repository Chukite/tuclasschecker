"""Find English course codes and aligned credit cells in PDF tables.

Results are review candidates, not proof of program or cohort eligibility.
Titles are limited to the code's baseline; wrapped names need manual review.
"""
from __future__ import annotations

import re

EXTRACTION_VERSION = 1
CODE = re.compile(r"^[A-Z]{2,6}\d{3,4}[A-Z]?$")
CREDIT = re.compile(r"^(\d+(?:\.\d+)?)\s*\(")


def extract_page(page):
    words = page.get_text("words", sort=True)
    result = []
    for i, word in enumerate(words):
        code, box = word[4], tuple(word[:4])
        if re.fullmatch(r"[A-Z]{2,6}", code) and i + 1 < len(words):
            nxt = words[i + 1]
            if (re.fullmatch(r"\d{3,4}[A-Z]?", nxt[4])
                    and abs(nxt[1] - word[1]) < 3
                    and 0 <= nxt[0] - word[2] < 12):
                code += nxt[4]
                box = (word[0], word[1], nxt[2], max(word[3], nxt[3]))
        if not CODE.fullmatch(code):
            continue
        # A left-column code cannot borrow a right-column credit on the same
        # baseline. Full-width tables are accepted when no second code column
        # occupies that baseline.
        midpoint = page.rect.width / 2
        another_column = any(CODE.fullmatch(w[4]) and w[0] >= midpoint
                             and abs(w[1] - box[1]) < 3 for w in words)
        right = midpoint if box[0] < midpoint and another_column else page.rect.width
        matches = []
        for credit_word in words:
            value = CREDIT.match(credit_word[4])
            if (value and box[2] + 10 < credit_word[0] < right
                    and abs(credit_word[1] - box[1]) < 3):
                matches.append((credit_word, float(value.group(1))))
        if len(matches) != 1:
            continue
        cell, value = matches[0]
        title = " ".join(w[4] for w in words
                         if box[2] + 2 < w[0] < cell[0] - 2
                         and abs(w[1] - box[1]) < 3)
        if not re.search(r"[A-Za-z]", title):
            continue
        result.append({"code": code, "nameTh": None, "nameEn": title,
                       "credits": value, "page": page.number + 1,
                       "evidence": {"codeBox": list(box),
                                    "creditBox": list(cell[:4]),
                                    "method": "English code and own aligned credit cell"}})
    return result

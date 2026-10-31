"""Apply individually reviewed title corrections without changing course credits.

The decision file records rendered own-source rows. It is not populated from
unreviewed screening candidates by this script.
"""
import argparse
import copy
import hashlib
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def apply_decisions(source_root, catalog, reviews, decisions):
    by_document = defaultdict(list)
    for decision in decisions:
        by_document[decision['sourceDocument']].append(decision)
    changed = 0
    for document, document_decisions in by_document.items():
        actual_hash = hashlib.sha256((source_root / document).read_bytes()).hexdigest()
        if any(d['sha256'] != actual_hash for d in document_decisions):
            raise ValueError(f'Source changed since the title review: {document}')
        corrections = [d for d in document_decisions if d['action'] == 'correct-title']
        if not corrections:
            continue
        review = reviews['documents'].setdefault(document, {
            'sha256': actual_hash,
            'scope': 'Only the individually rendered title rows recorded in curriculum-title-line-reviews.json; no whole-document verification.',
        })
        if review.get('sha256') != actual_hash:
            raise ValueError(f'Existing review has a different source hash: {document}')
        affected_codes = {d['code'] for d in corrections}
        if review.get('replaceAllCourses'):
            replacements = copy.deepcopy(review['courseReplacements'])
        else:
            # A partial replacement removes all parsed occurrences of its code.
            # Preserve every current occurrence, including different page/group rows.
            replacements = [copy.deepcopy(c) for c in review.get('courseReplacements', [])
                            if c['code'] not in affected_codes]
            replacements += [copy.deepcopy(c) for c in catalog['documents'][document]['courses']
                             if c['code'] in affected_codes]
        for decision in corrections:
            matching = [c for c in replacements
                        if c['code'] == decision['code'] and c['page'] == decision['page']]
            if not matching:
                raise ValueError(f'Reviewed row missing: {document}: {decision["code"]}: {decision["page"]}')
            for course in matching:
                field = decision.get('field', 'nameEn')
                if course.get(field) not in [decision['previous' + field[0].upper() + field[1:]], decision[field]]:
                    raise ValueError(f'Title changed since review: {document}: {decision["code"]}')
                before = {k: v for k, v in course.items() if k not in ['nameTh', 'nameEn']}
                changed += any(course.get(f) != decision[f] for f in ['nameTh', 'nameEn'] if f in decision)
                for f in ['nameTh', 'nameEn']:
                    if f in decision:
                        course[f] = decision[f]
                assert before == {k: v for k, v in course.items() if k not in ['nameTh', 'nameEn']}
            evidence = {k: decision[k] for k in ['code', 'page', 'sha256', 'nameEn', 'nameTh'] if k in decision}
            evidence.update(rowPage=decision['page'], method=decision['reason'])
            if 'nameTh' in decision:
                evidence['nameTh'] = decision['nameTh']
            if 'thaiEvidencePage' in decision:
                evidence['thaiEvidencePage'] = decision['thaiEvidencePage']
            entries = review.setdefault('nameEvidence', [])
            if evidence not in entries:
                entries.append(evidence)
        review['courseReplacements'] = replacements
        review['titleLineReview'] = 'Rendered own-source rows; decisions and dismissed candidates are recorded in scripts/curriculum-title-line-reviews.json and scripts/curriculum-thai-title-line-reviews.json. Credits, codes, categories and row identity are preserved.'
    return changed


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-root', type=Path, required=True)
    args = parser.parse_args()
    catalog = json.loads((ROOT / 'src/data/curriculum-courses.json').read_text(encoding='utf-8'))
    path = ROOT / 'scripts/curriculum-source-reviews.json'
    reviews = json.loads(path.read_text(encoding='utf-8'))
    decisions = []
    for name in ['curriculum-title-line-reviews.json', 'curriculum-thai-title-line-reviews.json']:
        decision_path = ROOT / 'scripts' / name
        if decision_path.exists():
            decisions += json.loads(decision_path.read_text(encoding='utf-8'))['decisions']
    changed = apply_decisions(args.source_root, catalog, reviews, decisions)
    path.write_text(json.dumps(reviews, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'reviewedCandidates': len(decisions), 'changedRows': changed,
                      'creditsOrCategoriesChanged': 0}))


if __name__ == '__main__':
    main()

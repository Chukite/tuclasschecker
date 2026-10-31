"""Find candidate Thai/English titles clipped by a PDF credit-column boundary.

This is a read-only source audit. A candidate is not a correction: a human must
check the rendered own-course row and the applicable curriculum version.
"""
import argparse
import hashlib
import json
import re
import runpy
import unicodedata
from collections import defaultdict
from pathlib import Path

import pymupdf

ROOT=Path(__file__).resolve().parents[1]
THAI_FONT_MARKS=runpy.run_path(str(ROOT/'scripts/generate-curriculum-courses.py'),run_name='title_audit_helpers')['THAI_PRESENTATION_MARKS']

def compact(value):
    return re.sub(r'[^\w]+','',unicodedata.normalize('NFKC',value).casefold())

def normalize_thai(value):
    value=' '.join(value.translate(THAI_FONT_MARKS).split())
    for old,new in [('ส า','สำ'),('น า','นำ'),('ท า','ทำ'),('ด า','ดำ'),('ล า','ลำ'),('อ า','อำ')]:
        value=value.replace(old,new)
    return value

def thai_titles_on_code_lines(words,code):
    number=re.search(r'\d+',code).group()
    lines=defaultdict(list)
    for word in words:
        lines[(word[5],word[6]) if len(word)>6 else round(word[1],1)].append(word)
    found=[]
    for line_words in lines.values():
        tokens=[w[4] for w in sorted(line_words,key=lambda w:w[0])]
        for index,token in enumerate(tokens):
            match=re.fullmatch(r'[\u0E00-\u0E7F]{1,8}\.?\s*(\d{3,4})',token)
            end=index+1
            if not match and re.fullmatch(r'[\u0E00-\u0E7F]{1,8}\.',token) and end<len(tokens):
                match=re.fullmatch(r'(\d{3,4})',tokens[end]);end+=1
            if not match or match[1]!=number:continue
            title=' '.join(tokens[end:])
            title=re.split(r'\s+\d+(?:\.\d+)?\s*\([\d.xX]+\s*[-–][^)]*\)',title,maxsplit=1)[0].strip()
            title=re.split(r'\s+(?:[A-Z]{2,6}|[\u0E00-\u0E7F]{1,8}\.)\s*\d{3,4}\b',title,maxsplit=1)[0].strip()
            if title:found.append(normalize_thai(title))
    return found

def titles_on_code_lines(words,code):
    lines=defaultdict(list)
    for word in words:
        lines[(word[5],word[6]) if len(word)>6 else round(word[1],1)].append(word)
    found=[]
    for line_words in lines.values():
        tokens=[w[4] for w in sorted(line_words,key=lambda w:w[0])]
        for index,token in enumerate(tokens):
            code_text=re.sub(r'[.\s]','',token).upper()
            end=index+1
            if code_text!=code and end<len(tokens) and code_text+tokens[end]==code:
                end+=1;code_text=code
            if code_text!=code:continue
            title=' '.join(tokens[end:])
            title=re.split(r'\s+\d+(?:\.\d+)?\s*\([\d.xX]+\s*[-–][^)]*\)',title,maxsplit=1)[0].strip()
            title=re.split(r'\s+[A-Z]{2,6}\s*\d{3,4}\b',title,maxsplit=1)[0].strip()
            if title:found.append(title)
    return found

def longer_title_candidate(current,lines):
    current_key=compact(current)
    if not current_key:return None
    candidates=[line for line in lines if compact(line).startswith(current_key) and compact(line)!=current_key]
    return min(candidates,key=len) if candidates else None

def reviewed_status(candidate,sha256,decisions):
    field=candidate.get('field','nameEn')
    current='current'+field[0].upper()+field[1:]
    previous='previous'+field[0].upper()+field[1:]
    for decision in decisions:
        if (decision.get('sha256')==sha256 and decision.get('action')=='not-title'
                and decision.get('field','nameEn')==field
                and all(decision.get(field)==candidate.get(field)
                        for field in ['sourceDocument','code','page'])
                and decision.get(previous)==candidate[current]
                and decision.get('screenedLine')==candidate['sourceLineCandidate']):
            return {'status':'reviewed-not-title','reviewReason':decision['reason']}
    return {'status':'needs-rendered-row-review'}

def title_cell_anomalies(catalog):
    found=[]
    for document,entry in catalog['documents'].items():
        for course in entry['courses']:
            for field in ['nameTh','nameEn']:
                value=course.get(field) or ''
                if (re.search(r'\d+(?:\.\d+)?\s*\(\s*\d+(?:\.\d+)?\s*[-–]\s*\d',value)
                        or 'หน่วยกิต' in value
                        or re.search(r'รายวิชา(?:บังคับ)?(?:เลือก)?(?:ในสาขา)?\s*\d',value)
                        or re.search(r'เป็น(?:ราย)?วิชาศึกษาทั่วไป|จะไม่สามารถลงวิชา|เนื่องจากมีเนื้อหาทับซ้อน|ขึ้นไปลงทะเบียนเรียน',value)
                        or re.search(r'\b(?:required|elective) courses?\s*\d',value,re.I)):
                    found.append({'sourceDocument':course.get('sourceDocument') or document,'code':course['code'],'page':course['page'],
                                  'field':field,'value':value,'status':'needs-rendered-row-review'})
    return found

def audit(source_root,catalog,decisions=()):
    candidates=[];source_count=0;skipped=[]
    considered={'nameEn':0,'nameTh':0};matched={'nameEn':0,'nameTh':0}
    pdf_courses=defaultdict(list);non_pdf_rows=0
    for document,entry in catalog['documents'].items():
        for course in entry['courses']:
            actual_document=course.get('sourceDocument') or document
            if actual_document.lower().endswith('.pdf'):
                pdf_courses[actual_document].append(course)
            else:
                non_pdf_rows+=1
    for document,courses in pdf_courses.items():
        source_path=source_root/document
        if not source_path.exists():skipped.append(document);continue
        source_count+=1
        sha256=hashlib.sha256(source_path.read_bytes()).hexdigest()
        with pymupdf.open(source_path) as pdf:
            pages={};seen=set()
            for course in courses:
                code=course.get('code');page=course.get('page')
                if not code or not isinstance(page,int) or not 1<=page<=len(pdf):continue
                if page not in pages:pages[page]=pdf[page-1].get_text('words')
                for field in ['nameEn','nameTh']:
                    name=course.get(field)
                    identity=(field,code,page,name)
                    if not name or identity in seen:continue
                    seen.add(identity);considered[field]+=1
                    lines=(titles_on_code_lines if field=='nameEn' else thai_titles_on_code_lines)(pages[page],code)
                    if lines:matched[field]+=1
                    proposed=longer_title_candidate(normalize_thai(name) if field=='nameTh' else name,lines)
                    if proposed:
                        candidate={'sourceDocument':document,'code':code,'page':page,'field':field,'current'+field[0].upper()+field[1:]:name,'sourceLineCandidate':proposed}
                        candidate.update(reviewed_status(candidate,sha256,decisions))
                        candidates.append(candidate)
    anomalies=title_cell_anomalies(catalog)
    return {'scope':'Strong-prefix comparison with full PDF English and Thai code lines, using each row\'s actual sourceDocument, plus a structural title-cell screen across every raw document row. Reused PDF identities are screened once; HTML-sourced rows are excluded from PDF code-line comparison. Thai code numerals can occur under other prefixes, and repeated course mentions may be notes: every candidate requires rendered source/version review. Unmatched rows are not verified. Reviewed non-title cells are matched to exact rows, fields and source hashes.','pdfDocuments':source_count,'coursesConsidered':considered['nameEn'],'coursesWithMatchingCodeLine':matched['nameEn'],'thaiCoursesConsidered':considered['nameTh'],'thaiCoursesWithMatchingCodeLine':matched['nameTh'],'candidateCount':len(candidates),'unreviewedCandidateCount':sum(c['status']=='needs-rendered-row-review' for c in candidates),'titleCellAnomalyCount':len(anomalies),'rawRowsScreenedForTitleCellAnomalies':sum(len(d['courses']) for d in catalog['documents'].values()),'nonPdfRowsExcludedFromCodeLineScreen':non_pdf_rows,'skippedDocuments':skipped,'candidates':candidates,'titleCellAnomalies':anomalies}

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-root',type=Path,required=True)
    parser.add_argument('--catalog',type=Path,default=ROOT/'src/data/curriculum-courses.json')
    parser.add_argument('--output',type=Path,default=ROOT/'docs/curriculum-audit')
    parser.add_argument('--reviews',type=Path,default=ROOT/'scripts/curriculum-title-line-reviews.json')
    parser.add_argument('--thai-reviews',type=Path,default=ROOT/'scripts/curriculum-thai-title-line-reviews.json')
    args=parser.parse_args()
    decisions=json.loads(args.reviews.read_text(encoding='utf-8'))['decisions'] if args.reviews.exists() else []
    if args.thai_reviews.exists():decisions+=json.loads(args.thai_reviews.read_text(encoding='utf-8'))['decisions']
    result=audit(args.source_root,json.loads(args.catalog.read_text(encoding='utf-8')),decisions)
    args.output.mkdir(parents=True,exist_ok=True)
    (args.output/'title-line-screening.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    lines=['# PDF title-line screening','',result['scope'],'',f"PDF documents: {result['pdfDocuments']}; English rows considered: {result['coursesConsidered']}; English rows with a matching code line: {result['coursesWithMatchingCodeLine']}; Thai rows considered: {result['thaiCoursesConsidered']}; Thai rows with a matching code line: {result['thaiCoursesWithMatchingCodeLine']}; candidates: {result['candidateCount']}; unreviewed candidates: {result['unreviewedCandidateCount']}.",'','| Source | Page | Code | Field | Current title | Candidate full line | Review |','| --- | --- | --- | --- | --- | --- | --- |']
    for c in result['candidates']:
        cells=[c['sourceDocument'],str(c['page']),c['code'],c['field'],c.get('currentNameEn',c.get('currentNameTh')),c['sourceLineCandidate'],c.get('reviewReason',c['status'])]
        lines.append('| '+' | '.join(x.replace('|','\\|') for x in cells)+' |')
    lines+=['','## Structural title-cell screen','',f"Raw rows screened: {result['rawRowsScreenedForTitleCellAnomalies']}; candidate cells: {result['titleCellAnomalyCount']}. This detects explicit credit tuples and selected heading/unit text; it does not certify other title content."]
    for c in result['titleCellAnomalies']:
        lines.append(f"- {c['sourceDocument']}, PDF page {c['page']}, {c['code']} {c['field']}: {c['value']}")
    (args.output/'title-line-screening.md').write_text('\n'.join(lines)+'\n',encoding='utf-8')
    print(json.dumps({k:v for k,v in result.items() if k not in ['candidates','scope','skippedDocuments','titleCellAnomalies']}))

if __name__=='__main__':main()

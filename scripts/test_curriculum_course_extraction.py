"""Regression checks for source-table extraction; run with Python unittest."""
import runpy
import unittest
import hashlib
import tempfile
from pathlib import Path
from unittest.mock import patch

PARSER = runpy.run_path(str(Path(__file__).with_name("generate-curriculum-courses.py")))
TABLE = runpy.run_path(str(Path(__file__).with_name("extract-bilingual-curriculum-table.py")))
ENGLISH = runpy.run_path(str(Path(__file__).with_name("extract-english-curriculum-table.py")))


class SourceTableExtractionTests(unittest.TestCase):
    def test_title_cell_screen_detects_attached_thai_headings_and_enrollment_notes(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        for title in ['ภาษาจีน 4 2) รายวิชาบังคับเลือกในสาขา 12',
                      'สัมมนาศาสนา 2) รายวิชาเลือกในสาขา 9',
                      'พลวัตนาฏศิลป์ไทย จะไม่สามารถลงวิชา',
                      'การทำโครงงานบริการสังคม 3 ขึ้นไปลงทะเบียนเรียน)']:
            catalog={'documents':{'own.pdf':{'courses':[{'code':'TEST101','page':1,'nameTh':title}]}}}
            self.assertEqual(len(screen['title_cell_anomalies'](catalog)),1)

    def test_explicit_child_minimums_do_not_need_to_partition_the_parent_total(self):
        auditor = runpy.run_path(str(Path(__file__).with_name('audit-curriculum-sources.py')))
        groups = [{'id': 'ge', 'requiredCredits': 30, 'childCreditsAreMinimums': True}]
        groups += [{'id': str(i), 'parentId': 'ge', 'requiredCredits': 1} for i in range(5)]
        mismatches, minimums = auditor['review_child_credit_targets'](groups)
        self.assertEqual(mismatches, [])
        self.assertEqual(minimums, [{'parentId': 'ge', 'parentCredits': 30, 'childCredits': 5}])

    def test_unmarked_child_splits_still_require_review(self):
        auditor = runpy.run_path(str(Path(__file__).with_name('audit-curriculum-sources.py')))
        groups = [{'id': 'ge', 'requiredCredits': 30}, {'id': 'a', 'parentId': 'ge', 'requiredCredits': 5}]
        mismatches, minimums = auditor['review_child_credit_targets'](groups)
        self.assertEqual(len(mismatches), 1)
        self.assertEqual(minimums, [])

    def test_child_minimums_cannot_exceed_the_parent_total(self):
        auditor = runpy.run_path(str(Path(__file__).with_name('audit-curriculum-sources.py')))
        groups = [{'id': 'ge', 'requiredCredits': 3, 'childCreditsAreMinimums': True},
                  {'id': 'a', 'parentId': 'ge', 'requiredCredits': 4}]
        mismatches, minimums = auditor['review_child_credit_targets'](groups)
        self.assertEqual(len(mismatches), 1)
        self.assertEqual(minimums, [])

    def test_omission_decision_matches_only_an_explicit_code(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-pdf-rows.py')))
        candidate={'document':'own.pdf','sha256':'own-hash','code':'MA111','approved':False}
        decision={'courseCodes':['MA111'],'evidencePages':[22,23],'reason':'Own degree-credit prohibition.'}
        review={'sha256':'own-hash','decisions':[decision]}
        result=screen['review_omission_candidate'](candidate,review)
        self.assertEqual(result['reviewStatus'],'reviewed-no-named-table-omission')
        self.assertFalse(result['approved'])
        self.assertEqual(screen['review_omission_candidate']({**candidate,'code':'MA112'},review)['reviewStatus'],'pending')

    def test_omission_decision_rejects_a_changed_source_hash(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-pdf-rows.py')))
        with self.assertRaisesRegex(ValueError,'Source changed'):
            screen['review_omission_candidate']({'document':'own.pdf','sha256':'new','code':'MA111'},{'sha256':'old','decisions':[]})

    def test_definition_only_omission_decision_remains_open(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-pdf-rows.py')))
        candidate={'document':'own.pdf','sha256':'hash','code':'CM389'}
        decision={'courseCodes':['CM389'],'evidencePages':[60],'reason':'Definition only; named elective eligibility unconfirmed.','stillOpen':True}
        self.assertEqual(screen['review_omission_candidate'](candidate,{'sha256':'hash','decisions':[decision]})['reviewStatus'],'reviewed-open')
        self.assertEqual(screen['review_omission_candidate'](candidate,None)['reviewStatus'],'pending')

    def test_duplicate_omission_decisions_are_rejected(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-pdf-rows.py')))
        candidate={'document':'own.pdf','sha256':'hash','code':'MA111'}
        decision={'courseCodes':['MA111'],'evidencePages':[22],'reason':'Own prohibition.'}
        with self.assertRaisesRegex(ValueError,'Duplicate omission decisions'):
            screen['review_omission_candidate'](candidate,{'sha256':'hash','decisions':[decision,decision]})

    def test_short_title_sequences_are_included_in_the_title_screen(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        for name in ['French', 'Spanish', 'German', 'Russian', 'Art']:
            self.assertEqual(screen['longer_title_candidate'](name,[name+' 2']),name+' 2')
        self.assertIsNone(screen['longer_title_candidate']('', ['French 2']))

    def test_title_screen_uses_actual_supplemental_pdf_and_excludes_html_rows(self):
        import pymupdf
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            with pymupdf.open() as pdf:
                pdf.new_page().insert_text((72,72),'ZZ101 Correct Course Title')
                pdf.save(root/'proof.pdf')
            catalog={'documents':{'container.pdf':{'courses':[
                {'code':'ZZ101','page':1,'nameEn':'Correct Course','sourceDocument':'proof.pdf'},
                {'code':'ZZ102','page':1,'nameEn':'HTML course','sourceDocument':'proof.html'},
            ]}}}
            result=screen['audit'](root,catalog)
            self.assertEqual(result['coursesConsidered'],1)
            self.assertEqual(result['nonPdfRowsExcludedFromCodeLineScreen'],1)
            self.assertEqual(result['skippedDocuments'],[])
            self.assertEqual(result['candidateCount'],1)
            self.assertEqual(result['candidates'][0]['sourceDocument'],'proof.pdf')

    def test_title_screen_deduplicates_the_same_pdf_identity_reused_in_other_curricula(self):
        import pymupdf
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            with pymupdf.open() as pdf:
                pdf.new_page().insert_text((72,72),'ZZ101 Correct Course Title')
                pdf.save(root/'proof.pdf')
            row={'code':'ZZ101','page':1,'nameEn':'Correct Course','sourceDocument':'proof.pdf'}
            catalog={'documents':{'one.pdf':{'courses':[row]},'two.pdf':{'courses':[dict(row)]}}}
            result=screen['audit'](root,catalog)
            self.assertEqual(result['pdfDocuments'],1)
            self.assertEqual(result['coursesConsidered'],1)
            self.assertEqual(result['candidateCount'],1)
            self.assertEqual(result['rawRowsScreenedForTitleCellAnomalies'],2)

    def test_thai_title_line_screen_keeps_century_and_sequence_numbers(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        words=[(10,20,30,30,'ว.',0,0,0),(31,20,45,30,'411',0,0,1),
               (50,20,250,30,'หัวข้อเฉพาะในวรรณกรรมยุคกลางถึงศตวรรษที่',0,0,2),
               (251,20,270,30,'17',0,0,3),(400,20,480,30,'3 (3-0-6)',0,0,4)]
        lines=screen['thai_titles_on_code_lines'](words,'LT411')
        self.assertEqual(lines,['หัวข้อเฉพาะในวรรณกรรมยุคกลางถึงศตวรรษที่ 17'])
        self.assertEqual(screen['longer_title_candidate']('หัวข้อเฉพาะในวรรณกรรมยุคกลางถึงศตวรรษที่',lines),lines[0])

    def test_thai_title_correction_preserves_the_existing_english_title(self):
        updater=runpy.run_path(str(Path(__file__).with_name('apply-reviewed-curriculum-title-lines.py')))
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'own.pdf').write_bytes(b'own source')
            sha=hashlib.sha256((root/'own.pdf').read_bytes()).hexdigest()
            course={'code':'SC134','page':13,'nameTh':'ฟิสิกส์สำหรับวิศวกร',
                    'nameEn':'Physics for Engineers II','credits':3,'category':'required'}
            catalog={'documents':{'own.pdf':{'courses':[course]}}};reviews={'documents':{}}
            decision={'sourceDocument':'own.pdf','sha256':sha,'code':'SC134','page':13,
                      'action':'correct-title','field':'nameTh','previousNameTh':'ฟิสิกส์สำหรับวิศวกร',
                      'nameTh':'ฟิสิกส์สำหรับวิศวกร 2','reason':'Rendered row'}
            self.assertEqual(updater['apply_decisions'](root,catalog,reviews,[decision]),1)
            fixed=reviews['documents']['own.pdf']['courseReplacements'][0]
            self.assertEqual(fixed['nameEn'],'Physics for Engineers II')
            self.assertEqual(fixed['nameTh'],'ฟิสิกส์สำหรับวิศวกร 2')
            self.assertEqual(fixed['credits'],3)
            self.assertEqual(fixed['category'],'required')

    def test_title_cell_screen_detects_fractional_credit_leakage(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        course={'code':'CH111','page':77,'nameTh':'ปริทัศน์ประวัติศาสตร์จีน 1.5 (1.5-0-3)',
                'nameEn':'Introduction to History of China'}
        catalog={'documents':{'own.pdf':{'courses':[course]}}}
        self.assertEqual(screen['title_cell_anomalies'](catalog)[0]['field'],'nameTh')
        course['nameTh']='ปริทัศน์ประวัติศาสตร์จีน'
        self.assertEqual(screen['title_cell_anomalies'](catalog),[])

    def test_title_cleanup_removes_only_explicit_trailing_credit_tuple(self):
        clean=PARSER['clean_title']
        self.assertEqual(clean('โครงงานวิจัยทางวิศวกรรมคอมพิวเตอร์ 2 7 (0-21-7)'),
                         'โครงงานวิจัยทางวิศวกรรมคอมพิวเตอร์ 2')
        self.assertEqual(clean('ปริทัศน์ประวัติศาสตร์จีน 1.5 (1.5-0-3)'),
                         'ปริทัศน์ประวัติศาสตร์จีน')
        self.assertEqual(clean('Chinese Language Skills 1 1.5 (1.5-0-3)'),
                         'Chinese Language Skills 1')
        self.assertEqual(clean('Special Project 1'), 'Special Project 1')

    def test_title_dismissal_requires_exact_source_hash_and_row(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        candidate={'sourceDocument':'own.pdf','code':'FN312','page':5,
                   'currentNameEn':'Investments','sourceLineCandidate':'Investments 3'}
        decision=dict(candidate,sha256='reviewed',action='not-title',reason='Neighboring credit cell',
                      previousNameEn='Investments',screenedLine='Investments 3')
        status=screen['reviewed_status']
        self.assertEqual(status(candidate,'reviewed',[decision])['status'],'reviewed-not-title')
        self.assertEqual(status(candidate,'changed',[decision])['status'],'needs-rendered-row-review')
        self.assertEqual(status(dict(candidate,page=6),'reviewed',[decision])['status'],'needs-rendered-row-review')
        thai=dict(sourceDocument='own.pdf',code='JC490',page=7,field='nameTh',
                  currentNameTh='ฝึกงานภายนอก',sourceLineCandidate='ฝึกงานภายนอก หรือ')
        thai_decision=dict(sourceDocument='own.pdf',code='JC490',page=7,field='nameTh',sha256='reviewed',
                           action='not-title',previousNameTh='ฝึกงานภายนอก',screenedLine='ฝึกงานภายนอก หรือ',
                           reason='Conjunction between alternatives')
        self.assertEqual(status(thai,'reviewed',[thai_decision])['status'],'reviewed-not-title')
        self.assertEqual(status(thai,'changed',[thai_decision])['status'],'needs-rendered-row-review')

    def test_title_correction_preserves_every_partial_row_and_credit(self):
        updater=runpy.run_path(str(Path(__file__).with_name('apply-reviewed-curriculum-title-lines.py')))
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)
            (root/'own.pdf').write_bytes(b'own reviewed document')
            sha=hashlib.sha256((root/'own.pdf').read_bytes()).hexdigest()
            rows=[{'code':'ST494','page':18,'nameEn':'Special Project','credits':1,'category':'required'},
                  {'code':'ST494','page':20,'nameEn':'Special Project','credits':1,'category':'elective'}]
            catalog={'documents':{'own.pdf':{'courses':rows}}}
            reviews={'documents':{}}
            decision={'sourceDocument':'own.pdf','sha256':sha,'action':'correct-title','code':'ST494',
                      'page':18,'previousNameEn':'Special Project','nameEn':'Special Project 1','reason':'Rendered row'}
            self.assertEqual(updater['apply_decisions'](root,catalog,reviews,[decision]),1)
            replacements=reviews['documents']['own.pdf']['courseReplacements']
            self.assertEqual(len(replacements),2)
            self.assertEqual([(r['credits'],r['category']) for r in replacements],[(1,'required'),(1,'elective')])
            self.assertEqual(replacements[1]['nameEn'],'Special Project')
            (root/'own.pdf').write_bytes(b'changed')
            with self.assertRaisesRegex(ValueError,'Source changed'):
                updater['apply_decisions'](root,catalog,reviews,[decision])

    def test_title_line_screen_detects_clipped_sequence_and_ignores_credit_cells(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        words=[(10,20,40,30,'MD389',0,0,0),(50,20,100,30,'Selected Topics',0,0,1),
               (101,20,120,30,'III',0,0,2),(150,20,200,30,'2(1-2-3)',0,0,3)]
        lines=screen['titles_on_code_lines'](words,'MD389')
        self.assertEqual(lines,['Selected Topics III'])
        self.assertEqual(screen['longer_title_candidate']('Selected Topics',lines),'Selected Topics III')
        self.assertIsNone(screen['longer_title_candidate']('Selected Topics III',lines))

    def test_title_line_screen_accepts_split_codes_and_rejects_different_titles(self):
        screen=runpy.run_path(str(Path(__file__).with_name('audit-curriculum-title-lines.py')))
        words=[(10,20,30,30,'IP',0,0,0),(31,20,45,30,'301',0,0,1),
               (50,20,250,30,'Research Methodology and Economics',0,0,2)]
        lines=screen['titles_on_code_lines'](words,'IP301')
        self.assertEqual(lines,['Research Methodology and Economics'])
        self.assertIsNone(screen['longer_title_candidate']('Business Research',lines))

    def test_thai_pdf_font_marks_preserve_coastal_and_remediation_titles(self):
        self.assertEqual(PARSER['normalize_text']('ชายฝั\uf713งทะเล'), 'ชายฝั่งทะเล')
        self.assertEqual(PARSER['normalize_text']('ฟ\uf704\uf714นฟู'), 'ฟื้นฟู')
        auditor = runpy.run_path(str(Path(__file__).with_name('audit-curriculum-sources.py')))
        for legacy, thai in [('ชายฝั\uf713งทะเล', 'ชายฝั่งทะเล'), ('ฟ\uf704\uf714นฟู', 'ฟื้นฟู')]:
            self.assertEqual(auditor['compact'](legacy), auditor['compact'](thai))

    def test_indented_numbered_heading_and_elective_instruction_bound_titles(self):
        for heading in ["2.4) วิชาเลือกนอกสาขา", "และเลือกศึกษาอีกไม่น้อยกว่า 8 หน่วยกิต", "นักศึกษาจะต้องศึกษารายวิชา"]:
            class Page:
                number = 0
                rect = type("Rect", (), {"height": 800, "width": 600})()

                def get_text(self, *args, **kwargs):
                    return [(65, 100, 105, 110, "ทช.449"), (145, 100, 390, 110, "เทคโนโลยีชีวภาพและการปรับปรุงพันธุ์พืช"),
                            (450, 100, 470, 110, "3(3-0-6)"),
                            (65, 120, 105, 130, "BT449"), (145, 120, 390, 130, "Plant Biotechnology and Breeding"),
                            (150, 160, 470, 170, heading),
                            (170, 180, 450, 190, "จากรายวิชาในหมวดที่กำหนด")]

            rows = TABLE["extract_page"](Page())
            self.assertEqual(len(rows), 1)
            self.assertEqual(rows[0]['nameTh'], 'เทคโนโลยีชีวภาพและการปรับปรุงพันธุ์พืช')
            self.assertEqual(rows[0]['nameEn'], 'Plant Biotechnology and Breeding')

    def test_training_credit_uses_two_confirmed_tuple_rows_on_a_continuation_page(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(60, 100, 100, 110, "วอ.371"), (130, 100, 300, 110, "วิทยาการข้อมูล"),
                        (450, 100, 470, 110, "3(3-0-6)"),
                        (60, 120, 100, 130, "IE371"), (130, 120, 300, 130, "Data Science"),
                        (60, 160, 100, 170, "วอ.380"), (130, 160, 300, 170, "เยี่ยมชมอุตสาหกรรม"),
                        (450, 160, 470, 170, "0(0-0-3)"),
                        (60, 180, 100, 190, "IE380"), (130, 180, 300, 190, "Industrial Trips"),
                        (60, 220, 100, 230, "วอ.390"), (130, 220, 300, 230, "การฝึกงาน"),
                        (450, 220, 460, 230, "1"),
                        (60, 240, 100, 250, "IE390"), (130, 240, 300, 250, "Industrial Training"),
                        (325, 240, 420, 250, "(ไม่น้อยกว่า 240 ชั่วโมง)"),
                        (450, 280, 460, 290, "69"), (475, 280, 530, 290, "หน่วยกิต")]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["code"], r["credits"]) for r in rows], [("IE371", 3), ("IE380", 0), ("IE390", 1)])
        self.assertEqual(rows[-1]['nameEn'], 'Industrial Training')

    def test_table_title_stops_at_numbered_category_and_following_instruction(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(150, 100, 198, 110, "พจพ.126"), (220, 100, 400, 110, "กฎหมายเทคโนโลยีสารสนเทศ"),
                        (475, 100, 485, 110, "3(3-0-6)"),
                        (150, 120, 198, 130, "CMM126"), (220, 120, 400, 130, "Information Technology Law"),
                        (90, 160, 110, 170, "1.2"), (115, 160, 280, 170, "หมวดสุนทรียะและทักษะการสื่อสาร"),
                        (300, 160, 450, 170, "บังคับ 2 วิชา 6 หน่วยกิต"),
                        (150, 200, 198, 210, "จส.491"), (220, 200, 400, 210, "การศึกษาเฉพาะเรื่อง"),
                        (475, 200, 485, 210, "3(3-0-6)"),
                        (150, 220, 198, 230, "JM491"), (220, 220, 400, 230, "Special Project"),
                        (150, 260, 450, 270, "นักศึกษาต้องศึกษารายวิชาบังคับนอกคณะ 3 วิชา รวม 9 หน่วยกิต")]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["code"], r["nameTh"]) for r in rows],
                         [("CMM126", "กฎหมายเทคโนโลยีสารสนเทศ"), ("JM491", "การศึกษาเฉพาะเรื่อง")])

    def test_bilingual_table_accepts_matching_latin_codes_for_both_languages(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(60, 100, 100, 110, "JM200"), (130, 100, 300, 110, "ความเข้าใจการสื่อสาร"),
                        (450, 100, 460, 110, "3"), (465, 100, 520, 110, "(3-0-6)"),
                        (60, 120, 100, 130, "JM200"), (130, 120, 300, 130, "Understanding Communication Today"),
                        (60, 160, 100, 170, "JM201"), (130, 160, 300, 170, "กฎหมายและจริยธรรม"),
                        (450, 160, 460, 170, "3"), (465, 160, 520, 170, "(3-0-6)"),
                        (60, 180, 100, 190, "JM201"), (130, 180, 300, 190, "Media Law and Ethics")]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["code"], r["credits"]) for r in rows], [("JM200", 3), ("JM201", 3)])
        self.assertEqual(rows[0]["nameEn"], "Understanding Communication Today")
        self.assertEqual(rows[0]["nameTh"], "ความเข้าใจการสื่อสาร")

    def test_latin_thai_anchor_must_match_the_whole_english_code(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(60, 100, 100, 110, "AA200"), (130, 100, 300, 110, "การสื่อสาร"),
                        (450, 100, 460, 110, "3"), (465, 100, 520, 110, "(3-0-6)"),
                        (60, 120, 100, 130, "JM200"), (130, 120, 300, 130, "Communication")]

        self.assertEqual(TABLE["extract_page"](Page()), [])

    def test_complete_reviewed_replacement_keeps_source_and_evidence_hash_guards(self):
        name = "reviewed-table.pdf"
        evidence = "support.pdf"
        rows = [{"code": "XX101", "credits": 3, "page": 1}]
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            (root / name).write_bytes(b"reviewed source")
            (root / evidence).write_bytes(b"supporting source")
            PARSER["SOURCE_REVIEWS"][name] = {
                "sha256": hashlib.sha256((root / name).read_bytes()).hexdigest(),
                "replaceAllCourses": True, "courseReplacements": rows,
                "additionalEvidenceDocuments": [{"sourceDocument": evidence,
                    "sha256": hashlib.sha256((root / evidence).read_bytes()).hexdigest()}],
            }
            try:
                globals_ = PARSER["parse_source"].__globals__
                with patch.dict(globals_, {"read_pages": lambda _: self.fail("Discarded source text was parsed")}):
                    self.assertEqual(PARSER["parse_source"](root, name, {}), rows)
                PARSER["VALIDATED_SOURCE_REVIEW_DOCUMENTS"].discard(name)
                (root / evidence).write_bytes(b"changed evidence")
                with self.assertRaisesRegex(ValueError, "Evidence source changed"):
                    PARSER["parse_source"](root, name, {})
            finally:
                del PARSER["SOURCE_REVIEWS"][name]
                PARSER["VALIDATED_SOURCE_REVIEW_DOCUMENTS"].discard(name)

    def test_bilingual_credit_scan_rejects_following_block_total(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(60, 100, 100, 110, "ธร.322"), (130, 100, 250, 110, "การฝึกงาน"),
                        (60, 120, 100, 130, "BA322"), (130, 120, 260, 130, "Internship"),
                        (450, 180, 470, 190, "12"), (475, 180, 530, 190, "หน่วยกิต")]

        self.assertEqual(TABLE["extract_page"](Page()), [])

    def test_bilingual_credit_below_title_accepts_explicit_credit_unit(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(60, 100, 100, 110, "จย.317"), (130, 100, 270, 110, "การเรียนรู้"),
                        (60, 120, 100, 130, "SDG317"), (130, 120, 270, 130, "Learning"),
                        (450, 125, 460, 135, "2"), (465, 125, 510, 135, "หน่วยกิต"),
                        (60, 160, 100, 170, "จย.318"), (60, 180, 100, 190, "SDG318")]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["code"], r["credits"]) for r in rows], [("SDG317", 2)])

    def test_english_credit_cells_do_not_cross_columns(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [
                    (40, 100, 80, 110, "GTS302"), (90, 100, 180, 110, "Writing"),
                    (265, 100, 295, 110, "1(0-3-0)"),
                    (320, 100, 360, 110, "IES406"), (370, 100, 440, 110, "Startup"),
                    (550, 100, 590, 110, "9(0-27-27)"),
                ]

        rows = ENGLISH["extract_page"](Page())
        self.assertEqual([(r["code"], r["credits"]) for r in rows], [("GTS302", 1), ("IES406", 9)])

    def test_english_full_width_table_accepts_large_own_credit(self):
        class Page:
            number = 3
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(40, 100, 60, 110, "IES"), (65, 100, 90, 110, "404"),
                        (100, 100, 280, 110, "Training"), (520, 100, 580, 110, "12(0-36-36)")]

        rows = ENGLISH["extract_page"](Page())
        self.assertEqual([(r["code"], r["credits"], r["page"]) for r in rows], [("IES404", 12, 4)])

    def test_be_catalog_uses_own_credit_and_stops_title_before_metadata(self):
        rows = PARSER["parse_be_curriculum_rows"]([
            ["EE311", "Microeconomic Theory Category: Compulsory Course for Major Area Study Prerequisite(s): EE211 Course Description: prose", "4 (4-0-8)"],
            ["FN311", "Financial Management Category: Required Course for Finance Minor Course Description: prose", "3 (3-0-6)"],
            ["Year 1", "EE311", "21"],
        ])
        self.assertEqual([(r["code"], r["nameEn"], r["credits"], r["category"]) for r in rows], [
            ("EE311", "Microeconomic Theory", 4, "required"),
            ("FN311", "Financial Management", 3, "choice"),
        ])

    def test_explicit_exclusions_remove_non_course_references(self):
        review_name = "test/non-course-reference.pdf"
        PARSER["SOURCE_REVIEWS"][review_name] = {"excludeCourseCodes": ["IEEE802"]}
        try:
            rows = PARSER["apply_source_review"]([
                {"code": "CS336", "page": 1}, {"code": "IEEE802", "page": 1},
            ], review_name)
            self.assertEqual([r["code"] for r in rows], ["CS336"])
        finally:
            del PARSER["SOURCE_REVIEWS"][review_name]

    def test_table_coordinates_keep_two_course_titles_separate(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [
                    (60, 100, 100, 110, "สธ.226"), (130, 100, 280, 110, "อาหาร"),
                    (450, 100, 460, 110, "3"), (465, 100, 500, 110, "(3-0-6)"), (60, 120, 100, 130, "PB226"),
                    (130, 120, 240, 130, "Food"), (60, 150, 100, 160, "สธ.227"),
                    (130, 150, 280, 160, "สุขภาพ"), (450, 150, 460, 160, "2.5(2.5-0-5)"),
                    (60, 170, 100, 180, "PB227"), (130, 170, 240, 180, "Health"),
                ]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["code"], r["nameEn"], r["credits"]) for r in rows],
                         [("PB226", "Food", 3), ("PB227", "Health", 2.5)])

    def test_table_preserves_first_title_word_with_narrow_code_gap(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [
                    (60, 100, 100, 110, "กภ.101"), (103, 100, 200, 110, "มหกายวิภาคศาสตร์"),
                    (307, 100, 313, 110, "2"), (316, 100, 350, 110, "(2-0-4)"),
                    (60, 120, 100, 130, "PP101"), (103, 120, 160, 130, "Anatomy"),
                ]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["nameTh"], r["nameEn"], r["credits"]) for r in rows],
                         [("มหกายวิภาคศาสตร์", "Anatomy", 2)])

    def test_bilingual_titles_start_after_their_own_code_width(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [
                    (60, 100, 90, 110, "มธ.109"), (93, 100, 270, 110, "นวัตกรรมกับกระบวนคิดผู้ประกอบการ"),
                    (450, 100, 456, 110, "3"), (460, 100, 495, 110, "(3-0-6)"),
                    (60, 120, 110, 130, "TU109"), (113, 120, 300, 130, "Innovation"),
                ]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["nameTh"], r["nameEn"]) for r in rows],
                         [("นวัตกรรมกับกระบวนคิดผู้ประกอบการ", "Innovation")])

    def test_bilingual_separate_code_columns_allow_architecture_spacing(self):
        class Page:
            number = 9
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(120, 100, 135, 110, "สน."), (157, 100, 175, 110, "315"),
                        (185, 100, 300, 110, "การออกแบบ"), (450, 100, 456, 110, "6"),
                        (460, 100, 510, 110, "(1-10-7)"),
                        (120, 120, 130, 130, "IA"), (152, 120, 170, 130, "315"),
                        (185, 120, 300, 130, "Interior Design")]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["code"], r["credits"], r["nameEn"]) for r in rows],
                         [("IA315", 6, "Interior Design")])

    def test_separate_thai_code_bounds_its_following_credit(self):
        lines = ["วิชาพื้นฐานทางการแพทย์ 15 หน่วยกิต", "พศ. 011", "MD 011",
                 "กายวิภาคศาสตร์พื้นฐาน", "Fundamental Anatomy", "3 (2-2-5)"]
        match = PARSER["nearby_course_credit"](lines, 2)
        self.assertEqual(match.group("credits"), "3")

    def test_starred_next_course_stops_title_continuation(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(60, 100, 100, 110, "สถ.213"), (110, 100, 270, 110, "ทฤษฎีสถาปัตยกรรม"),
                        (450, 100, 456, 110, "3(3-0-6)"),
                        (60, 120, 100, 130, "AR213"), (110, 120, 300, 130, "Architectural Theory"),
                        (60, 140, 100, 150, "*สถ.215"), (110, 140, 270, 150, "การออกแบบ"),
                        (450, 140, 456, 150, "6(1-10-7)"),
                        (60, 160, 100, 170, "*AR215"), (110, 160, 300, 170, "Architectural Design")]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["code"], r["nameEn"]) for r in rows],
                         [("AR213", "Architectural Theory"), ("AR215", "Architectural Design")])

    def test_section_heading_stops_final_course_title(self):
        class Page:
            number = 0
            rect = type("Rect", (), {"height": 800, "width": 600})()

            def get_text(self, *args, **kwargs):
                return [(60, 100, 100, 110, "วข.214"), (110, 100, 270, 110, "การจัดการ"),
                        (450, 100, 456, 110, "3(3-0-6)"),
                        (60, 120, 100, 130, "DSI214"), (110, 120, 300, 130, "Strategic Management"),
                        (60, 145, 200, 155, "หมวดวิชา"), (210, 145, 300, 155, "การวิเคราะห์"),
                        (100, 165, 300, 175, "(Business Analytics)"),
                        (110, 185, 200, 195, "ชื่อวิชา")]

        rows = TABLE["extract_page"](Page())
        self.assertEqual([(r["nameTh"], r["nameEn"]) for r in rows],
                         [("การจัดการ", "Strategic Management")])

    def test_numbered_instruction_and_lettered_route_bound_the_course_title(self):
        for heading in ["2) นักศึกษาเลือกเรียนรายวิชา", "ส่วนที่ 2 นักศึกษาเลือกเรียน", "ข. แผนการศึกษาที่ 2", "2.3) วิชาพัฒนาทักษะวิชาชีพ"]:
            class Page:
                number = 0
                rect = type("Rect", (), {"height": 800, "width": 600})()

                def get_text(self, *args, **kwargs):
                    return [(60, 100, 100, 110, "คม.491"), (110, 100, 270, 110, "สัมมนาทางเคมี"),
                            (450, 100, 456, 110, "1(1-0-2)"),
                            (60, 120, 100, 130, "CM491"), (110, 120, 300, 130, "Seminar in Chemistry"),
                            (100, 145, 400, 155, heading), (110, 165, 300, 175, "6 หน่วยกิต")]

            rows = TABLE["extract_page"](Page())
            self.assertEqual([(r["nameTh"], r["nameEn"]) for r in rows],
                             [("สัมมนาทางเคมี", "Seminar in Chemistry")])

    def test_does_not_borrow_group_total_without_a_thai_row(self):
        lines = ["วิชาแกน 24 หน่วยกิต", "CI200 Data Science for Everyday Life"]
        self.assertIsNone(PARSER["nearby_course_credit"](lines, 1))

    def test_accepts_fractional_practice_tuple_and_credit(self):
        for value, tuple_value in [("2.5", "2.5-0-5"), ("0.5", "0-1.5-3")]:
            lines = [f"ภศ.313 ชื่อวิชา {value} ({tuple_value})", "PM313 Course title"]
            match = PARSER["nearby_course_credit"](lines, 1)
            self.assertEqual(match.group("credits"), value)

    def test_preserves_course_title_numbers(self):
        for title in ["Calculus for Science 2", "Intermediate Accounting 2", "Special Project 1"]:
            self.assertEqual(PARSER["clean_title"](title), title)

    def test_registrar_bilingual_titles_keep_levels_and_long_english_names(self):
        th = "ภาษาอังกฤษสำหรับการสื่อสารระหว่างวัฒนธรรม 2"
        en = "ENGLISH FOR INTERCULTURAL COMMUNICATION 2"
        self.assertEqual(PARSER["split_registrar_course_title"](th + " " + en), (th, en))
        th = "การศึกษา" * 15
        en = "SPECIAL TOPICS IN INTERNATIONAL COMMUNICATION AND PROFESSIONAL PRACTICE 2"
        self.assertGreater(len(th + " " + en), 160)
        self.assertEqual(PARSER["split_registrar_course_title"](th + " " + en), (th, en))

    def test_uses_internship_credit_instead_of_pool_total(self):
        lines = [
            "วิชาภาคปฏิบัติ/วิชาเลือก 9 หน่วยกิต",
            "ค.396 ฝึกปฏิบัติงานทางคณิตศาสตร์ 1 (ไม่น้อยกว่า 150 ชั่วโมง)",
            "MA396 Practical Experiences in Mathematics",
        ]
        match = PARSER["nearby_course_credit"](lines, 2)
        self.assertIsNotNone(match)
        self.assertEqual(match.group("credits"), "1")

    def test_uses_finance_internship_credit(self):
        lines = [
            "กง.399 การฝึกงานด้านการเงิน 3 (ฝึกงานไม่น้อยกว่า 135 ชั่วโมงต่อภาคการศึกษา)",
            "FN399 Internship in Finance",
        ]
        match = PARSER["nearby_course_credit"](lines, 1)
        self.assertIsNotNone(match)
        self.assertEqual(match.group("credits"), "3")

    def test_does_not_borrow_pool_total_for_unreadable_course_credit(self):
        lines = [
            "วิชาเลือก 9 หน่วยกิต",
            "ค.396 ฝึกปฏิบัติงานทางคณิตศาสตร์",
            "MA396 Practical Experiences in Mathematics",
        ]
        self.assertIsNone(PARSER["nearby_course_credit"](lines, 2))

    def test_uses_credit_below_the_english_row_before_the_pool_total_above(self):
        lines = [
            "วิชาแกน 24 หน่วยกิต",
            "สก.200 วิทยาศาสตร์ข้อมูลสำหรับชีวิตประจำวัน",
            "CI200 Data Science for Everyday Life",
            "3 (3-0-6)",
        ]
        match = PARSER["nearby_course_credit"](lines, 2)
        self.assertIsNotNone(match)
        self.assertEqual(match.group("credits"), "3")


if __name__ == "__main__":
    unittest.main()

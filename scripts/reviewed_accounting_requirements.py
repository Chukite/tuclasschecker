"""Thai BAcc2566 single-major groups from its own current curriculum table."""
import json


def build_accounting_requirements(root, rows, g, req, ge_pool, ge_100):
    d = json.loads((root / 'scripts/curriculum-accounting-reviewed-structure.json').read_text(encoding='utf-8'))
    catalog = {c['code']: c for c in rows[d['sourceDocument']]}
    for key in ['core', 'major', 'geFixed', 'geChoice', 'majorChoice', 'electives']:
        assert set(d[key]) <= catalog.keys(), (key, set(d[key]) - catalog.keys())
    assert sum(catalog[c]['credits'] for c in d['core']) == 42
    assert sum(catalog[c]['credits'] for c in d['major']) == 33
    fixed = d['core'] + d['major'] + d['geFixed']
    world, science = ['TU101', 'TU109'], ['TU103', 'TU107']
    choice = lambda codes: [{'nameTh': c, 'nameEn': c, 'courseCodes': [c]} for c in codes]
    groups = [
        g('bacc-thai-ge', 'วิชาศึกษาทั่วไป', 'General education', 30),
        g('bacc-thai-world', 'ความเท่าทันโลกและสังคม (เลือก1)', 'World and society (choose1)', 3,
          'bacc-thai-ge', world, isSelectablePool=True, exclusiveCourseGroups=choice(world)),
        g('bacc-thai-communication', 'สุนทรียะและการสื่อสาร', 'Aesthetics and communication', 12,
          'bacc-thai-ge', ['TU102', 'TU106', 'LAS101', 'EL105']),
        g('bacc-thai-science', 'คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี (เลือก1)', 'Mathematics, science and technology (choose1)', 3,
          'bacc-thai-ge', science, isSelectablePool=True, exclusiveCourseGroups=choice(science)),
        g('bacc-thai-wellbeing', 'สุขภาวะและทักษะแห่งอนาคต', 'Wellbeing and future skills', 6,
          'bacc-thai-ge', ['EL125', 'EL295']),
        g('bacc-thai-service', 'บริการสังคมและการเรียนรู้จากการปฏิบัติ', 'Social service and practice', 3,
          'bacc-thai-ge', ['TU100']),
        g('bacc-thai-ge-extra', 'ศึกษาทั่วไปเลือกเพิ่มเติม', 'Additional eligible general education', 3,
          'bacc-thai-ge', sorted(set(ge_pool + d['geChoice']) - set(d['geFixed'])), priority=10,
          excludeCourseCodes=fixed),
        g('bacc-thai-specialized', 'วิชาเฉพาะ', 'Specialized courses', 99),
        g('bacc-thai-core', 'วิชาแกนร่วมบังคับ', 'Compulsory common core', 42, 'bacc-thai-specialized', d['core']),
        g('bacc-thai-major', 'วิชาเอก', 'Accounting major', 36, 'bacc-thai-specialized'),
        g('bacc-thai-major-fixed', 'วิชาเอกบังคับ', 'Compulsory accounting major', 33, 'bacc-thai-major', d['major']),
        g('bacc-thai-major-choice', 'วิชาเอกเลือก (เลือก1)', 'Major elective (choose1)', 3, 'bacc-thai-major',
          d['majorChoice'], priority=100, isSelectablePool=True, exclusiveCourseGroups=choice(d['majorChoice'])),
        g('bacc-thai-optional', 'วิชาเลือก (อย่างน้อย7วิชา21หน่วยกิต)', 'Electives (at least7 courses,21 credits)', 21,
          'bacc-thai-specialized', d['electives'], priority=20, isSelectablePool=True, excludeCourseCodes=fixed),
        g('bacc-thai-free', 'เลือกเสรีนอกสาขาวิชาเอก', 'Free electives outside accounting', 6,
          excludeCourseCodes=sorted(set(ge_100 + d['geFixed'] + d['geChoice'])), excludeCoursePrefixes=['AC']),
    ]
    requirements = [
        req('bacc-thai-core-required', 'วิชาแกนร่วมบังคับ', 'Compulsory common core', d['core'], 'bacc-thai-core'),
        req('bacc-thai-major-required', 'วิชาเอกบังคับ', 'Compulsory accounting major', d['major'], 'bacc-thai-major-fixed'),
        req('bacc-thai-world-required', 'ศึกษาทั่วไป (เลือก1)', 'General education (choose1)', world, 'bacc-thai-world', 1),
        req('bacc-thai-science-required', 'ศึกษาทั่วไป (เลือก1)', 'General education (choose1)', science, 'bacc-thai-science', 1),
        req('bacc-thai-major-choice-required', 'วิชาเอกเลือก (เลือก1)', 'Major elective (choose1)', d['majorChoice'], 'bacc-thai-major-choice', 1),
        req('bacc-thai-optional-count', 'วิชาเลือกอย่างน้อย7วิชา', 'At least7 elective courses', d['electives'], 'bacc-thai-optional', 7),
    ]
    for suffix, codes in [('communication', ['TU102', 'TU106', 'LAS101', 'EL105']),
                          ('wellbeing', ['EL125', 'EL295']), ('service', ['TU100'])]:
        requirements.append(req('bacc-thai-' + suffix + '-required', 'ศึกษาทั่วไปบังคับ',
                                'Compulsory general education', codes, 'bacc-thai-' + suffix))
    minor = {
        'id': 'bacc-thai-approved-minor', 'nameTh': 'วิชาโทที่เลือก (ต้องตรวจโครงสร้างวิชาโท)',
        'nameEn': 'Selected minor (verify its complete structure)', 'kind': 'minor',
        'replaceRequirementGroupIds': ['bacc-thai-optional'],
        'requirementGroups': [
            g('bacc-thai-optional', 'วิชาโทและวิชาเพิ่มเติม', 'Minor and supplementary electives', 21, 'bacc-thai-specialized'),
            g('bacc-thai-minor-nonoverlap', 'วิชาโทที่ไม่นับซ้ำกับวิชาเอก', 'Minor credits not counted in the accounting major', 15,
              'bacc-thai-optional', excludeCourseCodes=fixed),
            g('bacc-thai-minor-supplement', 'วิชาโทเพิ่มเติมหรือวิชาเลือกบัญชี', 'Remaining minor or accounting electives', 6,
              'bacc-thai-optional', d['electives'], allowManualOutsideCourses=True, excludeCourseCodes=fixed),
        ],
    }
    return {d['programId']: {
        'totalCredits': 135, 'curriculumYear': '2566', 'useExplicitRequirementGroupsOnly': True,
        'courseCategoryReview': {'requiredCourseCodes': fixed},
        'requirementGroups': groups, 'requirements': requirements, 'focusOptions': [minor],
        'sourceNoteEn': 'Thai BAcc2566 single-major route135: GE30+common core42+compulsory accounting33+major elective3+electives/minor21+free6. Choose one of TU101/109 and TU103/107; another eligible unused GE course adds3 credits. The electives route requires at least7 courses and21 credits. Major seminar courses can also belong to the21-credit elective pool, but a course counts once; assign an additional seminar to that pool. The selected-minor route requires its complete approved structure, at least15 credits not double-counted with accounting major requirements, and supplementary minor/accounting electives to21. Its individual compulsory courses and grade conditions must be confirmed separately. Incomplete-minor conversion requires at least3 minor courses/9 credits. Free electives exclude accounting-major courses and GE100. BA343–348 need ACC approval. Major grades, GPA, placement/substitution, transfers, cohort applicability and double-major150–159 routes require separate checks.',
        'sourceNoteTh': 'บัญชีบัณฑิต2566 แผนเอกเดี่ยว135หน่วยกิต: GE30 แกนร่วม42 เอกบังคับ33 เอกเลือก3 เลือก/โท21 เสรี6 เลือกTU101/109และTU103/107อย่างละ1 และGEที่ใช้ได้ซึ่งยังไม่นับอีก3หน่วยกิต แผนวิชาเลือกต้องอย่างน้อย7วิชาและ21หน่วยกิต วิชาสัมมนาในกลุ่มเอกเลือกนับเป็นวิชาเลือก21ได้ด้วยแต่ห้ามนับวิชาเดียวซ้ำ ให้จัดวิชาสัมมนาเพิ่มเติมเข้ากลุ่มเลือก แผนวิชาโทต้องครบโครงสร้างโทที่อนุมัติ มีหน่วยกิตไม่ซ้ำวิชาเอกอย่างน้อย15และเพิ่มโท/เลือกบัญชีให้ครบ21 ต้องตรวจวิชาบังคับและเกรดของโทแยก หากโทยังไม่ครบจะเปลี่ยนนับเป็นเลือกได้เมื่อเรียนโทแล้วอย่างน้อย3วิชา9หน่วยกิต เสรีห้ามวิชาในเอกบัญชีและGE100 BA343–348ต้องอนุมัติACC ต้องตรวจเกรด GPA ภาษา การเทียบโอน รุ่นเข้า และแผนเอกคู่150–159แยก',
    }}

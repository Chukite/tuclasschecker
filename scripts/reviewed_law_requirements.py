"""Regular2566 Law degree: six specializations or broad law electives."""
import copy
import json


def build_law_requirements(root, rows, g, req):
    source = json.loads((root / 'scripts/curriculum-law-reviewed-structure.json').read_text(encoding='utf-8'))
    doc = source['sourceDocument']
    own = {c['code']: c for c in rows[doc]}
    fixed = sorted(c['code'] for c in rows[doc] if c['category'] == 'required'
                   and c['code'].startswith('LA') and c['code'] != 'LA150')
    practice = ['LA470', 'LA471', 'LA472']
    ge_codes = sorted(c for codes in source['generalEducationCategoryCodes'].values() for c in codes)
    legal = source['legalElectiveCodes']
    assert len(fixed) == 25 and sum(own[c]['credits'] for c in fixed) == 71
    assert len(set(ge_codes)) == 191 and len(legal) == 146
    groups = [
        g('law-regular-general', 'วิชาศึกษาทั่วไป', 'General education', 30, cs=ge_codes, priority=40, isSelectablePool=True),
        g('law-regular-specialized', 'วิชาเฉพาะ', 'Specialized courses', 92),
        g('law-regular-core', 'วิชาแกน', 'Core courses', 74, 'law-regular-specialized', fixed + practice, priority=130,
          courseCreditLimits=[{'courseCodes': practice, 'maximumCredits': 3}]),
        g('law-regular-electives', 'วิชาเลือกทางกฎหมาย', 'Law electives', 18, 'law-regular-specialized', legal,
          priority=80, isSelectablePool=True),
        g('law-regular-free', 'วิชาเลือกเสรี', 'Free electives', 6),
    ]
    wellbeing = req('law-regular-ge-wellbeing', 'สุขภาวะและทักษะแห่งอนาคตอย่างน้อย1วิชา3หน่วยกิต',
                    'Well-being and future skills: at least one course and3 credits',
                    source['generalEducationCategoryCodes']['4'], 'law-regular-general', 1)
    wellbeing['requiredCredits'] = 3
    requirements = [
        req('law-regular-fixed', 'วิชาแกนบังคับ', 'Compulsory core courses', fixed, 'law-regular-core'),
        req('law-regular-practice', 'วิชาแกนภาคปฏิบัติเลือก1วิชา', 'Practical core: choose one course', practice, 'law-regular-core', 1),
        req('law-regular-ge-fixed', 'วิชาศึกษาทั่วไปบังคับ', 'Compulsory general education', ['LA150', 'TU103', 'TU100'], 'law-regular-general'),
        req('law-regular-ge-communication', 'สุนทรียะและการสื่อสารเลือก1จาก4วิชา', 'Aesthetics and communication: choose one of four',
            ['TU102', 'TU106', 'LAS101', 'EL105'], 'law-regular-general', 1),
        wellbeing,
    ]
    focuses = [{
        'id': 'law-no-specialization', 'nameTh': 'ไม่เลือกสาขาความเชี่ยวชาญ', 'nameEn': 'No specialization', 'kind': 'route',
        'descriptionTh': 'รูปแบบที่2: เลือกวิชาทางกฎหมายได้18หน่วยกิต โดยไม่ต้องครบสาขาความเชี่ยวชาญใด',
        'descriptionEn': 'Form2:18 credits of law electives without completing a legal specialization.',
    }]
    for field in source['specializations']:
        prefix = 'law-' + field['id']
        fixed_credits = 3 * len(field['fixed'])
        choice_credits = 18 - fixed_credits
        parent = 'law-regular-electives'
        field_groups = [
            g(parent, 'วิชาเฉพาะด้าน: '+field['nameTh'], 'Specialization: '+field['nameEn'], 18,
              'law-regular-specialized', field['fixed'] + field['choices']),
            g(prefix+'-fixed', 'วิชาบังคับสาขา', 'Required specialization courses', fixed_credits, parent, field['fixed'], priority=150),
            g(prefix+'-choices', 'วิชาบังคับเลือกสาขา', 'Designated specialization choices', choice_credits, parent, field['choices'],
              priority=120, requiredCourses=choice_credits//3, isSelectablePool=True),
        ]
        field_requirements = [
            req(prefix+'-fixed', 'วิชาบังคับสาขาครบทุกวิชา', 'All required specialization courses', field['fixed'], prefix+'-fixed'),
            req(prefix+'-choices', 'บังคับเลือกสาขา'+str(choice_credits)+'หน่วยกิต', 'Specialization choices: '+str(choice_credits)+' credits',
                field['choices'], prefix+'-choices', choice_credits//3),
        ]
        field_requirements[-1]['requiredCredits'] = choice_credits
        focuses.append({
            'id': prefix+'-specialization', 'nameTh': field['nameTh'], 'nameEn': field['nameEn'], 'kind': 'concentration',
            'descriptionTh': 'รูปแบบที่1: บังคับสาขา'+str(fixed_credits)+'และบังคับเลือก'+str(choice_credits)+'หน่วยกิต',
            'descriptionEn': 'Form1: '+str(fixed_credits)+' required specialization credits plus '+str(choice_credits)+' designated-choice credits.',
            'replaceRequirementGroupIds': [parent], 'requirementGroups': field_groups, 'requirements': field_requirements,
        })
    definition = {
        'sourceDocument': doc, 'curriculumYear': '2566', 'totalCredits': 128, 'useExplicitRequirementGroupsOnly': True,
        'courseCategoryReview': {'requiredCourseCodes': fixed + ['LA150', 'TU103', 'TU100']},
        'requirementGroups': groups, 'requirements': requirements, 'focusOptions': focuses,
        'sourceNoteTh': 'หลักสูตรภาคปกติ2566 รวม128=GE30+เฉพาะ92(แกน74+เลือกกฎหมาย18)+เสรี6 เลือกไม่ระบุสาขาหรือหนึ่งใน6สาขาให้ตรง แพ่ง/อาญา/มหาชน/ระหว่างประเทศ/ยั่งยืนบังคับ3+เลือก15 พาณิชย์บังคับ9+เลือก9 GEต้องครบ5หมวดและสุขภาวะอย่างน้อย1วิชา3หน่วยกิต นับLA470/471/472ในแกนได้เพียงหนึ่งวิชา รายวิชาเพิ่มเติมเก็บแหล่งที่มาทะเบียนของหลักสูตรเดียวกัน ต้องตรวจเกรด GPA วิชาบังคับก่อนและเงื่อนไขรับรองอื่นเพิ่มเติม ภาคบัณฑิต92เป็นอีกโครงสร้างหนึ่ง',
        'sourceNoteEn': 'Own regular2566 curriculum:128=GE30+specialized92(core74+law electives18)+free6. Choose no specialization or one of six legal specializations. Civil/criminal/public/international/sustainable development require3 fixed+15 designated-choice credits; commercial requires9+9. GE covers all five categories, including one wellbeing course of at least3 credits. Only one LA470/LA471/LA472 counts in the core; other approved free placement remains separate. The final primary elective page and LA383/LA392 identities are restored. Broad law and GE supplements retain exact same-program2566 Registrar provenance and do not expand specialization pools. Grades/GPA, prerequisites, approved equivalents and other graduation conditions remain separate checks. Graduate-entry92 is a different structure and is not applied here.',
    }
    return {id: copy.deepcopy(definition) for id in ['law-847d8d25bfdf', 'law-93b780c4a1fb']}

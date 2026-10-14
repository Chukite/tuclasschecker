"""Fine Arts own GE areas and the two named Theatre minor structures."""
import json


def apply_fine_arts_options(root, data, rows, g, req):
    reviewed = json.loads((root / 'scripts/curriculum-fine-arts-reviewed-options.json').read_text(encoding='utf-8'))['documents']
    labels = [
        ('world', 'ความเท่าทันโลกและสังคม', 'World and society'),
        ('communication', 'สุนทรียะและทักษะการสื่อสาร', 'Aesthetics and communication'),
        ('science', 'คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี', 'Mathematics, science and technology'),
        ('wellbeing', 'สุขภาวะและทักษะแห่งอนาคต', 'Wellbeing and future skills'),
        ('service', 'บริการสังคมและการเรียนรู้จากการปฏิบัติ', 'Social service and practice'),
    ]
    for pid, prefix, document in [
        ('fine-arts-dcd7ee987ff5', 'theatre', 'Fine-Arts/Theatre-2566-Current-Curriculum.pdf'),
        ('fine-arts-7384647700c1', 'tfd-textile', 'Fine-Arts/Textile-and-Fashion-Design-Curriculum.pdf'),
        ('fine-arts-ebf62fa28284', 'tfd-fashion', 'Fine-Arts/Textile-and-Fashion-Design-Curriculum.pdf'),
    ]:
        own = reviewed[document]
        program = data[pid]
        catalog = {course['code']: course for course in rows[document]}
        assert set(own['generalEducationCodes']) <= catalog.keys()
        # Own major courses printed in the shared communication list cannot
        # be used as GE by students of that major (own appendix footnote).
        own_major = {code for group in program['requirementGroups']
                     if group['id'].endswith(('-faculty', '-common', '-major', '-compulsory', '-electives', '-emphasis'))
                     for code in group.get('courseCodes', [])}
        overlap = sorted((own_major & set(own['areas']['2'])) | set(own.get('facultyGEExcludedCodes', [])))
        ge_id = prefix + '-ge'
        program['requirementGroups'] = [group for group in program['requirementGroups'] if group['id'] != ge_id]
        program['requirementGroups'].insert(0, g(ge_id, 'วิชาศึกษาทั่วไป', 'General education', 30,
                                                cs=own['generalEducationCodes'], priority=0,
                                                isSelectablePool=True, excludeCourseCodes=overlap,
                                                childCreditsAreMinimums=True))
        for number, (key, th, en) in enumerate(labels, 1):
            codes = sorted(set(own['areas'][str(number)]) - set(overlap))
            group_id = ge_id + '-' + key
            # The source specifies one course, not a three-credit quota in
            # every area. Sports courses can supply just one credit.
            program['requirementGroups'].append(g(group_id, th + ' (อย่างน้อย1วิชา)', en + ' (at least one course)',
                                                  1, ge_id, codes, priority=10, isSelectablePool=True))
            program['requirements'].append(req(group_id + '-required', th + ' (อย่างน้อย1วิชา)',
                                               en + ' (at least one course)', codes, group_id, 1))
        for group in program['requirementGroups']:
            if group['id'] in [prefix + '-free', 'theatre-minor']:
                group['excludeCourseCodes'] = sorted(set(group.get('excludeCourseCodes', []) + own['ge100']))
        program['useExplicitRequirementGroupsOnly'] = True
        program['sourceNoteEn'] += ' Own appendix lists 202 GE identities; choose 30 credits and at least one course in each of five areas. Sports retain 1 credit. Own starred faculty footnotes exclude TFD102/TU116 as GE; TFD102 remains compulsory common credit for Textile/Fashion. Own communication-area major overlaps and GE100 placements in minor/free blocks are excluded. Enrollment, placement, prerequisites, ACC and cohort applicability still require confirmation.'
        program['sourceNoteTh'] += ' ภาคผนวกของหลักสูตรระบุรหัสศึกษาทั่วไป202วิชา เลือกให้ครบ30หน่วยกิตและอย่างน้อย1วิชาในแต่ละหมวดทั้ง5หมวด กีฬาคงหน่วยกิต1ตามตาราง เชิงอรรถห้ามนักศึกษาศิลปกรรมศาสตร์ใช้TFD102/TU116เป็นGE แต่TFD102ยังเป็นวิชาแกนบังคับของพัสตราภรณ์ ห้ามวิชาในเอกที่ซ้ำหมวดสุนทรียะฯ และห้ามGE100ในวิชาโท/เลือกเสรี ต้องตรวจการอนุมัติลงทะเบียน พื้นฐาน บังคับก่อน ACC และรุ่นเข้าแยก'
        if prefix != 'theatre':
            continue
        minor_id = 'theatre-minor'
        exclude = own['ge100']
        general = {'id': 'theatre-general-electives', 'nameTh': 'วิชาเลือก/โทเสรี', 'nameEn': 'General electives',
                   'kind': 'route', 'replaceRequirementGroupIds': [minor_id],
                   'requirementGroups': [g(minor_id, 'วิชาเลือก/โทเสรี', 'General electives', 15,
                                           'theatre-specialized', excludeCourseCodes=exclude,
                                           allowManualOutsideCourses=True)],
                   'descriptionTh': 'อย่างน้อย15หน่วยกิต จากไม่เกิน4รหัสสาขาวิชา ต้องตรวจจำนวนรหัสสาขาวิชาและการอนุมัติ',
                   'descriptionEn': 'At least 15 credits from at most four subject fields. Field count and outside-course approval need separate checks.'}
        focuses = [general]
        for key, th, en in [('dance', 'นาฏยศิลป์ไทย', 'Thai Dance'), ('music', 'ดนตรี', 'Music')]:
            fixed, options = own[key + 'Fixed'], own[key + 'Options']
            # The named Dance minor expressly requires DA120 even though the
            # shared appendix also makes it GE100. Follow that specific row,
            # flag the conflict, and keep the general/free bans elsewhere.
            minor_exclude = sorted(set(exclude) - set(fixed))
            fixed_id, option_id = minor_id + '-' + key + '-fixed', minor_id + '-' + key + '-options'
            focuses.append({'id': 'theatre-' + key + '-minor', 'nameTh': 'วิชาโท' + th, 'nameEn': en + ' minor',
                            'kind': 'minor', 'replaceRequirementGroupIds': [minor_id],
                            'requirementGroups': [
                                g(minor_id, 'วิชาโท' + th, en + ' minor', 15, 'theatre-specialized',
                                  fixed + options, priority=0, excludeCourseCodes=minor_exclude),
                                g(fixed_id, 'วิชาโทบังคับ', 'Compulsory minor course', 3, minor_id, fixed, priority=100),
                                g(option_id, 'วิชาโทเลือกอย่างน้อย4วิชา', 'At least four minor options', 12,
                                  minor_id, options, priority=90, isSelectablePool=True)],
                            'requirements': [req(fixed_id + '-required', 'วิชาโทบังคับ', 'Compulsory minor course', fixed, fixed_id),
                                             req(option_id + '-required', 'วิชาโทเลือกอย่างน้อย4วิชา', 'At least four minor options', options, option_id, 4)]})
        focuses.append({'id': 'theatre-approved-outside-minor', 'nameTh': 'วิชาโทอื่นที่อนุมัติ', 'nameEn': 'Other approved minor',
                        'kind': 'minor', 'replaceRequirementGroupIds': [minor_id],
                        'requirementGroups': [g(minor_id, 'วิชาโทอื่นที่อนุมัติ', 'Other approved minor', 15,
                                               'theatre-specialized', excludeCourseCodes=exclude, allowManualOutsideCourses=True)],
                        'descriptionTh': 'ต้องครบโครงสร้างวิชาโทที่อนุมัติ รวมทั้งวิชาเพิ่มให้ครบ15หน่วยกิตและเงื่อนไขทดแทนภาษาอังกฤษที่ใช้กับตน',
                        'descriptionEn': 'Verify the complete approved minor, any credits needed to reach 15, and applicable English-minor substitutions.'})
        program['focusOptions'] = focuses
        program['sourceNoteEn'] += ' Own pp22–25 name Dance (DA120 plus four of eight options) and Music (MU200 plus four of eighteen options) minors. The named Dance requirement permits DA120 in that minor; this conflicts with the appendix general GE100 minor ban and requires faculty clarification. DA120 stays excluded from general electives and free credits. Other minors, at most four elective subject fields, English-minor substitutions and grade/GPA conditions still need individual review.'
        program['sourceNoteTh'] += ' หน้า22–25ระบุโทนาฏยศิลป์ไทย: DA120และเลือกอย่างน้อย4จาก8วิชา และโทดนตรี: MU200และเลือกอย่างน้อย4จาก18วิชา นับDA120เฉพาะโทนาฏยศิลป์ตามข้อบังคับที่ระบุ แต่ขัดกับข้อห้ามGE100ในวิชาโทของภาคผนวก ต้องขอคำชี้แจงจากคณะ ยังห้ามDA120ในวิชาเลือกทั่วไปและเสรี โทอื่น จำนวนรหัสสาขาวิชาไม่เกิน4 การทดแทนโทภาษาอังกฤษ และเกรด/GPAต้องตรวจแยก'

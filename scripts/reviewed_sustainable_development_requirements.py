"""Sustainable Development Technology2566 approved138-credit structure."""


def build_sustainable_development_requirements(rows,g,req,ge_100):
    doc='Official-Web-Source-Pages/Registrar-Science-Sustainable-Development-Technology-2566.html'
    catalog={c['code']:c for c in rows[doc]}
    select=lambda prefix:sorted(c['code'] for c in catalog.values() if c['groupTh'].startswith(prefix))
    ge='EL105 LAS101 SC123 TU201 EL296'.split();foundation=select('2.1 ')
    base=select('2.2.1 ');practice=select('2.2.2 ');fixed=ge+foundation+base+practice
    options=sorted(set(select('2.3.2 ')+['RT277','RT296','RT366']))
    # The coded Registrar heading has a fourth numeric component.
    options=sorted(set(c['code'] for c in catalog.values() if c['groupTh'].startswith('2.3.2.'))|{'RT277','RT296','RT366'})
    ge_options=select('1.2.');world=select('1.2.1 ');service=select('1.2.5 ')
    assert len(catalog)==272 and len(fixed)==39 and len(options)==28
    assert sum(catalog[c]['credits'] for c in fixed)==99
    groups=[g('sdt-ge','วิชาศึกษาทั่วไป','General education',30),
            g('sdt-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Compulsory GE',15,'sdt-ge',ge,priority=120),
            g('sdt-ge-options','วิชาศึกษาทั่วไปเพิ่มเติมครบเงื่อนไขหมวด','Additional GE with category requirements',15,'sdt-ge',ge_options,priority=90,isSelectablePool=True),
            g('sdt-specialized','วิชาเฉพาะ','Specialized courses',102),
            g('sdt-foundation','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundations',12,'sdt-specialized',foundation,priority=120),
            g('sdt-major','วิชาบังคับ','Compulsory major courses',72,'sdt-specialized'),
            g('sdt-major-foundation','พื้นฐานเพื่อการพัฒนายั่งยืน','Sustainable development foundations',57,'sdt-major',base,priority=120),
            g('sdt-practice','การจัดการและบูรณาการเพื่อการพัฒนายั่งยืน','Management and integrated sustainable development',15,'sdt-major',practice,priority=120),
            g('sdt-options','วิชาโทหรือวิชาเลือก','Minor or program electives',18,'sdt-specialized',options,priority=100,isSelectablePool=True),
            g('sdt-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
    requirements=[req('sdt-'+key+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'sdt-'+key)
                  for key,cs in [('ge-fixed',ge),('foundation',foundation),('major-foundation',base),('practice',practice)]]
    requirements += [req('sdt-ge-world-required','GEเพิ่มหมวดโลกและสังคมอย่างน้อย1วิชา','At least one additional global awareness course',world,'sdt-ge-options',1),
                     req('sdt-ge-service-required','GEเพิ่มหมวดบริการสังคมอย่างน้อย1วิชา','At least one additional social-service course',service,'sdt-ge-options',1)]
    focuses=[{'id':'sdt-approved-outside','nameTh':'วิชาโทหรือเลือกนอกสาขาที่ได้รับอนุมัติ','nameEn':'Approved outside minor or electives','kind':'minor',
              'replaceRequirementGroupIds':['sdt-options'],
              'requirementGroups':[g('sdt-options','วิชาโทหรือเลือกนอกสาขาที่ได้รับอนุมัติ','Approved outside minor or electives',18,'sdt-specialized',
                                      allowManualOutsideCourses=True,excludeCourseCodes=fixed+ge_100)]}]
    return {'science-f10c8e66323f':{'totalCredits':138,'curriculumYear':'2566','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,'focusOptions':focuses,
        'sourceNoteEn':'Approved Sustainable Development Technology2566:138=GE30+specialized102(foundations12+compulsory72+minor/electives18)+free6. GE has five fixed courses15credits and at least15 additional credits including at least one global-awareness course and one social-service course. All28 major courses72credits are compulsory. RT291 is1credit/at least180 field hours; RT391 is1credit/at least240 hours. The28 listed major electives include RT277, RT296 and RT366 even though their retained Registrar row appears in a GE heading; credits count once and may be reassigned. The four elective headings form one pool. Approved outside electives may span no more than four subjects; an outside minor follows its own rules and remaining credits must be English courses. The PDF section about taking this subject as a minor describes students from other programs and is not an additional degree requirement. The96-credit diploma exit is separate from the138-credit bachelor degree. Free electives exclude GE100. Outside-subject counting, minor/English eligibility, grades/GPA, hours, language, equivalence and other cohort/graduation rules require separate confirmation.',
        'sourceNoteTh':'เทคโนโลยีเพื่อการพัฒนายั่งยืน2566 รวม138: GE30 เฉพาะ102(พื้นฐาน12 บังคับ72 โท/เลือก18) เสรี6 GEบังคับ5วิชา15และเพิ่มอย่างน้อย15โดยมีหมวดโลก/สังคมและบริการสังคมอย่างน้อยหมวดละ1วิชา เอก28วิชา72เป็นบังคับ RT291มี1หน่วยกิตอย่างน้อย180ชั่วโมง RT391มี1หน่วยกิตอย่างน้อย240ชั่วโมง เอกเลือก28วิชารวมRT277 RT296 RT366แม้รายการทะเบียนอยู่ใต้GE ให้นับครั้งเดียวและจัดกลุ่มตามสิทธิ์ได้ กลุ่มเอกเลือก4หัวข้อเป็นรายการรวม โทภายนอกตามโครงสร้างของโทและส่วนเหลือเรียนอังกฤษ; เลือกภายนอกได้ไม่เกิน4สาขา หัวข้อเรียนสาขานี้เป็นโทใช้สำหรับนักศึกษานอกสาขา ไม่ใช่บังคับปริญญานี้ อนุปริญญา96เป็นทางออกแยกจากปริญญาตรี138 เสรีห้ามGE100 ต้องตรวจจำนวนสาขาภายนอก โท/อังกฤษ เกรดGPA ชั่วโมง ภาษา เทียบโอนและเงื่อนไขรุ่น/จบแยก'}}

"""Arts Administration new2568, own faculty PDFpp12–18,29,48."""
def build_arts_administration_requirements(rows,g,req,ge_100):
    doc='Fine-Arts/Arts-Administration-Curriculum.pdf';p='arts-admin';catalog={c['code']:c for c in rows[doc]}
    categories=[('world','ความเท่าทันโลกและสังคม','World and society','TU101 TU109 AS125 TU121'.split()),
                ('communication','สุนทรียะและการสื่อสาร','Aesthetics and communication','TU102 TU106 TU115'.split()),
                ('science','คณิตศาสตร์วิทยาศาสตร์และเทคโนโลยี','Mathematics science and technology','TU103 TU107 TU153'.split()),
                ('wellbeing','สุขภาวะและทักษะแห่งอนาคต','Wellbeing and future skills','TU108 TU201 TU202 TU241'.split()),
                ('service','บริการสังคมและการเรียนรู้จากการปฏิบัติ','Service and experiential learning','TU100 TU200 TU300'.split())]
    ge=[c for *_,cs in categories for c in cs]
    specifications=[('history','ประวัติศาสตร์ศิลปะและสุนทรียศาสตร์','Art history and aesthetics',15,'AAD201 AAD202 AAD203 AAD204 AAD301'.split()),
                    ('management','การบริหารจัดการศิลปะ','Arts administration',30,'AAD211 AAD212 AAD311 AAD312 AAD313 AAD314 AAD315 AAD316 AAD411 AAD412'.split()),
                    ('society','ศิลปะในบริบทสังคมวัฒนธรรม','Arts in social and cultural contexts',18,'AAD321 AAD322 AAD323 AAD421 AAD422 AAD423'.split()),
                    ('english','ภาษาอังกฤษสำหรับการบริหารจัดการศิลปะ','English for arts administration',9,'AAD231 AAD232 AAD331'.split()),
                    ('practice','ปฏิบัติการบริหารจัดการศิลปะ','Professional practice and thesis',9,'AAD541 AAD542'.split())]
    fixed=[c for *_,cs in specifications for c in cs];options='AAD357 AAD358 AAD457 AAD367 AAD368 AAD467 AAD377 AAD378 AAD477 AAD387 AAD388 AAD487 AAD397 AAD398 AAD497'.split()
    assert len(catalog)==58 and set(catalog)==set(ge+fixed+options)
    for *_,credits,cs in specifications:assert sum(catalog[c]['credits'] for c in cs)==credits
    groups=[g(p+'-ge','ศึกษาทั่วไปครบ5หมวด','General education across all five categories',30,cs=ge,priority=60,isSelectablePool=True),
            g(p+'-specialized','วิชาเฉพาะ','Specialized courses',90),g(p+'-compulsory','วิชาบังคับ','Compulsory courses',81,p+'-specialized')]
    requirements=[req(p+'-ge-'+s,th+'อย่างน้อย1วิชา',en+' (at least one)',cs,p+'-ge',1) for s,th,en,cs in categories]
    for s,th,en,n,cs in specifications:
        groups.append(g(p+'-'+s,th,en,n,p+'-compulsory',cs,priority=140));requirements.append(req(p+'-'+s+'-required',th+'ครบทุกวิชา',en+' (all courses)',cs,p+'-'+s))
    groups += [g(p+'-options','วิชาเลือก3วิชาจากทุกกลุ่ม','Any three electives across the published areas',9,p+'-specialized',options,priority=100,isSelectablePool=True,requiredCourses=3),
               g(p+'-free','วิชาเลือกเสรี','Free electives',6,cs=options,priority=30,allowManualOutsideCourses=True,excludeCourseCodes=sorted(set(ge_100)|{c for c in ge if c[-3]=='1'}))]
    requirements.append(req(p+'-options-required','วิชาเลือกครบ3วิชา','Complete any three elective courses',options,p+'-options',3))
    assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==126
    return {'fine-arts-45aec0bdff56':{'totalCredits':126,'curriculumYear':'2568','sourceDocument':doc,'useExplicitRequirementGroupsOnly':True,'requirements':requirements,'requirementGroups':groups,
        'courseCategoryReview':{'requiredCourseCodes':fixed,'includeCourseCodes':list(catalog)},
        'sourceNoteTh':'หลักสูตรใหม่2568รวม126=GE30+เฉพาะ90(บังคับ81+เลือก3วิชา9)+เสรี6 GEเลือกจากรายการของหลักสูตรให้ครบ5หมวด ไม่ได้บังคับทุกวิชา บังคับ26วิชา81แบ่งประวัติศาสตร์/สุนทรียศาสตร์15 บริหาร30 บริบทสังคมวัฒนธรรม18 อังกฤษ3วิชา9 ปฏิบัติการ9(AAD541ฝึกงานหนึ่งภาค6+AAD542ศิลปนิพนธ์3) ตารางหน้า17ไม่พิมพ์หน่วยกิตAAD231/232แต่คำอธิบายหน้า29และแผนหน้า20ยืนยันวิชาละ3 เลือก3วิชาได้ข้าม5กลุ่มวิชาเลือก ไม่ได้บังคับเลือกหนึ่งกลุ่มทั้งชุด เสรีห้ามGE100 ต้องGPA≥2และผ่านเงื่อนไขคณะ/มหาวิทยาลัย ระบบทะเบียน10022610ยืนยันตัวหลักสูตร2568แต่ยังไม่มีตารางวิชา ต้องตรวจเกรด ฝึกงานจริง รุ่นนักศึกษาและเงื่อนไขเพิ่มเติม',
        'sourceNoteEn':'Own new2568 faculty PDFpp12–18:126=GE30+specialized90(compulsory81+any three elective courses9)+free6. GE requires at least one course from each of five own-listed categories; none of its individual options is universally compulsory.26 compulsory courses81=art history/aesthetics15+administration30+social/cultural18+three English courses9+practice9(AAD5416 one-semester internship and AAD5423 thesis). Tablep17 omits the AAD231/232 credit cells; own definitionsp29 and study planp20 explicitly confirm3 each. Any three electives may cross the five published elective headings; no whole-track restriction is invented. Free electives exclude100-level GE. Graduation requires GPA>=2, learning outcomes and other faculty/university conditions(p48). Registrar10022610 confirms separate2568 identity but has no course table. Actual grades, internship, cohort and conditions require separate checks.'}}

"""Own2566 Management Mathematics121-credit degree tables, PDFpp8–13."""

def build_management_mathematics_requirements(rows,g,req,ge_100):
    doc='Science-and-Technology/BSc-Management-Mathematics-2566.pdf';p='management-math'
    ge='TU109 TU106 LAS101 EL105 TU131 TU142 TU154 EL115 TU100'.split()
    core='MMA101 MMA103 MMA121 MMA122 MMA200 CS104'.split()
    fixed='MMA150 MMA210 MMA221 MMA230 MMA250 MMA310 MMA311 MMA320 MMA330 MMA331 MMA340 MMA341 MMA350 MMA351 MMA352 MMA353 MMA440 BAS111 BAS211 BAS212 BAS352 BAS353'.split()
    logistics='MMA318 MMA326 MMA446 BAS350 BAS354 BAS356 BAS358 BAS359 BAS364'.split()
    data='MMA328 MMA336 MMA447 BAS213 BAS383 BAS441'.split()
    options=['TU201','TU202'];catalog={c['code']:c for c in rows[doc]}
    assert sum(catalog[c]['credits'] for c in core)==18
    assert sum(catalog[c]['credits'] for c in fixed)==52 and len(fixed)==22
    groups=[g(p+'-ge','วิชาศึกษาทั่วไป','General education',30),
            g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ9วิชา','Nine compulsory GE courses',27,p+'-ge',ge,priority=130),
            g(p+'-ge-choice','เลือกTU201หรือTU202','TU201 or TU202',3,p+'-ge',options,priority=120,isSelectablePool=True),
            g(p+'-specialized','วิชาเฉพาะ','Specialized courses',85),
            g(p+'-foundation','วิชาพื้นฐานทางวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundation',18,p+'-specialized',core,priority=130),
            g(p+'-fixed','วิชาบังคับ','Compulsory courses',52,p+'-specialized',fixed,priority=130),
            g(p+'-options','วิชาบังคับเลือกจากสองหมวด','Designated electives across the two published pools',15,p+'-specialized',logistics+data,priority=100,isSelectablePool=True),
            g(p+'-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100,allowManualOutsideCourses=True)]
    requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ9วิชา','All nine compulsory GE courses',ge,p+'-ge-fixed'),
                  req(p+'-ge-choice-required','เลือก1จากTU201/TU202','Choose one of TU201/TU202',options,p+'-ge-choice',1),
                  req(p+'-foundation-required','วิชาพื้นฐานครบ6วิชา','All six foundation courses',core,p+'-foundation'),
                  req(p+'-fixed-required','วิชาบังคับครบรวมMMA150ศูนย์หน่วยกิต','All compulsory courses, including zero-credit MMA150',fixed,p+'-fixed')]
    return {'science-235f368e8457':{'totalCredits':121,'curriculumYear':'2566','sourceDocument':doc,
            'courseCategoryReview':{'requiredCourseCodes':ge+core+fixed,'includeCourseCodes':ge+core+fixed+options+logistics+data},
            'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
            'sourceNoteTh':'หลักสูตร2566รวม121 GE30 เฉพาะ85(พื้นฐาน18 บังคับ52 บังคับเลือก15) เสรี6 ศึกษาทั่วไปบังคับ9วิชา27และเลือกTU201/TU202หนึ่งวิชา3 MMA341มี3หน่วยกิต MMA150ศูนย์หน่วยกิตยังเป็นบังคับ MMA352ฝึกงาน1อย่างน้อย240ชั่วโมง บังคับเลือก15จากรายวิชาในสองหมวดโดยไม่ระบุขั้นต่ำต่อหมวด ใบตารางใช้LAS101แต่คำอธิบายพิมพ์LAS104จึงใช้LAS101 โทภายนอกต้องครบข้อกำหนดของโทและอาจเพิ่มหน่วยกิต ไม่แทนบังคับเลือก15โดยอัตโนมัติ GEระดับ100ใช้เสรีไม่ได้ ต้องตรวจเกรดGPA ชั่วโมง โท รุ่นและเงื่อนไขจบเพิ่มเติม',
            'sourceNoteEn':'Own approved2566 PDFpp8–13:121=GE30+specialized85(foundation18+compulsory52+designated electives15)+free6. GE is nine fixed courses27 plus one of TU201/TU2023. MMA341 is3, not1; MMA1500 remains compulsory. MMA352 is1 with at least240 internship hours. Designated electives may draw from the two printed pools; no separate minimum per pool is stated. The degree table uses LAS101; its definition misprints LAS104, which is not an extra required course. An optional outside minor must complete its own15-credit structure and may increase the degree credits; it does not automatically replace designated electives. GE100 cannot count as free electives. Grades/GPA, hours, outside-minor completion, amendments and other graduation conditions require separate confirmation.'}}

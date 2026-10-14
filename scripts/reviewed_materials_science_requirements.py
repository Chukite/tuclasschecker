"""Own Materials Science2566 degree and optional minor minima, PDFpp9–16."""

def build_materials_science_requirements(rows,g,req,ge_pool):
    doc='Science-and-Technology/BSc-Materials-Science-2566.pdf';p='materials'
    ge='TU109 LAS101 EL105 TU155 TU156 TU100'.split();choice='TU201 TU202 TU209 TU301'.split()
    foundation='MA218 MA219 SC113 SC120 SC122 SC131 SC132 SC163 SC171 SC172 SC181 SC182'.split()
    fixed='MA313 MR200 MR201 MR202 MR204 MR205 MR206 MR220 MR231 MR300 MR301 MR302 MR303 MR304 MR305 MR310 MR320 MR396 MR402 MR441 MR491 MR492 MR495'.split()
    designated='MR306 MR307 MR316 MR326 MR336 MR337 MR346 MR347 MR348 MR349 MR416 MR426 MR427 MR436 MR437 MR447 CM216 CM236'.split()
    options='MR208 MR338 MR339 MR341 MR342 MR446 MR448 MR449'.split()
    catalog={c['code']:c for c in rows[doc]};all_fixed=ge+foundation+fixed
    assert len(all_fixed)==41 and sum(catalog[c]['credits'] for c in foundation)==26 and sum(catalog[c]['credits'] for c in fixed)==52
    ge100=['TU'+str(n) for n in range(100,157)]
    def route(minor):
        amount=15 if minor else 12;total=138 if minor else 135
        groups=[g(p+'-ge','วิชาศึกษาทั่วไป','General education',30),
                g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ6วิชา','Six compulsory GE courses',18,p+'-ge',ge,priority=140),
                g(p+'-ge-choice','สุขภาวะเลือก1จาก4วิชา','One of four wellbeing courses',3,p+'-ge',choice,priority=130,isSelectablePool=True,
                  exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in choice]),
                g(p+'-ge-additional','ศึกษาทั่วไปส่วนที่2','Additional2566 general education',9,p+'-ge',list(dict.fromkeys(ge_pool+choice)),priority=80,excludeCourseCodes=ge),
                g(p+'-specialized','วิชาเฉพาะ','Specialized courses',102 if minor else 99),
                g(p+'-foundation','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundation',26,p+'-specialized',foundation,priority=140),
                g(p+'-fixed','วิชาบังคับ','Compulsory courses',52,p+'-specialized',fixed,priority=140),
                g(p+'-designated','วิชาบังคับเลือก','Designated electives',9,p+'-specialized',designated,priority=120,isSelectablePool=True),
                g(p+'-options','วิชาโทภายนอกที่ได้รับอนุมัติครบโครงสร้าง' if minor else 'วิชาเลือกในสาขาที่กำหนด',
                  'Complete approved outside minor' if minor else 'Electives in the published disciplines',amount,p+'-specialized',
                  cs=None if minor else options+designated,priority=100,allowManualOutsideCourses=True,
                  excludeCourseCodes=all_fixed),
                g(p+'-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge100,allowManualOutsideCourses=True)]
        requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ6วิชา','All six compulsory GE courses',ge,p+'-ge-fixed'),
                      req(p+'-ge-choice-required','เลือก1จากTU201/TU202/TU209/TU301','Choose one of TU201/TU202/TU209/TU301',choice,p+'-ge-choice',1),
                      req(p+'-foundation-required','วิชาพื้นฐานครบ12วิชา','All twelve foundation courses',foundation,p+'-foundation'),
                      req(p+'-fixed-required','วิชาบังคับครบ23วิชา','All23 compulsory courses',fixed,p+'-fixed')]
        assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==total
        return {'totalCredits':total,'requirementGroups':groups,'requirements':requirements,'courseCategoryReview':{'requiredCourseCodes':all_fixed}}
    result=route(False);result['totalCredits']=None
    result.update(curriculumYear='2566',sourceDocument=doc,useExplicitRequirementGroupsOnly=True)
    result['pathways']=[route(False)|{'id':'materials-electives','nameTh':'วิชาเลือก12หน่วยกิต','nameEn':'12-credit elective route'},
                        route(True)|{'id':'materials-minor','nameTh':'วิชาโทที่ได้รับอนุมัติอย่างน้อย15หน่วยกิต','nameEn':'Approved minor of at least15 credits'}]
    result['sourceNoteTh']='หลักสูตร2566 แผนเลือก135หรือแผนโทขั้นต่ำ138 GE30 พื้นฐาน26 บังคับ52 บังคับเลือก9 เลือก12/โทอย่างน้อย15 เสรี6 GEบังคับ6วิชา18และเลือกTU201/TU202/TU209/TU301หนึ่งวิชา3 อีก9เลือกจากGE2566 วิชาเลือก12ใช้8วิชาที่ระบุ บังคับเลือกที่เหลือ หรือวิชาในสาขาที่อนุญาตตามการอนุมัติ โทต้องครบโครงสร้างจริงและอาจเกิน15 จึงอาจต้องมากกว่า138 MR396ฝึกงาน1อย่างน้อย300ชั่วโมง ห้ามTU100–156เป็นเสรี โทวัสดุศาสตร์สำหรับคนนอก18ไม่ใช่บังคับของเอก ต้องตรวจเกรดGPA ชั่วโมง โท ภาษา รุ่นและเงื่อนไขจบเพิ่มเติม'
    result['sourceNoteEn']='Own approved2566 PDFpp9–16: elective route135=GE30+specialized99(foundation26+compulsory52+designated9+electives12)+free6. An approved outside minor must have at least15credits, giving minimum138; its actual complete structure may require more. GE has six fixed courses18 and one of TU201/TU202/TU209/TU3013, plus9 from the university2566 GE curriculum. The12 elective block may use eight named options, unused designated choices, or approved courses in physics/electronic physics, chemistry, materials, mathematics, computing, engineering or English. Assign unused designated options to that block explicitly; courses count once. Outside-discipline and minor completion need approval and cannot be certified by a15-credit meter alone. MR396 is1credit and requires300hours. Free electives exclude specifically TU100–TU156. The18-credit Materials minor for outside students on p17 is not a compulsory block for this major. Grades/GPA, actual minor rules, hours, language, cohort/amendments and other graduation conditions remain separate checks.'
    for path in result['pathways']:
        path.update(sourceNoteTh=result['sourceNoteTh'],sourceNoteEn=result['sourceNoteEn'])
    return {'science-298d63ce0961':result}

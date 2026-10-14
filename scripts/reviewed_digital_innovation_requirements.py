"""DTI2566: approved core alternatives, major and practical/minor routes."""
from copy import deepcopy


def build_digital_innovation_requirements(rows,g,req):
    doc='Official-Web-Source-Pages/Registrar-Science-Digital-Technology-Innovation.html'
    catalog={c['code']:c for c in rows[doc]}
    ge='EL105 SC142 TU152 EL115 EL296 TU108'.split()
    core='DTI101 DTI102 DTI121 DTI261'.split()
    major='DTI103 DTI131 DTI132 DTI151 DTI221 DTI231 DTI232 DTI241 DTI242 DTI262'.split()
    future=[['TU240','TU241','TU242','TU243'],['TU240','DTI100','DTI107','DTI206']]
    practical='DTI201 DTI300 DTI301'.split()
    practical_options='DTI291 DTI292 DTI293 DTI294 DTI391 DTI392 DTI393 DTI394 DTI395 DTI491 DTI492 DTI493'.split()
    health='DTI276 DTI376 DTI377 DTI378 DTI379'.split()
    ux='DTI286 DTI287 DTI288 DTI386 DTI387'.split()
    basic_options='DTI316 DTI317 DTI318 DTI326 DTI327 DTI426 DTI336 DTI346 DTI347 DTI436 DTI446 DTI437 DTI356 DTI357 DTI366 DTI367 DTI369 DTI458 DTI466 DTI459 DTI106 DTI302 DTI303'.split()
    options=sorted(set(basic_options+practical_options+health[1:]+ux))
    fixed=ge+core+major
    assert len(catalog)==90 and len(fixed)==20 and len(options)==44
    assert sum(catalog[c]['credits'] for c in fixed)==60
    groups=[g('dti-ge','วิชาศึกษาทั่วไป','General education',30),
            g('dti-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Compulsory GE',18,'dti-ge',ge,priority=120),
            g('dti-specialized','วิชาเฉพาะ','Specialized courses',84),
            g('dti-core','วิชาแกน','Core courses',24,'dti-specialized'),
            g('dti-core-fixed','ทักษะข้อมูลและการเขียนโปรแกรม','Data and programming skills',12,'dti-core',core,priority=120),
            g('dti-core-future','ความรู้และทักษะแห่งอนาคตหนึ่งกลุ่ม','One future-knowledge and skills group',12,'dti-core',sorted(set(sum(future,[]))),priority=110,isSelectablePool=True,
              exclusiveCourseGroups=[{'nameTh':'กลุ่ม'+str(i+1),'nameEn':'Group '+str(i+1),'courseCodes':cs} for i,cs in enumerate(future)]),
            g('dti-major','วิชาเอกนวัตกรรมดิจิทัลบูรณาการ','Integrated digital innovation major',45,'dti-specialized'),
            g('dti-major-fixed','วิชาเอกบังคับ','Compulsory major courses',30,'dti-major',major,priority=120),
            g('dti-options','วิชาเอกเลือก','Major electives',15,'dti-major',options,priority=90,isSelectablePool=True),
            g('dti-route','วิชาโทหรือวิชาเรียนรู้จากการปฏิบัติ','Minor or practical learning',15,'dti-specialized'),
            g('dti-practical-fixed','วิชาเรียนรู้จากการปฏิบัติบังคับ','Compulsory practical learning',6,'dti-route',practical,priority=120),
            g('dti-practical-options','วิชาเรียนรู้จากการปฏิบัติเลือก','Practical learning options',9,'dti-route',practical_options,priority=110,isSelectablePool=True),
            g('dti-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=['TU'+str(n) for n in range(100,157)])]
    requirements=[req('dti-'+key+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'dti-'+key)
                  for key,cs in [('ge-fixed',ge),('core-fixed',core),('major-fixed',major),('practical-fixed',practical)]]
    requirements.append(req('dti-core-future-required','เรียนครบ4วิชาในกลุ่มเดียว','All four courses in one group',sorted(set(sum(future,[]))),'dti-core-future',4))
    for key,th,en,cs in [('world','ความเท่าทันโลกและสังคม','Global awareness','CIS105 TU109'.split()),
                         ('science','วิทยาศาสตร์เพิ่มเติม','Additional science','BT116 PC207 TU131 TU142 TU143'.split()),
                         ('wellbeing','สุขภาวะเพิ่มเติม','Additional well-being','TU201 TU202 TU209 TU234 TU301 TU309'.split()),
                         ('service','บริการสังคม','Social services','TU100 TU200'.split())]:
        groups.append(g('dti-ge-'+key,th,en,3,'dti-ge',cs,priority=100,isSelectablePool=True,
                        exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in cs]))
        requirements.append(req('dti-ge-'+key+'-required',th+' (เลือก1)',en+' (choose1)',cs,'dti-ge-'+key,1))
    paths=[{'id':'dti-practical','nameTh':'การเรียนรู้จากการปฏิบัติ','nameEn':'Practical learning','totalCredits':120,
            'courseCategoryReview':{'requiredCourseCodes':fixed+practical},'requirementGroups':deepcopy(groups),'requirements':deepcopy(requirements)}]
    for key,th,en,cs in [('health','สารสนเทศทางสุขภาพ','Health Informatics',health),('ux','การออกแบบประสบการณ์มนุษย์','Human Experience Design',ux),
                          ('outside','วิชาโทภายนอกที่ได้รับอนุมัติ','Approved outside minor',[])]:
        pg=[deepcopy(x) for x in groups if x['id'] not in ['dti-practical-fixed','dti-practical-options']]
        route=next(x for x in pg if x['id']=='dti-route')
        route.update(nameTh=th,nameEn=en)
        if cs:route.update(courseCodes=cs,matchPriority=120)
        else:route.update(allowManualOutsideCourses=True,excludeCourseCodes=fixed)
        rs=[deepcopy(x) for x in requirements if x['id']!='dti-practical-fixed-required']
        if cs:rs.append(req('dti-minor-required','วิชาโทบังคับครบ5วิชา','All five compulsory minor courses',cs,'dti-route'))
        paths.append({'id':'dti-'+key,'nameTh':th,'nameEn':en,'totalCredits':120,'courseCategoryReview':{'requiredCourseCodes':fixed+cs},'requirementGroups':pg,'requirements':rs})
    return {'science-dfc1b727dc12':{'totalCredits':120,'curriculumYear':'2566','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,'pathways':paths,
        'sourceNoteEn':'Own approved DTI2566 full curriculum:120=GE30+specialized84(core24+major45+minor/practical15)+free6. Core is four fixed data/programming courses12 plus all four courses in ONE of two future-skills groups12. The ten compulsory major courses total30; major electives15 may include the listed practical-learning, health-informatics and human-experience-design options. Select the studied15-credit practical/minor route; the default is practical6fixed(DTI201/300/301)+at least9 from variable3/6/9-credit options. Health/UX minors list five compulsory3-credit courses each in the own approved full PDF; the Registrar minor headings differ and need confirmation. Credits count once between major electives and minor/practical learning. MA207/218, PB287/317, SC217 and SI232 occur in the outside-student minor conditions, not the degree course table; removed from the explicit degree catalog but potentially eligible as approved free electives. Free electives exclude TU100–156 as specified by this PDF. TU234 is3 in this PDF but1 in the own Registrar and other approved curricula; retained Registrar1 pending confirmation, so TU234 alone cannot complete its3-credit block. DTI300 must receiveS; DTI101/102/103 requireC; six specified subjects require averageGPA2.00;70% seminar participation in at least three semesters is also required. Grades, seminar/hours, outside-minor eligibility, equivalence and other cohort/graduation conditions need separate confirmation.',
        'sourceNoteTh':'DTI2566 PDFอนุมัติ รวม120: GE30 เฉพาะ84(แกน24 เอก45 โท/ปฏิบัติ15) เสรี6 แกนบังคับข้อมูล/โปรแกรม4วิชา12และเรียนครบ4วิชาในกลุ่มทักษะอนาคตหนึ่งกลุ่ม12 เอกบังคับ10วิชา30 เลือก15รวมตัวเลือกปฏิบัติ สุขภาพ และออกแบบประสบการณ์ที่ระบุได้ เลือกเส้นทางโท/ปฏิบัติ15ตามที่ศึกษา เริ่มต้นปฏิบัติบังคับDTI201/300/301รวม6และเลือกอย่างน้อย9จากวิชา3/6/9 โทสุขภาพ/UXในPDFเต็มบังคับกลุ่มละ5วิชา3ซึ่งหัวข้อทะเบียนต่างกันและต้องยืนยัน นับหน่วยกิตครั้งเดียวระหว่างเอกเลือกกับโท/ปฏิบัติ MA207/218 PB287/317 SC217 SI232อยู่เงื่อนไขโทสำหรับคนนอกสาขา ไม่ใช่ตารางปริญญานี้ จึงลบจากรายการตรงแต่อาจจัดเสรีตามสิทธิ์ได้ เสรีห้ามTU100–156ตามPDFนี้ TU234ในPDF3แต่ทะเบียนและPDFหลักสูตรอื่น1 จึงคงทะเบียน1ระหว่างรอยืนยันและไม่ถือวิชาเดียวครบกลุ่ม3 ต้องผ่านDTI300ระดับS; DTI101/102/103อย่างน้อยC; ค่าเฉลี่ย6วิชาที่ระบุอย่างน้อย2.00; ร่วมสัมมนา70%อย่างน้อย3เทอม ต้องตรวจเกรด สัมมนา/ชั่วโมง โทภายนอก เทียบโอนและเงื่อนไขรุ่น/จบแยก'}}

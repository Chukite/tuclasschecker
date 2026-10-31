"""Own approved Media Studies2566 and Creative Industrial Crafts2569 rules."""
from copy import deepcopy
from itertools import product

BJM_DOC='Journalism-and-Mass-Communication/BJM-Media-Studies-2566-Full-Curriculum.pdf'
CRAFT_DOC='Fine-Arts/Creative-Industrial-Crafts-Design-Curriculum.pdf'
BJM_FIXED='JM200 JM201 JM204 JM210 JM211 JM212 JM231 JM267 JM300 JM301 JM302 JM307 JM310 JM319 JM330 JM357 JM358 JM364 JM402 JM421 JM451'.split()
BJM_OUTSIDE='PH201 PO271 MK201'.split()
BJM_ELECTIVES='JM311 JM318 JM356 JM413 JM414 JM416 JM426 JM427 JM452 JM456 JM457 JM466'.split()
BJM_FREE='JM308 JM313 JM372 JM375 JM401 JM403 JM428 JM476 JM477'.split()
CRAFT_CORE='FA201 FA202 FA203'.split()
CRAFT_MAJOR='CID111 CID121 CID140 CID141 CID142 CID143 CID212 CID220 CID221 CID222 CID231 CID232 CID234 CID321 CID342 CID350 CID351 CID360 CID361 CID460 CID461'.split()
CRAFT_BRANCHES={
 'culture':('ภูมิปัญญาวัฒนธรรม','Cultural wisdom','CID270 CID271 CID371 CID375 CID471'.split()),
 'community':('วิสาหกิจชุมชนและเศรษฐกิจสร้างสรรค์','Community enterprise and creative economy','CID270 CID273 CID373 CID377 CID473'.split()),
}
CRAFT_FIELDS={
 'furniture':('ออกแบบเฟอร์นิเจอร์','Furniture design','CID285 CID288 CID297 CID395 CID495'.split()),
 'communication':('ออกแบบนิเทศศิลป์','Communication design','CID286 CID289 CID298 CID396 CID496'.split()),
 'ceramics':('ศิลปะและออกแบบเซรามิกส์','Ceramic art and design','CID287 CID296 CID299 CID397 CID497'.split()),
}


def build_media_crafts_requirements(rows,g,req,ge_100):
    result={};courses=rows[BJM_DOC]
    ge={label:[c['code'] for c in courses if c.get('groupEn')==label] for label in ['World and society','Aesthetics and communication','Science and technology','Well-being and future skills','Service learning']}
    bjm_ge_100=set(ge_100)|{c for pool in ge.values() for c in pool if c[-3]=='1'}
    assert [len(v) for v in ge.values()]==[12,46,4,8,3]
    assert len(courses)==120 and all(c['credits']==3 for c in courses)
    groups=[g('bjm-ge','วิชาศึกษาทั่วไป','General education',30),g('bjm-specialized','วิชาเฉพาะ','Specialized courses',93),
            g('bjm-faculty','วิชาบังคับในคณะ','Compulsory faculty courses',66,'bjm-specialized'),
            g('bjm-faculty-fixed','วิชาบังคับในคณะ21วิชา','21 fixed faculty courses',63,'bjm-faculty',BJM_FIXED,priority=120),
            g('bjm-practice','ฝึกงานหรือการศึกษาเฉพาะเรื่อง','Internship or special project',3,'bjm-faculty',['JM490','JM491'],priority=120,isSelectablePool=True),
            g('bjm-outside','วิชาบังคับนอกคณะ3วิชา','Three compulsory outside courses',9,'bjm-specialized',BJM_OUTSIDE,priority=120),
            g('bjm-electives','วิชาบังคับเลือก6วิชา','Six designated electives',18,'bjm-specialized',BJM_ELECTIVES,priority=100,isSelectablePool=True),
            g('bjm-free','วิชาเลือกเสรีตามเงื่อนไขหลักสูตร','Eligible free electives',6,cs=BJM_FREE,priority=20,isSelectablePool=True,
              allowManualOutsideCourses=True,excludeCourseCodes=sorted(bjm_ge_100))]
    requirements=[req('bjm-faculty-required','วิชาบังคับในคณะ21วิชา','21 fixed faculty courses',BJM_FIXED,'bjm-faculty-fixed'),
                  req('bjm-practice-choice','ฝึกงานหรือการศึกษาเฉพาะเรื่องเลือก1','One internship or special project',['JM490','JM491'],'bjm-practice',1),
                  req('bjm-outside-required','วิชาบังคับนอกคณะ3วิชา','Three compulsory outside courses',BJM_OUTSIDE,'bjm-outside'),
                  req('bjm-electives-required','วิชาบังคับเลือก6วิชา','Six designated electives',BJM_ELECTIVES,'bjm-electives',6)]
    for id,label,th,credits,count in [('world','World and society','ความเท่าทันโลกและสังคม',9,3),('aesthetics','Aesthetics and communication','สุนทรียะและทักษะการสื่อสาร',9,3),
                                   ('science','Science and technology','คณิตศาสตร์วิทยาศาสตร์และเทคโนโลยี',3,1),('wellbeing','Well-being and future skills','สุขภาวะและทักษะแห่งอนาคต',6,2),('service','Service learning','บริการสังคมและการเรียนรู้จากการปฏิบัติ',3,1)]:
        groups.append(g('bjm-ge-'+id,th,label,credits,'bjm-ge',ge[label],priority=80,isSelectablePool=True))
        requirements.append(req('bjm-ge-'+id+'-choice',th,label,ge[label],'bjm-ge-'+id,count))
    result['journalism-b34216eb1645']={'sourceDocument':BJM_DOC,'sourceUrl':'https://bjm.jc.tu.ac.th/current-students/course-structure/','curriculumYear':'2566','totalCredits':129,
       'courseCategoryReview':{'requiredCourseCodes':BJM_FIXED+BJM_OUTSIDE},'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
       'sourceNoteEn':'Approved 2566 curriculum for entry IDs66–69:129 = GE30 (world9, aesthetics9, science3, well-being6, service3) + specialized93 (21 fixed faculty courses63, one of JM490/JM4913, three outside courses9, six of twelve designated electives18) + free6. The approved table permits any six designated electives; website column labels do not require both tracks or one complete named track. EL105 is a GE option, not universally compulsory. JM200/201/210/211/300 require at least C. Free electives must be from eligible TU international/English programs, including eligible GE foreign-language courses and nine listed JM options; GE100 courses cannot count as free electives, other electives or a minor. Outside-course approval, grade/GPA, placement, internship and cohort/amendment conditions require separate checking. Replaces the historical2561/132-credit source; do not apply this version to older cohorts.',
       'sourceNoteTh':'หลักสูตรปรับปรุง2566 สำหรับรหัส66–69 รวม129: ทั่วไป30 (โลก9 สุนทรียะ9 วิทย์3 สุขภาวะ6 บริการ3) เฉพาะ93 (บังคับในคณะ21วิชา63 เลือกJM490หรือ491อีก3 นอกคณะ3วิชา9 บังคับเลือก6จาก12วิชา18) เสรี6 EL105เป็นตัวเลือก ไม่บังคับทุกคน วิชาJM200/201/210/211/300ต้องได้C เสรีเลือกจากหลักสูตรนานาชาติ/ภาษาอังกฤษที่เข้าเงื่อนไขหรือ9วิชาJMที่ระบุ ห้ามนำทั่วไป100เป็นเสรี/เลือก/โท ต้องตรวจเกรด การอนุมัติ ชั่วโมงฝึกงานและรุ่นแยก ไม่ใช้กับรุ่นเก่า2561โดยอัตโนมัติ'}
    courses=rows[CRAFT_DOC];by={c['code']:c for c in courses};fixed=['EL105']+CRAFT_CORE+CRAFT_MAJOR
    assert len(courses)==64 and sum(by[c]['credits'] for c in CRAFT_MAJOR)==63
    free=[c['code'] for c in courses if c.get('groupEn')=='Listed free electives']
    assert len(free)==15
    groups=[g('craft-ge','วิชาศึกษาทั่วไป','General education',24),g('craft-ge-english','ภาษาอังกฤษบังคับ','Compulsory English',3,'craft-ge',['EL105'],priority=120),
            g('craft-ge-aesthetics','สุนทรียะและการสื่อสารเพิ่มเติมอย่างน้อย1วิชา','One additional aesthetics/communication course',3,'craft-ge',allowManualOutsideCourses=True),
            g('craft-ge-world','ความเท่าทันโลกและสังคมอย่างน้อย1วิชา','At least one world/society course',3,'craft-ge',allowManualOutsideCourses=True),
            g('craft-ge-science','คณิตศาสตร์วิทยาศาสตร์และเทคโนโลยีอย่างน้อย1วิชา','At least one science/technology course',3,'craft-ge',allowManualOutsideCourses=True),
            g('craft-ge-wellbeing','สุขภาวะและทักษะแห่งอนาคตอย่างน้อย1วิชา','At least one well-being/future-skills course',3,'craft-ge',allowManualOutsideCourses=True),
            g('craft-ge-service','บริการสังคมอย่างน้อย1วิชา','At least one service-learning course',3,'craft-ge',allowManualOutsideCourses=True),
            g('craft-ge-extra','ทั่วไปเพิ่มเติมจนครบ24','Additional GE to reach24',6,'craft-ge',allowManualOutsideCourses=True),
            g('craft-specialized','วิชาเฉพาะ','Specialized courses',93),
            g('craft-core','วิชาแกนคณะ','Faculty core',6,'craft-specialized',CRAFT_CORE,priority=120),
            g('craft-major','วิชาบังคับเอก','Compulsory major courses',63,'craft-specialized',CRAFT_MAJOR,priority=120),
            g('craft-branch','วิชาเน้นแนวเฉพาะทาง','One complete design emphasis',15,'craft-specialized'),
            g('craft-field','วิชาเลือกในสาขา3จาก5','Three of five field electives',9,'craft-specialized'),
            g('craft-free','วิชาเลือกเสรี','Free electives',6,cs=free,priority=20,isSelectablePool=True,allowManualOutsideCourses=True,excludeCourseCodes=sorted(ge_100))]
    base_requirements=[req('craft-ge-english-required','ภาษาอังกฤษบังคับ','Compulsory English',['EL105'],'craft-ge-english'),
                       req('craft-core-required','วิชาแกนคณะบังคับ3วิชา','Three compulsory faculty core courses',CRAFT_CORE,'craft-core'),
                       req('craft-major-required','วิชาบังคับเอก21วิชา','21 compulsory major courses',CRAFT_MAJOR,'craft-major')]
    paths=[]
    for (bid,(bth,ben,branch)),(fid,(fth,fen,field)) in product(CRAFT_BRANCHES.items(),CRAFT_FIELDS.items()):
        own=deepcopy(groups)
        for group in own:
            if group['id'] in ['craft-branch','craft-field']:group.update(courseCodes=branch if group['id']=='craft-branch' else field,matchPriority=110,isSelectablePool=True)
        requirements=deepcopy(base_requirements)+[req('craft-branch-required','แนวเฉพาะทางครบ5วิชา','All five emphasis courses',branch,'craft-branch'),
                                                req('craft-field-choice','วิชาเลือกในสาขา3จาก5','Three of five field electives',field,'craft-field',3)]
        eligible=set(fixed+branch+field+free)
        paths.append({'id':'craft-'+bid+'-'+fid,'nameTh':bth+' / '+fth,'nameEn':ben+' / '+fen,'sourceDocument':CRAFT_DOC,'totalCredits':123,
                      'useExplicitRequirementGroupsOnly':True,'courseCategoryReview':{'requiredCourseCodes':fixed+branch,'includeCourseCodes':sorted(eligible)},'requirementGroups':own,'requirements':requirements})
    result['fine-arts-c7ab0c559880']={'curriculumYear':'2569','totalCredits':123,'sourceDocument':CRAFT_DOC,'sourceUrl':'https://fineart.tu.ac.th/images/mainfile/course/Creative_Industrial_Crafts_Design.pdf',
       'courseCategoryReview':{'requiredCourseCodes':fixed+['CID270']},'useExplicitRequirementGroupsOnly':True,'requirements':[],'requirementGroups':[],'pathways':paths,
       'sourceNoteEn':'New2569 curriculum:123 = GE24 + specialized93 (faculty core6, compulsory major63, one full design emphasis15, three-of-five field electives9) + free6. Each selected pathway combines one of two emphasis lists with one of three field pools. EL1053 and one additional aesthetics/communication course are compulsory, plus at least one course in each of the other four GE categories; approved additional GE brings the total to24. The source publishes no complete coded GE pool, so those choices need manual category confirmation. CID3502, CID3601 (S grade) and CID4616 are preserved. Free courses may include the fifteen listed CID options or other eligible TU courses; GE100 courses are forbidden as free/other electives or minor credits. Page19 contains stale110-credit diploma wording and an old54-credit major list, inconsistent with the degree structure123/major63 on pages13–16; it is not used to reduce the bachelor requirements. The phrase three-of-five suggests one of the three five-course field pools; mixed-pool acceptance needs faculty confirmation. Outside-student minor rules are not bachelor compulsory requirements. Grades, thesis/practice approvals, residency and cohort conditions remain separate checks.',
       'sourceNoteTh':'หลักสูตรใหม่2569 รวม123: ทั่วไป24 เฉพาะ93 (แกน6 เอกบังคับ63 แนวเฉพาะทาง15 เลือกในสาขา3จาก5อีก9) เสรี6 เลือก1แนวเฉพาะทางและ1กลุ่มวิชาเลือก EL105บังคับและสุนทรียะเพิ่ม1วิชา อีก4หมวดทั่วไปอย่างน้อยหมวดละ1วิชาและเพิ่มจนครบ24 เอกสารไม่มีชุดรหัสทั่วไปครบ ต้องยืนยันหมวดด้วยตนเอง CID350=2 CID360=1เกรดS CID461=6 ห้ามใช้ทั่วไป100เป็นเสรี/เลือก/โท หน้า19เป็นข้อความอนุปริญญาเก่า110และเอก54ไม่ตรงโครงสร้างปริญญา123/63 จึงไม่ใช้ลดเกณฑ์ปริญญา ถ้อยคำเลือก3จาก5อาจต้องยืนยันว่าผสมข้ามกลุ่มได้หรือไม่ เกณฑ์โทสำหรับนักศึกษานอกคณะไม่ใช่เอกบังคับ ต้องตรวจเกรด อนุมัติฝึกงาน/วิทยานิพนธ์และรุ่นแยก'}
    return result

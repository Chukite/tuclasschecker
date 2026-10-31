"""Faculty of Medicine EnglishMD2568; distinct from ThaiMD and CICM internationalMD."""

def build_english_medicine_requirements(rows,g,req):
    doc='Medicine/Doctor-of-Medicine-English-2568.pdf';p='md-english';catalog={c['code']:c for c in rows[doc]}
    ge_fixed='CMM123 CMM203 CMM127 EL296 CMM121 CMM122 CMM120'.split();ge_choice=['CMM124','CMM126']
    foundation=[c for c in catalog if c.startswith('MD') and 100<=int(c[2:])<380]
    profession=[c for c in catalog if c.startswith('MD') and 400<=int(c[2:])<=662 and c!='MD402' and int(c[2:]) not in range(581,599)]
    enhancement=[c for c in catalog if c.startswith('MD') and int(c[2:]) in range(581,599)]
    free=[c for c in catalog if c.startswith('MD') and int(c[2:]) in range(381,395)]
    fixed=ge_fixed+foundation+profession+['MD402']
    assert len(catalog)==103 and len(fixed)==70 and len(enhancement)==17 and len(free)==14
    assert sum(catalog[c]['credits'] for c in foundation)==83 and sum(catalog[c]['credits'] for c in profession)==118
    groups=[g(p+'-ge','ศึกษาทั่วไป','General education',24),g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ7วิชา','Seven fixed GE courses',21,p+'-ge',ge_fixed,priority=150),
            g(p+'-ge-world','ความเท่าทันโลกเลือก1วิชา','One world and society GE course',3,p+'-ge',ge_choice,priority=130,isSelectablePool=True),
            g(p+'-specialized','วิชาเฉพาะ','Specialized medical courses',213),g(p+'-foundation','พื้นฐานเฉพาะแพทย์','Medical foundation',83,p+'-specialized',foundation,priority=150),
            g(p+'-profession','วิชาชีพแพทย์','Medical profession',118,p+'-specialized',profession,priority=150),g(p+'-competency','เลือกเพื่อส่งเสริมสมรรถนะ','Competency enhancement',12,p+'-specialized'),
            g(p+'-ambulatory','MD402ชั้นปี4','MD402 inyear4',4,p+'-competency',['MD402'],priority=150),
            g(p+'-enhancement-options','ชั้นปี5และ6ปีละ4หน่วยกิต','Four credits in each ofyears5and6',8,p+'-competency',enhancement,priority=100,isSelectablePool=True),
            g(p+'-free','เสรีชั้นปี1จำนวน3และปี3จำนวน4','Free:3 inyear1 and4 inyear3',7,cs=free,priority=20,allowManualOutsideCourses=True)]
    requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ7วิชา','All seven fixed GE courses',ge_fixed,p+'-ge-fixed'),req(p+'-ge-choice','เลือกCMM124หรือCMM126','CMM124 or CMM126',ge_choice,p+'-ge-world',1),
                  req(p+'-foundation-required','พื้นฐานแพทย์ครบ22วิชา','All22 medical foundation courses',foundation,p+'-foundation'),req(p+'-profession-required','วิชาชีพแพทย์ครบ40วิชา','All40 professional medical courses',profession,p+'-profession'),
                  req(p+'-ambulatory-required','เวชศาสตร์ผู้ป่วยนอกMD402','Ambulatory Medicine MD402',['MD402'],p+'-ambulatory')]
    assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==244
    return {'medicine-d10708f95577':{'curriculumYear':'2568','totalCredits':244,'sourceDocument':doc,'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,'focusOptions':[],
        'courseCategoryReview':{'requiredCourseCodes':fixed,'includeCourseCodes':list(catalog)},
        'sourceNoteTh':'แพทยศาสตร์หลักสูตรภาษาอังกฤษปรับปรุง2568รวม244=GE24+เฉพาะ213(พื้นฐาน83+วิชาชีพ118+เสริมสมรรถนะ12)+เสรี7 GEบังคับCMM123 CMM203 CMM127 EL296 CMM121 CMM122 CMM120รวม21และเลือกCMM124หรือCMM126อีก3 เสริมสมรรถนะมีMD4024ในชั้นปี4และเลือกMD581–598ที่เปิดสอนปี5/6ปีละ4รวม8 MD584/593/594เฉพาะปี5และMD585/592/595เฉพาะปี6ตามคำอธิบายรายวิชา ต้องตรวจปีเรียนและหน่วยย่อยจริง เสรี3ในปี1และ4ในปี3อนุญาตGEหมวดภาษาต่างประเทศ จึงไม่ใช้ข้อห้ามGE100จากหลักสูตรอื่น MD3874/MD3882/MD3892เป็นตัวเลือกเสรี มิใช่บังคับ ต้องเรียนอย่างน้อย12ภาค ได้GPA≥2 ไม่มีF/U สอบประมวลเวชศาสตร์1และ2ได้S บรรลุผลลัพธ์และครบเงื่อนไขคณะ/มหาวิทยาลัย ต้องตรวจการผ่านแต่ละระยะ การเข้าเรียนและฝึกคลินิกเพิ่มเติม โครงสร้างวิทยาศาสตร์การแพทย์120สำหรับผู้ไม่จบMDเป็นอีกปริญญาหนึ่ง',
        'sourceNoteEn':'Own Faculty of Medicine EnglishMD revised2568:244=GE24+specialized213(foundation83+profession118+competency12)+free7. GE fixed CMM123 CMM203 CMM127 EL296 CMM121 CMM122 CMM120:21 plus ONE ofCMM124/CMM126:3. Competency includes MD4024 inyear4 and offeredMD581–598 options4 in EACH ofyears5/6 (8total); Own definitionspp70–75 restrictMD584/593/594 toyear5 andMD585/592/595 toyear6; verify actual scheduling and selected subunits separately. Free7 is3 inyear1 plus4 inyear3 and explicitly permitsforeign-languageGE, so no blanketGE100 ban is imported. MD3874/MD3882/MD3892 are free options, not fixed courses. Graduation requires>=12terms,GPA>=2,noF/U,S in comprehensive medical exams1and2,outcomes and other faculty/university conditions. Progression, attendance and clinical rotations require separate confirmation. The120-credit Medical Science exit degree is separate fromMD.'}}

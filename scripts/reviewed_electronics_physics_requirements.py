"""Electronics Physics2566, approved122-credit curriculum."""


def build_electronics_physics_requirements(rows,g,req,ge_100):
    doc='Official-Web-Source-Pages/Registrar-Science-Electronics-Physics-2566.html'
    catalog={c['code']:c for c in rows[doc]}
    ge='TU109 EL105 LAS101 SC123 TU155 TU108 TU100 EL296 TU201 TU238'.split()
    foundation='MA111 MA112 SC113 SC131 SC132 SC163 SC173 SC181 SC182'.split()
    major='NP190 NP201 NP202 NP210 NP211 NP212 NP213 NP214 NP215 NP300 NP301 NP310 NP390 NP391 NP392 NP490 PC202 PC211 PC331'.split()
    choices='NP206 NP207 NP306 NP419 NP216 NP217 NP316 NP318 NP218 NP307 NP406 NP407 NP408 NP219 NP317 NP416 NP417 NP418'.split()
    fixed=ge+foundation+major
    assert len(catalog)==58 and len(fixed)==38 and sum(catalog[c]['credits'] for c in fixed)==98
    assert sum(catalog[c]['credits'] for c in major)==49
    groups=[g('elec-ge','วิชาศึกษาทั่วไป','General education',30,cs=ge,priority=120),
            g('elec-specialized','วิชาเฉพาะ','Specialized courses',86),
            g('elec-foundation','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundations',19,'elec-specialized',foundation,priority=120),
            g('elec-major','วิชาบังคับ','Compulsory major courses',49,'elec-specialized',major,priority=120),
            g('elec-choices','วิชาบังคับเลือก','Compulsory-choice courses',12,'elec-specialized',choices,priority=110,isSelectablePool=True),
            g('elec-options','วิชาเลือก','Major electives',6,'elec-specialized',['NP309','NP319']+choices,priority=90,isSelectablePool=True,
              allowManualOutsideCourses=True,excludeCourseLevels=[0,100]),
            g('elec-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
    requirements=[req('elec-'+key+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'elec-'+key)
                  for key,cs in [('ge',ge),('foundation',foundation),('major',major)]]
    requirements.append(req('elec-choices-required','เลือกบังคับเลือกอย่างน้อย4วิชา','At least four compulsory-choice courses',choices,'elec-choices',4))
    return {'science-f3b3b36be654':{'totalCredits':122,'curriculumYear':'2566','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
        'sourceNoteEn':'Approved Electronics Physics2566:122=GE30+specialized86(foundations19+compulsory49+compulsory choices12+electives6)+free6. All ten specified GE courses30 and all19 major courses49 are compulsory; NP392 is1credit with at least180 training hours. The four compulsory-choice headings form one18-course pool; no separate minimum per heading. Major electives6 may use NP309/319, unused compulsory-choice credits beyond12, or approved2xx-or-higher courses in Physics, Electronics Physics, Materials, Mathematics, Computer Science, Chemistry, Biotechnology, Sustainable Development Technology or Engineering. Assign an unused choice or approved outside course to the elective group manually; count its credits only once. Free electives exclude GE100. The own approved PDF uses the older EL296 English title while the Registrar uses Academic English for Science Disciplines1; retained the current Registrar title and record the version difference. Outside-course eligibility, prerequisites, grades/GPA, language, training hours, equivalence and other cohort/graduation rules need separate confirmation. The104-credit diploma and outside-student18-credit minor are separate awards, not additional bachelor requirements.',
        'sourceNoteTh':'ฟิสิกส์อิเล็กทรอนิกส์2566 รวม122: GE30 เฉพาะ86(พื้นฐาน19 บังคับ49 บังคับเลือก12 เลือก6) เสรี6 GEที่ระบุ10วิชา30และเอกบังคับ19วิชา49บังคับทั้งหมด NP3921หน่วยกิตฝึกอย่างน้อย180ชั่วโมง บังคับเลือก4หัวข้อเป็นกลุ่มรวม18วิชาไม่กำหนดขั้นต่ำรายหัวข้อ เลือก6ใช้NP309/319 บังคับเลือกส่วนเกิน12 หรือวิชา2xxขึ้นไปในฟิสิกส์ ฟิสิกส์อิเล็กทรอนิกส์ วัสดุ คณิต คอมพิวเตอร์ เคมี เทคโนโลยีชีวภาพ เทคโนโลยีเพื่อการพัฒนายั่งยืน หรือวิศวกรรมที่อนุมัติ ย้ายวิชาส่วนเกิน/ภายนอกเข้ากลุ่มเลือกด้วยตนเองและนับเครดิตครั้งเดียว เสรีห้ามGE100 PDFอนุมัติใช้ชื่ออังกฤษEL296เดิมแต่ทะเบียนใช้ชื่อใหม่ จึงคงชื่อทะเบียนและบันทึกความต่าง ต้องตรวจวิชาภายนอก วิชาก่อน เกรดGPA ภาษา ชั่วโมงฝึก เทียบโอนและเงื่อนไขรุ่น/จบแยก อนุปริญญา104และวิชาโท18สำหรับคนนอกเป็นวุฒิ/เส้นทางอื่น ไม่เพิ่มในปริญญาตรี'}}

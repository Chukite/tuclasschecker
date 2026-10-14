"""Environmental Science2566, approved133-credit structure and Registrar GE pool."""


def build_environmental_science_requirements(rows,g,req,ge_100):
    doc='Official-Web-Source-Pages/Registrar-Science-Environmental-Science-2566.html'
    catalog={c['code']:c for c in rows[doc]}
    ge='TU109 EL105 LAS101 TU155 TU107 EL296 TU300'.split()
    foundation=sorted(c['code'] for c in catalog.values() if c['groupTh'].startswith('2.1 '))
    major=sorted(c['code'] for c in catalog.values() if c['groupTh'].startswith('2.2 '))
    options=sorted(c['code'] for c in catalog.values() if c['groupTh'].startswith(('2.3.1 ','2.3.2 ')))
    ge_options=sorted(c['code'] for c in catalog.values() if c['groupTh'].startswith('1.6 '))
    fixed=ge+foundation+major+['ES391']
    assert len(catalog)==292 and len(fixed)==42
    assert len(options)==47 and len(ge_options)==203
    assert sum(catalog[c]['credits'] for c in foundation)==26
    assert sum(catalog[c]['credits'] for c in major)==61
    assert sum(catalog[c]['credits'] for c in fixed)==109
    groups=[g('envi-ge','วิชาศึกษาทั่วไป','General education',30),
            g('envi-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Compulsory general education',21,'envi-ge',ge,priority=120),
            g('envi-ge-options','วิชาศึกษาทั่วไปเพิ่มเติม3วิชา','Three additional GE courses',9,'envi-ge',ge_options,priority=100,isSelectablePool=True),
            g('envi-specialized','วิชาเฉพาะ','Specialized courses',97),
            g('envi-foundation','วิชาพื้นฐานด้านวิทยาศาสตร์','Science foundations',26,'envi-specialized',foundation,priority=120),
            g('envi-major','วิชาบังคับ','Compulsory major courses',61,'envi-specialized',major,priority=120),
            g('envi-options','วิชาเลือก3วิชา','Three major electives',9,'envi-specialized',options,priority=100,isSelectablePool=True),
            g('envi-practice','ประสบการณ์ภาคสนาม','Field training',1,'envi-specialized',['ES391'],priority=120),
            g('envi-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
    requirements=[req('envi-'+key+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'envi-'+key)
                  for key,cs in [('ge-fixed',ge),('foundation',foundation),('major',major),('practice',['ES391'])]]
    requirements += [req('envi-ge-options-required','วิชาศึกษาทั่วไปเพิ่มเติม3วิชา','Three additional GE courses',ge_options,'envi-ge-options',3),
                     req('envi-options-required','วิชาเอกเลือก3วิชา','Three major electives',options,'envi-options',3)]
    return {'science-50a236b6efc0':{'totalCredits':133,'curriculumYear':'2566','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
        'sourceNoteEn':'Environmental Science2566:133 credits, GE30(21 fixed+9 from three additional courses), specialized97(science foundations26+compulsory61+three major electives9+field training1), free6. All seven specified GE courses and ES391 are compulsory. ES391 requires at least180 field hours. The two major-elective headings form one47-course pool, not two independently required tracks. The203 extra GE options are from the own Registrar table. Restored full LAS101 title and PDF English names including ES236. ES352 is a service course for other programs, not a listed degree major elective. Free electives exclude GE100. The faculty webpage prints specialized96, but its children sum97 and the approved PDFp6 specifies97. Outside minors, advisor approval, grades/GPA, language, hours, equivalence and other cohort/graduation rules need separate confirmation.',
        'sourceNoteTh':'วิทยาศาสตร์สิ่งแวดล้อม2566 รวม133: GE30(บังคับ21+เพิ่ม3วิชา9) เฉพาะ97(พื้นฐานวิทยาศาสตร์26 บังคับ61 เลือก3วิชา9 ฝึกภาคสนาม1) เสรี6 GEที่ระบุทั้ง7วิชาและES391เป็นบังคับ ES391ฝึกอย่างน้อย180ชั่วโมง กลุ่มวิชาเลือกสองหัวข้อเป็นรายการรวม47วิชา ไม่ต้องเลือกครบทั้งสองกลุ่ม GEเพิ่มเติม203ตัวเลือกมาจากทะเบียนหลักสูตรเดียวกัน คืนชื่อเต็มLAS101และชื่ออังกฤษตามPDFเช่นES236 ES352เป็นวิชาบริการหลักสูตรอื่น ไม่ใช่เอกเลือกที่ระบุ เสรีห้ามGE100 เว็บคณะพิมพ์เฉพาะ96แต่กลุ่มย่อยรวม97และPDFอนุมัติหน้า6ระบุ97 ต้องตรวจโทภายนอก ที่ปรึกษา เกรดGPA ภาษา ชั่วโมง เทียบโอน และเงื่อนไขรุ่น/จบแยก'}}

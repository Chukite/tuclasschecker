"""Textile Science and Technology2566: own approved135-credit curriculum."""
from copy import deepcopy


def build_textile_science_requirements(rows,g,req,ge_100):
    doc='Official-Web-Source-Pages/Registrar-Science-Textile-Science-Technology-2566.html'
    catalog={c['code']:c for c in rows[doc]}
    select=lambda prefix:sorted(c['code'] for c in catalog.values() if c['groupTh'].startswith(prefix))
    ge='TU109 EL105 LAS101 TU155 TU156 EL296'.split()
    foundation=select('2.1 ');major=select('2.2 ');outside='MR200 MR206 EC210'.split()
    design=select('2.4.2.1 ');chemistry=select('2.4.2.2 ')
    fixed=ge+foundation+major+outside
    assert len(catalog)==109 and len(fixed)==39 and sum(catalog[c]['credits'] for c in fixed)==99
    assert catalog['MR200']['credits']==2 and catalog['MR206']['credits']==3
    groups=[g('textile-ge','วิชาศึกษาทั่วไป','General education',30),
            g('textile-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Compulsory GE',18,'textile-ge',ge,priority=120),
            g('textile-specialized','วิชาเฉพาะ','Specialized courses',99),
            g('textile-foundation','วิชาพื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundations',22,'textile-specialized',foundation,priority=120),
            g('textile-major','วิชาบังคับ','Compulsory major courses',51,'textile-specialized',major,priority=120),
            g('textile-outside','วิชาบังคับนอกสาขา','Compulsory courses outside the major',8,'textile-specialized',outside,priority=120),
            g('textile-options','วิชาโทหรือวิชาเลือก','Minor or program electives',18,'textile-specialized',design+chemistry,priority=100,isSelectablePool=True,
              exclusiveCourseGroups=[{'nameTh':'การออกแบบและพัฒนาสิ่งทอ','nameEn':'Textile Design and Development','courseCodes':design},
                                     {'nameTh':'เทคโนโลยีสิ่งทอและเคมีสิ่งทอ','nameEn':'Textile Technology and Textile Chemistry','courseCodes':chemistry}]),
            g('textile-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
    requirements=[req('textile-'+key+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'textile-'+key)
                  for key,cs in [('ge-fixed',ge),('foundation',foundation),('major',major),('outside',outside)]]
    for key,th,en,prefix in [('world','ความเท่าทันโลกและสังคมเพิ่มเติม','Additional global awareness','1.1.1 '),
                             ('communication','สุนทรียะและการสื่อสารเพิ่มเติม','Additional aesthetics and communication','1.2.1 '),
                             ('wellbeing','สุขภาวะและทักษะแห่งอนาคตเพิ่มเติม','Additional well-being and future skills','1.4.1 '),
                             ('service','บริการสังคมและการเรียนรู้จากการปฏิบัติ','Social services and experiential learning','1.5 ')]:
        cs=select(prefix)
        groups.append(g('textile-ge-'+key,th,en,3,'textile-ge',cs,priority=100,isSelectablePool=True,
                        exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in cs]))
        requirements.append(req('textile-ge-'+key+'-required',th+' (เลือก1)',en+' (choose1)',cs,'textile-ge-'+key,1))
    focuses=[]
    for key,th,en,cs in [('design','การออกแบบและพัฒนาสิ่งทอ','Textile Design and Development',design),
                          ('chemistry','เทคโนโลยีสิ่งทอและเคมีสิ่งทอ','Textile Technology and Textile Chemistry',chemistry)]:
        focuses.append({'id':'textile-'+key,'nameTh':th,'nameEn':en,'kind':'specialization','replaceRequirementGroupIds':['textile-options'],
                        'requirementGroups':[g('textile-options',th,en,18,'textile-specialized',cs,priority=100,isSelectablePool=True)]})
    focuses.append({'id':'textile-approved-minor','nameTh':'วิชาโทภายนอกที่ได้รับอนุมัติ','nameEn':'Approved outside-program minor','kind':'minor',
                    'replaceRequirementGroupIds':['textile-options'],
                    'requirementGroups':[g('textile-options','วิชาโทและวิชาเพิ่มเติมที่อนุมัติ','Approved minor and supplementary courses',18,'textile-specialized',
                                           allowManualOutsideCourses=True,excludeCourseCodes=fixed+ge_100)]})
    return {'science-d3e7fd73a7bb':{'totalCredits':135,'curriculumYear':'2566','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,'focusOptions':focuses,
        'sourceNoteEn':'Approved Textile Science and Technology2566:135 credits=GE30+specialized99(foundations22+compulsory51+outside-major compulsory8+minor/electives18)+free6. Six GE courses18credits are fixed; choose one course in each of four additional3-credit GE pools. All MR200(2), MR206(3) and EC210(3) are compulsory: the Registrar reverses MR200/MR206 credits; the own approved PDFp19 governs. Select one of the two textile elective groups, or an approved outside minor with eligible English/textile supplementary credits to reach18. EL296 may satisfy an English minor prerequisite/course-count condition but its credits cannot be counted twice. GE100 cannot count as free electives. TU234 is printed as1 credit in both sources although its group asks for one3-credit course; it alone cannot complete that block and the discrepancy needs faculty confirmation. The compulsory-major heading is51 and rows sum51, but one PDF sentence says50. TG491 English is corrupted in the PDF; the Registrar title is retained. Grades/GPA, approved outside-minor rules, practice hours, language, equivalence and other cohort/graduation conditions require separate confirmation.',
        'sourceNoteTh':'สิ่งทอ2566 รวม135: GE30 เฉพาะ99(พื้นฐาน22 บังคับ51 บังคับนอกสาขา8 โท/เลือก18) เสรี6 GEบังคับ6วิชา18 และเลือก1วิชาในแต่ละ4กลุ่มเพิ่มกลุ่มละ3 MR200=2 MR206=3 EC210=3 เป็นบังคับทั้งหมด ทะเบียนสลับหน่วยกิตMR200/MR206จึงใช้PDFอนุมัติหน้า19 เลือกกลุ่มสิ่งทอหนึ่งจากสองกลุ่ม หรือโทภายนอกที่อนุมัติและวิชาอังกฤษ/สิ่งทอที่มีสิทธิ์เสริมครบ18 EL296อาจใช้ตามเงื่อนไขจำนวนวิชาโทอังกฤษได้แต่หน่วยกิตห้ามนับซ้ำ เสรีห้ามGE100 TU234ทั้งสองแหล่งระบุ1แต่กลุ่มให้เลือก1วิชา3 จึงไม่ถือว่าTU234วิชาเดียวครบกลุ่มและต้องยืนยันคณะ หัวข้อบังคับ51และผลรวมรายวิชา51แต่ข้อความPDFอีกแห่งพิมพ์50 ชื่ออังกฤษTG491ในPDFผิดจึงคงชื่อทะเบียน ต้องตรวจเกรดGPA โทภายนอก ชั่วโมงฝึก ภาษา เทียบโอนและเงื่อนไขรุ่น/จบแยก'}}

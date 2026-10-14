"""Food Science and Innovation: current Registrar2568 course structure."""
from itertools import combinations


def build_food_innovation_requirements(rows,g,req,ge_100):
    doc='Official-Web-Source-Pages/Registrar-Science-Food-Science-Innovation-2568.html'
    catalog={c['code']:c for c in rows[doc]}
    select=lambda prefix:sorted(c['code'] for c in catalog.values() if c['groupTh'].startswith(prefix))
    ge='EL105 FD216 FIN204 SF101 FIN201 TU100'.split()
    foundation=select('2.1 ');compulsory=select('2.2 ');major=select('2.3 ');options=select('2.4 ')
    fixed=ge+foundation+compulsory+major
    assert len(catalog)==90 and len(fixed)==39 and sum(catalog[c]['credits'] for c in fixed)==104
    groups=[g('fin-ge','วิชาศึกษาทั่วไป','General education',30),
            g('fin-ge-fixed','วิชาศึกษาทั่วไปที่ระบุ','Specified GE courses',18,'fin-ge',ge,priority=120),
            g('fin-specialized','วิชาเฉพาะ','Specialized courses',92),
            g('fin-foundation','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundations',15,'fin-specialized',foundation,priority=120),
            g('fin-compulsory','วิชาบังคับ','Compulsory courses',8,'fin-specialized',compulsory,priority=120),
            g('fin-major','วิชาบังคับเลือกครบตามที่ระบุ','All specified major courses',63,'fin-specialized',major,priority=120),
            g('fin-options','วิชาเลือก','Major electives',6,'fin-specialized',options,priority=100,isSelectablePool=True),
            g('fin-free','วิชาเลือกเสรี','Free electives',6),
            g('fin-free-language','วิชาเลือกเสรีภาษาที่ไม่ใช่ภาษาอังกฤษ','Non-English language free electives',3,'fin-free',allowManualOutsideCourses=True,
              excludeCourseCodes=ge_100,excludeCoursePrefixes=['EL']),
            g('fin-free-general','วิชาเลือกเสรีทั่วไป','General free electives',3,'fin-free',excludeCourseCodes=ge_100)]
    requirements=[req('fin-'+key+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'fin-'+key)
                  for key,cs in [('ge-fixed',ge),('foundation',foundation),('compulsory',compulsory),('major',major)]]
    for key,th,en,cs,count,credits in [('world-selected','โลกและสังคมเลือกTU109/CIS105','TU109 or CIS105',select('1.1 '),1,3),
                                     ('world-extra','โลกและสังคมเพิ่มเติม','Additional global awareness',select('1.1.1 '),1,3),
                                     ('wellbeing','สุขภาวะและทักษะแห่งอนาคต','Well-being and future skills',select('1.4 '),2,6)]:
        groups.append(g('fin-ge-'+key,th,en,credits,'fin-ge',cs,priority=100,isSelectablePool=True,
                        exclusiveCourseGroups=[{'nameTh':' + '.join(route),'nameEn':' + '.join(route),'courseCodes':list(route)} for route in combinations(cs,count)]))
        requirements.append(req('fin-ge-'+key+'-required',th,en,cs,'fin-ge-'+key,count))
    requirements.append(req('fin-options-required','วิชาเอกเลือกอย่างน้อย2วิชา','At least two major electives',options,'fin-options',2))
    return {'science-8da20de0ccc5':{'totalCredits':128,'curriculumYear':'2568','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
        'sourceNoteEn':'Current own Registrar2568 entry:128=GE30+specialized92(foundations15+compulsory8+specified major63+electives6)+free6. GE is one of TU109/CIS105, one additional global-awareness course, fixedEL105/FIN204/FD216/SF101/TU100/FIN201 and two of TU201/202/209/301. The23 specified major courses total63 and are all required despite the compulsory-choice heading. FIN490 is6credits, FIN100/101/391 are1 each. Free electives require3credits of a non-English language plus3 general credits; the language slot requires manual eligibility confirmation and GE100 cannot count. The faculty-linked full approved2566 PDF also totals128 and confirms the specialized92 and language-free3/general-free3 structure, but it offers wider GE choices than the Registrar2568 entry. The2568 amendment/cohort applicability and changed titles/GE options need confirmation; old GE alternatives are not automatically added to this current entry. Grades/GPA, internship hours, language-course eligibility, equivalence and other graduation conditions require separate checks.',
        'sourceNoteTh':'ทะเบียนหลักสูตร2568ปัจจุบัน รวม128: GE30 เฉพาะ92(พื้นฐาน15 บังคับ8 บังคับเลือกที่ระบุ63 เลือก6) เสรี6 GEเลือกTU109/CIS105หนึ่ง เพิ่มโลก/สังคมอีกหนึ่ง บังคับEL105 FIN204 FD216 SF101 TU100 FIN201 และเลือก2จากTU201/202/209/301 เอกที่ระบุ23วิชา63เป็นบังคับทั้งหมดแม้หัวข้อบังคับเลือก FIN490มี6 FIN100/101/391มี1 เสรีต้องภาษาที่ไม่ใช่อังกฤษ3และทั่วไป3 กลุ่มภาษาต้องยืนยันสิทธิ์ก่อนจัดด้วยตนเอง เสรีห้ามGE100 PDFอนุมัติ2566ที่คณะเชื่อมไว้รวม128และยืนยันเฉพาะ92/เสรีภาษา3ทั่วไป3แต่ตัวเลือกGEกว้างกว่าทะเบียน2568 ต้องยืนยันการแก้ไข2568 รุ่นเข้า ชื่อและตัวเลือกGEที่เปลี่ยน จึงไม่เพิ่มตัวเลือกเก่าอัตโนมัติ ต้องตรวจเกรดGPA ชั่วโมงฝึก สิทธิ์วิชาภาษา เทียบโอนและเงื่อนไขจบแยก'}}

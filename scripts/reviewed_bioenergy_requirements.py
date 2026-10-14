"""Bioenergy2566: approved123-credit cooperative and research routes."""
from copy import deepcopy
from itertools import combinations


def build_bioenergy_requirements(rows,g,req,ge_100):
    doc='Official-Web-Source-Pages/Registrar-Science-Bioenergy-2566.html'
    catalog={c['code']:c for c in rows[doc]}
    ge='EL105 LAS101 TU155 TU156 EL296 TU108 TU100'.split()
    foundation='MA209 MA218 SC113 SC128 SC135 SC163 SC173 SC185'.split()
    core='BEB100 BEB101 BEB140 BEB200 BEB220 BEB221 BEB240 BEB241 BEB242 BEB243 BEB290 BEB300 BEB320 BEB340 BEB341 BEB342 BEB343 BEB360'.split()
    fixed=ge+foundation+core
    research_options='BEB406 BEB407 BEB426 BEB427'.split()
    options='BEB306 BEB307 BEB308 BEB346 BEB366 BEB367 BEB368 BEB369 BEB387'.split()
    ge_choices='TU101 TU109 TU102 TU106 TU103 TU107'.split()
    assert len(catalog)==60 and len(fixed)==33 and sum(catalog[c]['credits'] for c in fixed)==89
    assert sum(catalog[c]['credits'] for c in core)==50
    paths=[]
    for key,th,en,route_fixed in [('cooperative','สหกิจศึกษา','Cooperative education','BEB396 BEB496 BEB497'.split()),
                                  ('research-project','วิจัยบูรณาการ — โครงงานพิเศษ','Integrated research — special projects','BEB386 BEB486 BEB487'.split()),
                                  ('research-international','วิจัยบูรณาการ — ฝึกวิจัยต่างประเทศ','Integrated research — international research','BEB386 BEB488 BEB489'.split())]:
        cooperative=key=='cooperative'
        eligible=fixed+ge_choices+route_fixed+options+([] if cooperative else research_options)
        groups=[g('beb-ge','วิชาศึกษาทั่วไป','General education',30),
                g('beb-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Compulsory GE',21,'beb-ge',ge,priority=120),
                g('beb-specialized','วิชาเฉพาะ','Specialized courses',87),
                g('beb-foundation','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundations',18,'beb-specialized',foundation,priority=120),
                g('beb-core','วิชาแกน','Core courses',50,'beb-specialized',core,priority=120),
                g('beb-route',th,en,13,'beb-specialized'),
                g('beb-route-fixed','วิชาบังคับตามแผน','Compulsory courses in the selected plan',13 if cooperative else 7,'beb-route',route_fixed,priority=120),
                g('beb-options','วิชาบังคับเลือก','Compulsory-choice electives',6,'beb-specialized',options,priority=100,isSelectablePool=True),
                g('beb-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
        requirements=[req('beb-'+k+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'beb-'+k)
                      for k,cs in [('ge-fixed',ge),('foundation',foundation),('core',core),('route-fixed',route_fixed)]]
        if not cooperative:
            groups.append(g('beb-research-options','วิจัยบูรณาการกลุ่ม1 เลือก2จาก4','Research group1: choose two of four',6,'beb-route',research_options,priority=110,isSelectablePool=True,
                            exclusiveCourseGroups=[{'nameTh':' / '.join(cs),'nameEn':' / '.join(cs),'courseCodes':list(cs)} for cs in combinations(research_options,2)]))
            requirements.append(req('beb-research-options-required','วิจัยบูรณาการกลุ่ม1 เลือก2จาก4','Choose two research group1 courses',research_options,'beb-research-options',2))
        for k,th_label,en_label,cs in [('world','โลกและสังคม','Global awareness',['TU101','TU109']),
                                      ('communication','สุนทรียะและการสื่อสารเพิ่มเติม','Additional aesthetics and communication',['TU102','TU106']),
                                      ('science','คณิตศาสตร์วิทยาศาสตร์เทคโนโลยีเพิ่มเติม','Additional mathematics, science and technology',['TU103','TU107'])]:
            groups.append(g('beb-ge-'+k,th_label,en_label,3,'beb-ge',cs,priority=100,isSelectablePool=True,
                            exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in cs]))
            requirements.append(req('beb-ge-'+k+'-required',th_label+' เลือก1',en_label+' (choose one)',cs,'beb-ge-'+k,1))
        assert len(fixed+route_fixed)==36 and sum(catalog[c]['credits'] for c in fixed+route_fixed)==(102 if cooperative else 96)
        paths.append({'id':'beb-'+key,'nameTh':th,'nameEn':en,'totalCredits':123,'courseCategoryReview':{'requiredCourseCodes':fixed+route_fixed,'includeCourseCodes':eligible},
                      'requirementGroups':groups,'requirements':requirements})
    return {'science-f08969419d19':{'totalCredits':123,'curriculumYear':'2566','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':deepcopy(paths[0]['requirementGroups']),'requirements':deepcopy(paths[0]['requirements']),'pathways':paths,
        'sourceNoteEn':'Approved Bioenergy and Biochemical Refinery Technology2566:123=GE30+specialized87(foundations18+core50+selected route13+compulsory-choice electives6)+free6. Seven GE courses21 are fixed; choose one3-credit course in each of the world(TU101/TU109), additional communication(TU102/TU106) and additional science(TU103/TU107) pools. Restored TU109 from the approved PDFp14; the Registrar omits that alternative. Choose a cooperative or integrated-research path(default:cooperative). Cooperative requires BEB3961+BEB4966+BEB4976; both placements require at least450hours. Research requires BEB3861, two of BEB406/407/426/427(6), and one complete pair BEB486/487 or BEB488/489(6); do not combine the two pairs. The Registrar states both6-credit subgroups; the approved PDF lists the same courses and the study plan allocates four research courses12, with pair prerequisites in descriptions pp40–41. BEB2901requires at least240hours. Free electives exclude GE100. Prerequisites, grades/GPA, language, placement approval/hours, equivalence and other cohort/graduation conditions need separate confirmation. The department-linked2561 curriculum is historical and is not the2566 degree source.',
        'sourceNoteTh':'พลังงานชีวภาพและการแปรรูปเคมีชีวภาพ2566 รวม123: GE30 เฉพาะ87(พื้นฐาน18 แกน50 แผน13 บังคับเลือก6) เสรี6 GEบังคับ7วิชา21และเลือกหนึ่งวิชา3ในแต่ละกลุ่มโลกTU101/TU109 สื่อสารTU102/TU106 วิทยาศาสตร์TU103/TU107 คืนTU109จากPDFอนุมัติหน้า14ซึ่งทะเบียนขาด เลือกแผนสหกิจหรือวิจัย(เริ่มต้นสหกิจ) สหกิจบังคับBEB3961+BEB4966+BEB4976 ฝึกแต่ละสหกิจอย่างน้อย450ชั่วโมง วิจัยบังคับBEB3861 เลือก2จากBEB406/407/426/427รวม6 และคู่BEB486/487หรือBEB488/489รวม6หนึ่งคู่ ห้ามผสมคู่ ทะเบียนระบุกลุ่มย่อย6ทั้งสอง PDFอนุมัติระบุรายวิชาเดียวกัน แผนเรียนจัดวิจัย4วิชา12และคำอธิบายหน้า40–41กำหนดวิชาก่อนของแต่ละคู่ BEB2901ฝึกอย่างน้อย240ชั่วโมง เสรีห้ามGE100 ต้องตรวจวิชาก่อน เกรดGPA ภาษา การอนุมัติและชั่วโมงฝึก เทียบโอนและเงื่อนไขรุ่น/จบแยก PDF2561ที่เว็บภาควิชาลิงก์เป็นฉบับเก่าไม่ใช้แทน2566'}}

"""Agricultural Technology2566: three majors, each with two136-credit plans."""
from copy import deepcopy


def agriculture_pools():
    return {
        'plant':('เทคโนโลยีการผลิตพืช','Plant Production Technology',
                 'AT311 AT312 AT313 AT411 AT421 AT422 AT423'.split(),
                 'AT316 AT317 AT318 AT326 AT327 AT328 AT329 AT416 AT417 AT418 AT419 AT426 AT427 AT428 AT429 AT476'.split()),
        'animal':('เทคโนโลยีการผลิตสัตว์','Animal Production Technology',
                  'AT331 AT332 AT333 AT451 AT452 AT453 AT454'.split(),
                  'AT336 AT337 AT346 AT356 AT357 AT358 AT436 AT437 AT438 AT439 AT446 AT447 AT448 AT449 AT456 AT457 AT458 AT459'.split()),
        'soil':('การจัดการดินและอารักขาพืช','Soil Management and Plant Protection',
                'AT361 AT362 AT363 AT461 AT462 AT463 AT464'.split(),
                'AT366 AT367 AT368 AT369 AT406 AT407 AT466 AT467 AT468 AT469 AT478 AT486 AT488'.split()),
    }


def build_agricultural_technology_requirements(rows,g,req,ge_100):
    doc='Science-and-Technology/BSc-Agricultural-Technology-2566-Full-Curriculum.pdf'
    catalog={c['code']:c for c in rows[doc]}
    ge='TU109 EL105 LAS101 TU155 TU156'.split()
    science='MA113 SC113 SC128 SC135 SC163 SC173 SC185 BT201 BT202 BT242 BT243 BT282 BT284'.split()
    stats='ST338 ST431'.split()
    core='AT101 AT102 AT261 AT262 AT271 AT281 AT381 AT491'.split()
    training='AT191 AT291 AT292'.split()
    general='AT306 AT307 AT308 AT309 AT376 AT408 AT409 AT477 AT479 AT487 AT489'.split()
    fixed=ge+science+core+training
    pools=agriculture_pools();paths=[]
    assert len(catalog)==138 and len(fixed)==29 and sum(catalog[c]['credits'] for c in fixed)==67
    for major_key,(th,en,major,options) in pools.items():
        for plan_key,plan_th,plan_en in [('project','ปัญหาพิเศษ','Special project'),('cooperative','สหกิจศึกษา','Cooperative education')]:
            project=plan_key=='project';agricore=core+(['AT492'] if project else [])
            practice=training+(['AT391'] if project else ['AT493'])
            route_fixed=ge+science+agricore+practice+major
            eligible=sorted(set(ge+science+stats+agricore+practice+major+options+general+
                                'TU101 TU122 TU124 LAS105 TU102 TU106 TU115 TU116 AS171 AS172 CH171 CH172 TU103 TU107 TU143 TU108 TU201 TU202 TU209 TU301 TU309 TU100 TU200 TU221 TU222'.split()))
            groups=[g('agri-ge','วิชาศึกษาทั่วไป','General education',30),
                    g('agri-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Compulsory GE',15,'agri-ge',ge,priority=120),
                    g('agri-specialized','วิชาเฉพาะด้าน','Specialized courses',100),
                    g('agri-science','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundations',30,'agri-specialized'),
                    g('agri-science-fixed','วิทยาศาสตร์และคณิตศาสตร์บังคับ','Compulsory science and mathematics',27,'agri-science',science,priority=120),
                    g('agri-statistics','การออกแบบการทดลองเลือกหนึ่ง','Experimental design alternative',3,'agri-science',stats,priority=110,isSelectablePool=True,
                      exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in stats]),
                    g('agri-core','พื้นฐานเกษตรศาสตร์','Agricultural foundations',24 if project else 22,'agri-specialized',agricore,priority=120),
                    g('agri-major','วิชาเอก'+th,en+' major',42 if project else 39,'agri-specialized'),
                    g('agri-major-fixed','วิชาเอกบังคับ','Compulsory major courses',21,'agri-major',major,priority=120),
                    g('agri-major-options','วิชาเอกเลือกและเทคโนโลยีการเกษตร','Major and agricultural technology electives',21 if project else 18,'agri-major',options+general,priority=100,isSelectablePool=True),
                    g('agri-practice','ฝึกภาคสนามและสหกิจศึกษา','Field practice and cooperative education',4 if project else 9,'agri-specialized',practice,priority=120),
                    g('agri-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
            requirements=[req('agri-'+key+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,'agri-'+key)
                          for key,cs in [('ge-fixed',ge),('science-fixed',science),('core',agricore),('major-fixed',major),('practice',practice)]]
            requirements += [req('agri-statistics-required','ST338หรือST431','ST338 or ST431',stats,'agri-statistics',1),
                             req('agri-major-options-own-required','เอกเลือกตามวิชาเอกอย่างน้อย15หน่วยกิต','At least15credits from the selected major elective pool',options,'agri-major-options',5)]
            for key,th_label,en_label,cs in [('world','โลกและสังคมเพิ่มเติม','Additional global awareness','TU101 TU122 TU124'.split()),
                                             ('communication','การสื่อสารเพิ่มเติม','Additional communication','LAS105 TU102 TU106 TU115 TU116 AS171 AS172 CH171 CH172'.split()),
                                             ('science','วิทยาศาสตร์เพิ่มเติม','Additional science','TU103 TU107 TU143'.split()),
                                             ('wellbeing','สุขภาวะ','Well-being','TU108 TU201 TU202 TU209 TU301 TU309'.split()),
                                             ('service','บริการสังคม','Social services','TU100 TU200 TU221 TU222'.split())]:
                groups.append(g('agri-ge-'+key,th_label,en_label,3,'agri-ge',cs,priority=100,isSelectablePool=True,
                                exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in cs]))
                requirements.append(req('agri-ge-'+key+'-required',th_label+' (เลือก1)',en_label+' (choose1)',cs,'agri-ge-'+key,1))
            assert sum(catalog[c]['credits'] for c in route_fixed)==(91 if project else 94)
            assert len(route_fixed)==(38 if project else 37)
            paths.append({'id':'agri-'+major_key+'-'+plan_key,'nameTh':th+' — '+plan_th,'nameEn':en+' — '+plan_en,'totalCredits':136,
                          'courseCategoryReview':{'requiredCourseCodes':route_fixed,'includeCourseCodes':eligible},'requirementGroups':groups,'requirements':requirements})
    return {'science-cfd6590e0668':{'totalCredits':136,'curriculumYear':'2566','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':deepcopy(paths[0]['requirementGroups']),'requirements':deepcopy(paths[0]['requirements']),'pathways':paths,
        'sourceNoteEn':'Approved Agricultural Technology2566:136=GE30+specialized100+free6. Choose one of three majors and its project or cooperative plan(default:plant/project). Science30 is27fixed+ST338/ST4313. Agricultural core24/project includesAT4922; cooperative core22 excludes it. Each major has seven fixed3-credit courses21. Major options are21/project or18/cooperative; at least15 must come from the selected major, with remaining6/3 from that major or the shared agricultural-technology pool. Other-major electives do not automatically satisfy that minimum. Project practice:AT191/291/292/3911each; cooperative:AT191/291/2921each+AT4936, excludesAT391. Required field hours100/150/150/300 respectively; cooperative is a full semester. Added AT4493 from the own current PDF; it is absent from the Registrar animal table. Restored the plant practice courses omitted from its Registrar page. All five specified GE courses15 are compulsory; one course3 from each of five additional GE pools. Free electives exclude GE100. Major declaration, prerequisite/grade/GPA, field/cooperative hours, language, equivalence and other cohort/graduation conditions need separate confirmation.',
        'sourceNoteTh':'เกษตร2566 รวม136: GE30 เฉพาะ100 เสรี6 เลือกหนึ่งใน3วิชาเอกและแผนปัญหาพิเศษ/สหกิจ(เริ่มต้นพืช/ปัญหาพิเศษ) วิทยาศาสตร์30คือบังคับ27+ST338/ST4313 แกนเกษตรปัญหาพิเศษ24รวมAT4922 สหกิจ22ไม่รวม เอกแต่ละสาขาบังคับ7วิชา21 เลือก21/18โดยอย่างน้อย15จากกลุ่มเอกตนเองและส่วนเหลือ6/3จากกลุ่มเอกหรือเทคโนโลยีเกษตร ไม่ใช้เอกอื่นแทนขั้นต่ำนี้อัตโนมัติ ปัญหาพิเศษฝึกAT191/291/292/391วิชาละ1 สหกิจฝึกAT191/291/292วิชาละ1และAT4936ไม่เรียนAT391 ชั่วโมงฝึก100/150/150/300ตามลำดับ สหกิจเต็มเทอม เพิ่มAT4493จากPDFปัจจุบันซึ่งทะเบียนสัตว์ไม่มีและคืนวิชาฝึกพืชที่หน้าทะเบียนขาด GEที่ระบุ5วิชา15บังคับและเลือกหนึ่งวิชา3ในแต่ละ5กลุ่มเพิ่มเติม เสรีห้ามGE100 ต้องตรวจประกาศวิชาเอก วิชาก่อน เกรดGPA ชั่วโมงฝึก/สหกิจ ภาษา เทียบโอนและเงื่อนไขรุ่น/จบแยก'}}

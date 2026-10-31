"""Sports Management2567: separate required sport and coaching choices."""
from itertools import combinations


def sports_management_pools():
    return {
        'ge-global': ('ความเท่าทันโลกและสังคม', 'Global awareness and social literacy', 9, 'TU311 CIS105 TU233'.split(), None),
        'ge-communication': ('สุนทรียะและทักษะการสื่อสาร', 'Aesthetics and communication skills', 6, 'EL105 LAS101'.split(), None),
        'ge-science': ('คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี', 'Mathematics, science and technology', 6, 'TU103 TU107'.split(), None),
        'ge-wellbeing': ('สุขภาวะและทักษะแห่งอนาคต', 'Well-being and future skills', 6, 'TU108 TU201'.split(), None),
        'ge-service': ('บริการสังคมและการเรียนรู้จากการปฏิบัติ', 'Social services and experiential learning', 3, ['TU100'], None),
        'foundation': ('ความรู้พื้นฐานทางการกีฬา', 'Sports foundations', 12, 'SD161 SN245 SN293 SD210'.split(), None),
        'management-fixed': ('การจัดการกีฬาบังคับ', 'Compulsory sport management', 33, 'SD160 SD260 SD261 SD262 SD263 SD360 SD361 SD364 SD365 SD461 SD462'.split(), None),
        'sports-fixed': ('กีฬาบังคับ', 'Compulsory sports', 4, 'SN211 SN213 SN220 SN311'.split(), None),
        'management-choice': ('การจัดการกีฬา (เลือก2)', 'Sport management (choose2)', 6, 'SD362 SD363 SD460 SD463'.split(), 2),
        'team': ('กีฬาประเภททีม (เลือก1)', 'Team sport (choose1)', 1, 'SN214 SN215 SN216 SN218 SN332'.split(), 1),
        'individual': ('กีฬาประเภทบุคคล (เลือก1)', 'Individual sport (choose1)', 1, 'SN212 SN221 SN222 SN325'.split(), 1),
        'combat': ('กีฬาประเภทต่อสู้ (เลือก1)', 'Combat sport (choose1)', 1, 'SN316 SN317 SN331'.split(), 1),
        'other-sport': ('กีฬาอื่น (เลือก1)', 'Other sport (choose1)', 1, 'SN324 SN326 SN328 SN333'.split(), 1),
        'coaching': ('การฝึกสอนกีฬา (เลือก2)', 'Sport coaching (choose2)', 4, 'BSC372 BSC375 BSC380 BSC382'.split(), 2),
        'science': ('วิทยาศาสตร์พื้นฐานทางสุขภาพและทางกีฬา', 'Health and sports science foundations', 7, 'SN241 SN244 SN252'.split(), None),
        'practice': ('โครงงานและฝึกประสบการณ์ทางกีฬา', 'Projects and sports field work', 15, 'SD371 SD470 SD471'.split(), None),
    }


def build_sports_management_requirements(rows, g, req, ge_100):
    doc = 'Allied-Health/BSc-Sports-Management-2567.pdf'
    catalog = {c['code']:c for c in rows[doc]}
    pools = sports_management_pools()
    assert len(catalog)==59
    groups = [g('sm-ge','วิชาศึกษาทั่วไป','General education',30),
              g('sm-specialized','วิชาเฉพาะ','Specialized courses',85),
              g('sm-management-skills','การจัดการกีฬาและทักษะทางกีฬา','Sport management and sports skills',59,'sm-specialized'),
              g('sm-management','การบริหารการจัดการกีฬา','Sport administration and management',47,'sm-management-skills'),
              g('sm-choices','วิชาเอกเลือก','Major choices',10,'sm-management'),
              g('sm-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
    requirements=[]
    fixed=[]
    for key,(th,en,credits,codes,count) in pools.items():
        assert set(codes)<=catalog.keys(),key
        parent='sm-ge' if key.startswith('ge-') else 'sm-management-skills' if key=='foundation' else 'sm-management' if key in ['management-fixed','sports-fixed'] else 'sm-choices' if key in ['management-choice','team','individual','combat','other-sport'] else 'sm-specialized'
        kw={}
        if count:
            routes=[list(c) for c in combinations(codes,count)]
            assert all(sum(catalog[c]['credits'] for c in route)==credits for route in routes)
            kw.update(isSelectablePool=True,exclusiveCourseGroups=[{'nameTh':' + '.join(route),'nameEn':' + '.join(route),'courseCodes':route} for route in routes])
        else:
            assert sum(catalog[c]['credits'] for c in codes)==credits,(key,credits)
            fixed+=codes
        groups.append(g('sm-'+key,th,en,credits,parent,codes,priority=100,**kw))
        requirements.append(req('sm-'+key+'-required',th,en,codes,'sm-'+key,count))
    assert len(fixed)==35
    assert sum(catalog[c]['credits'] for c in fixed)==101
    return {'allied-health-09c8cb29dbe3':{
        'totalCredits':121,'curriculumYear':'2567','courseCategoryReview':{'requiredCourseCodes':fixed},
        'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
        'sourceNoteEn':'Sports Management2567:121 credits, GE30+specialized85+free6. Fixed courses total101 credits. Specialized85 comprises sports foundation12, compulsory management33, compulsory sports4, management choices6(choose2), one1-credit course each from team/individual/combat/other sports4, coaching4(choose2), science7 and projects/fieldwork15. SD471 is9 credits and requires at least540 hours. Excess courses in a closed choice group do not count there; eligible unused courses may be assigned to free electives. GE100 cannot count as free electives. At least90 additional hours of sports-management experience, GPA2.00, grades, language, transfer and other faculty/university conditions need separate confirmation.',
        'sourceNoteTh':'การจัดการกีฬา2567 รวม121หน่วยกิต GE30 เฉพาะ85 เสรี6 วิชาบังคับรวม101หน่วยกิต เฉพาะประกอบด้วยพื้นฐานกีฬา12 การจัดการบังคับ33 กีฬาบังคับ4 การจัดการเลือก2วิชา6หน่วยกิต กีฬาเลือกประเภททีม/บุคคล/ต่อสู้/อื่นอย่างละ1วิชา1หน่วยกิตรวม4 ฝึกสอนเลือก2วิชา4หน่วยกิต วิทยาศาสตร์7 และโครงงาน/ฝึกงาน15 SD471มี9หน่วยกิตและฝึกอย่างน้อย540ชั่วโมง วิชาเกินในกลุ่มเลือกไม่นับในกลุ่มนั้น; วิชาที่ยังไม่ใช้และมีสิทธิ์อาจจัดเป็นเสรีได้ เสรีห้ามGE100 ต้องตรวจประสบการณ์บริหารกีฬาเพิ่มอย่างน้อย90ชั่วโมง GPA2.00 เกรด ภาษา การเทียบโอน และเงื่อนไขคณะ/มหาวิทยาลัยแยก',
    }}

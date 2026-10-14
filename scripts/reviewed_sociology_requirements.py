"""Own2566 Sociology curricula and faculty distribution forms for entrants66–69."""
import copy
import json
from itertools import combinations, product


def build_sociology_requirements(root, rows, g, req, ge_100):
    reference = json.loads((root/'scripts/curriculum-liberal-arts-reviewed-structures.json').read_text(encoding='utf-8'))
    ge_rows = copy.deepcopy(reference['generalEducationCourses'])
    # LAS101 is absent from this Registrar snapshot. Its 2023 GE identity and
    # category are printed on p14 of the approved Business Communication book.
    las101 = copy.deepcopy(next(c for c in rows['Liberal-Arts/BA-Business-Communication-2021-Current.pdf'] if c['code'] == 'LAS101'))
    las101['groupTh'] = '1.2 หมวดสุนทรียะและทักษะการสื่อสาร'
    ge_rows.append(las101)
    ge_codes = sorted({c['code'] for c in ge_rows} | {'TU121', 'SA240', 'SA242'})
    ge_forbidden = sorted(set(ge_100) | {c for c in ge_codes if c[-3] == '1'})
    category_names = [(1,'ความเท่าทันโลกและสังคม','World and society'),
                      (2,'สุนทรียะและการสื่อสาร','Aesthetics and communication'),
                      (3,'คณิตศาสตร์ วิทยาศาสตร์และเทคโนโลยี','Mathematics, science and technology'),
                      (4,'สุขภาวะและทักษะแห่งอนาคต','Well-being and future skills'),
                      (5,'บริการสังคมและการปฏิบัติ','Service and experiential learning')]
    research_ge = {1:'SA240 SA242 TU101 TU109 TU121'.split(),
                   2:'EL105 LAS101 TU102 TU106'.split(),
                   3:'TU103 TU107'.split(),4:['TU108'],5:['TU100']}

    def ge_requirements(prefix, group, research, current):
        requirements = []
        for n, th, en in category_names:
            pool = (research_ge[n] if research else
                    sorted({c['code'] for c in ge_rows if (c.get('groupTh') or '').startswith(f'1.{n}')} |
                           ({'TU121','SA240','SA242'} if n == 1 else set())))
            if research and current:
                pool = [code for code in pool if code != 'TU106']
            requirement = req(prefix+f'-ge-category-{n}', th+'อย่างน้อย3หน่วยกิต', en+' (at least3 credits)', pool, group, 1)
            requirement['requiredCredits'] = 3
            requirements.append(requirement)
        if current:
            requirements.append(req(prefix+'-ge-el105','EL105บังคับสำหรับรหัส68–69','EL105 compulsory for entrants68–69',['EL105'],group))
        return requirements

    def with_cohorts(definition, prefix, ge_group, research):
        pool = sorted({c for cs in research_ge.values() for c in cs}) if research else ge_codes
        definition['requirementGroups'].insert(0,g(ge_group,'วิชาศึกษาทั่วไปครบ5หมวด','General education across all five categories',30,
                                                   cs=pool,priority=40,isSelectablePool=True))
        base = copy.deepcopy(definition['requirements'])
        definition['requirements'] = base + ge_requirements(prefix,ge_group,research,False)
        definition['pathways'] = []
        for cohort, current in [('66-67',False),('68-69',True)]:
            groups = copy.deepcopy(definition['requirementGroups'])
            if research and current:
                groups[0]['courseCodes'] = [c for c in pool if c != 'TU106']
                groups[0]['excludeCourseCodes'] = ['TU106']
            required = definition['courseCategoryReview']['requiredCourseCodes'] + (['EL105'] if current else [])
            definition['pathways'].append({
                'id':prefix+'-cohort-'+cohort,'nameTh':'รหัสนักศึกษา '+cohort.replace('-', '–'),'nameEn':'Entrants '+cohort.replace('-', '–'),
                'totalCredits':129,'useExplicitRequirementGroupsOnly':True,
                'requirementGroups':groups,'requirements':base+ge_requirements(prefix,ge_group,research,current),
                'courseCategoryReview':{'requiredCourseCodes':required},
                'sourceNoteTh':'ใบกระจายโครงสร้างหลักสูตร2566 สำหรับรหัส'+cohort+': '+('EL105เป็นวิชาบังคับศึกษาทั่วไป' if current else 'ไม่ได้กำหนดEL105เป็นวิชาบังคับ')+' ต้องครบ5หมวด หมวดละอย่างน้อย3หน่วยกิต รวม30',
                'sourceNoteEn':'Own2566 distribution form for entrants'+cohort+': '+('EL105 is compulsory in GE.' if current else 'EL105 is not universally compulsory.')+' GE requires all five categories, at least3 credits each and30 total. '+('The68–69 Research form omits TU106 from its arranged GE choices.' if research and current else ''),
            })
        definition['useExplicitRequirementGroupsOnly'] = True
        definition['totalCredits'] = 129
        definition['curriculumYear'] = '2566'
        return definition

    doc = 'Sociology-and-Anthropology/BA-Soc-Anth-2566-Curriculum.pdf'
    fixed = 'SO201 SO216 SO401 AN201 AN310 SA110 SA211 SA419'.split()
    outside = 'PY200 GE121 EC210 PO211 JC200 JC210'.split()
    sociology_options = 'SO210 SO240 SO321 SO331 SO350'.split()
    anthropology_options = 'AN226 AN322 AN361 AN420 AN424'.split()
    museum_options = 'AN226 AN251 AN321 AN333 AN345 AN421 AN443'.split()
    routes = [['SO310','SO312',*choice] for choice in combinations(sociology_options,2)]
    routes += [['AN241','AN251','AN311',choice] for choice in anthropology_options]
    routes += [[*foundation,method,practice] for foundation,method,practice in
               product(combinations(['AN241','AN242','AN243'],2),['SO310','SO312','AN311'],museum_options)]
    assert len(routes) == 78 and all(len(set(route)) == 4 for route in routes)
    emphasis = sorted({code for route in routes for code in route})
    exclusive = [{'nameTh':','.join(route),'nameEn':','.join(route),'courseCodes':route} for route in routes]
    groups = [
        g('soc-anth-specific','2. วิชาเฉพาะ','2. Specific courses',87),
        g('soc-anth-major','2.1 วิชาเอก','2.1 Major',69,'soc-anth-specific'),
        g('soc-anth-major-common','2.1.1 วิชาบังคับร่วม','2.1.1 Shared required courses',24,'soc-anth-major',fixed,priority=130),
        g('soc-anth-major-emphasis','2.1.2 วิชาบังคับเน้นหนักหนึ่งแบบ','2.1.2 One complete emphasis',12,'soc-anth-major',emphasis,
          priority=110,requiredCourses=4,isSelectablePool=True,exclusiveCourseGroups=exclusive),
        g('soc-anth-faculty-electives','2.1.3 วิชาเลือกในคณะ','2.1.3 Faculty electives',24,'soc-anth-major',
          cs=sorted({c['code'] for c in rows[doc] if c['code'].startswith(('SO','AN','SA'))}),
          coursePrefixes=['SO','AN','SA'],excludeCourseCodes=['TU121'],priority=10,isSelectablePool=True),
        g('soc-anth-outside-faculty','2.1.4 วิชาบังคับนอกคณะ','2.1.4 Required outside-faculty courses',9,'soc-anth-major'),
        g('soc-anth-outside-english','ภาษาอังกฤษบังคับนอกคณะ','Compulsory outside-faculty English',3,'soc-anth-outside-faculty',['EL281'],priority=150),
        g('soc-anth-outside-choices','วิชานอกคณะเลือก2วิชา','Choose two outside-faculty courses',6,'soc-anth-outside-faculty',outside,
          priority=140,requiredCourses=2,isSelectablePool=True),
        g('soc-anth-minor','2.2 วิชาโท/วิชาโทเสรี','2.2 Complete minor/free minor',18,'soc-anth-specific',excludeCourseCodes=ge_forbidden),
        g('soc-anth-free-electives','3. วิชาเลือกเสรี','3. Free electives',12,excludeCourseCodes=ge_forbidden),
    ]
    requirements = [req('soc-anth-major-common','วิชาบังคับร่วมครบ8วิชา','All eight shared required courses',fixed,'soc-anth-major-common'),
                    req('soc-anth-major-emphasis','ครบหนึ่งแบบเน้นหนัก4วิชา','One complete four-course emphasis',emphasis,'soc-anth-major-emphasis',4),
                    req('soc-anth-outside-faculty','EL281บังคับนอกคณะ','Compulsory outside-faculty EL281',['EL281'],'soc-anth-outside-english'),
                    req('soc-anth-outside-choice','วิชานอกคณะเลือก2วิชา','Choose two outside-faculty courses',outside,'soc-anth-outside-choices',2)]
    anth = with_cohorts({'sourceDocument':doc,'requirementGroups':groups,'requirements':requirements,
                        'courseCategoryReview':{'requiredCourseCodes':fixed+['EL281']}},'soc-anth','soc-anth-general-education',False)
    anth['sourceNoteTh'] = 'หลักสูตร2566 รวม129=GE30+เฉพาะ87(เอก69+โท18)+เสรี12 เลือกรหัส66–67หรือ68–69ให้ตรง EL105บังคับเฉพาะรหัส68–69 เอกเน้นหนักต้องครบหนึ่งแบบ SA240/SA242นับวิชาเลือกในคณะได้ถ้าไม่ได้ใช้GE ยกเว้นTU121 โทเสรีไม่เกิน3สาขาวิชา GE100ห้ามโท/เสรี ต้องตรวจCในSO201/AN201 โครงสร้างโท GPAและเงื่อนไขจบเพิ่มเติม'
    anth['sourceNoteEn'] = 'Own2566 curriculum and66–67/68–69 forms:129=GE30+specialized87(major69+minor18)+free12. Select the entrant cohort; EL105 is compulsory only for68–69. Default emphasis requires one complete valid four-course route; the three existing emphasis selections remain available. Faculty electives permit SA240/SA242 when not counted in GE; only TU121 is explicitly excluded. Free minor18 permits at most three departments/majors. GE100 cannot count in minor/free. SO201/AN201 require at least C; complete minor rules, GPA, approved equivalents and other graduation conditions require separate checks.'

    doc = 'Sociology-and-Anthropology/BA-Soc-Res-2566-PLOs.pdf'
    methods = 'SA211 SA313 SA411 SA418 SO216 SO310 SO312'.split()
    discipline = 'AN201 AN310 AN333 SA110 SO201 SO401'.split()
    choices = sorted({c['code'] for c in rows[doc] if c['category']=='choice' and c.get('groupTh')=='วิชาบังคับเลือก'})
    electives = sorted({c['code'] for c in rows[doc] if c['category']=='elective' and c['code'].startswith(('SO','AN','SA'))})
    assert len(choices)==18 and len(electives)==92
    groups = [
        g('social-research-specialized','วิชาเฉพาะ','Specialized courses',84),
        g('social-research-required','วิชาบังคับ','Required courses',39,'social-research-specialized'),
        g('social-research-methods','กลุ่มวิชาระเบียบวิธี','Research methods',21,'social-research-required',methods,priority=130),
        g('social-research-discipline','กลุ่มวิชาสังคมวิทยาและมานุษยวิทยา','Sociology and anthropology courses',18,'social-research-required',discipline,priority=130),
        g('social-research-required-choice','วิชาบังคับเลือก6วิชา','Choose six designated courses',18,'social-research-specialized',choices,priority=100,isSelectablePool=True,requiredCourses=6),
        g('social-research-outside-faculty','วิชาบังคับนอกคณะ','Required course outside the faculty',3,'social-research-specialized',['EL202'],priority=140),
        g('social-research-faculty-electives','วิชาเลือกในคณะตามบัญชีหลักสูตร','Faculty electives from the published list',24,'social-research-specialized',electives,priority=60,isSelectablePool=True,requiredCourses=8),
        g('social-research-free-electives','วิชาเลือกเสรี15:วิชาในสาขาไม่เกิน6','Free electives15: at most6 credits from this field',15,
          courseCreditLimits=[{'coursePrefixes':['SO','AN','SA'],'maximumCredits':6}]),
    ]
    requirements = [req('social-research-methods','วิชาระเบียบวิธีบังคับ','Compulsory research methods',methods,'social-research-methods'),
                    req('social-research-discipline','วิชาสังคมวิทยาและมานุษยวิทยาบังคับ','Required sociology and anthropology courses',discipline,'social-research-discipline'),
                    req('social-research-outside-faculty','EL202บังคับนอกคณะ','Compulsory outside-faculty EL202',['EL202'],'social-research-outside-faculty')]
    research = with_cohorts({'sourceDocument':doc,'requirementGroups':groups,'requirements':requirements,
                            'courseCategoryReview':{'requiredCourseCodes':methods+discipline+['EL202']}},
                           'social-research','social-research-general',True)
    research['focusOptions'] = [{
        'id':'social-research-free-elective-option','nameTh':'วิชาเลือกเสรี','nameEn':'Free elective option',
        'kind':'route','descriptionTh':'วิชาเลือกเสรี15หน่วยกิต โดยใช้วิชาในสาขาได้ไม่เกิน6หน่วยกิต',
        'descriptionEn':'Free electives15 credits, with at most6 credits from the own field.',
    }, {
        'id':'social-research-approved-minor','nameTh':'วิชาโทตามข้อตกลงที่หลักสูตรอนุมัติ','nameEn':'Approved agreement-based minor',
        'kind':'minor','descriptionTh':'ต้องครบโครงสร้างวิชาโทที่อยู่ในข้อตกลงแลกเปลี่ยน และอย่างน้อย15หน่วยกิต',
        'descriptionEn':'Requires the complete minor covered by an approved exchange agreement and at least15 credits.',
        'replaceRequirementGroupIds':['social-research-free-electives'],
        'requirementGroups':[g('social-research-free-electives','วิชาโทที่อนุมัติครบโครงสร้างอย่างน้อย15','Complete approved minor of at least15 credits',15)],
    }]
    research['sourceNoteTh'] = 'หลักสูตร2566 รวม129=GE30+เฉพาะ84(บังคับ39+บังคับเลือก18+นอกคณะ3+เลือกในคณะ24)+เสรี/โท15 เลือกรหัส66–67หรือ68–69 EL105บังคับเฉพาะ68–69 บัญชีGEจัดให้13วิชาสำหรับ66–67และ12วิชาสำหรับ68–69 เอกเลือกใช้บัญชี92วิชา ไม่อนุมานจากรหัสนำหน้า เสรีใช้วิชาในสาขาไม่เกิน6หน่วยกิต ทางเลือกวิชาโทต้องอยู่ในข้อตกลงและครบโครงสร้างที่อนุมัติ ต้องตรวจCในSO201/AN201/SA211และเงื่อนไขอื่นเพิ่มเติม'
    research['sourceNoteEn'] = 'Own2566 full curriculum and faculty entrant forms:129=GE30+specialized84(fixed39+designated18+outside3+faculty electives24)+free/minor15. Select entrants66–67 or68–69; EL105 is compulsory only for68–69. Arranged GE lists contain13 and12 choices respectively; TU106 is absent from the68–69 form. Faculty electives use the own92-course list; a prefix or an unused designated choice does not establish eligibility. Free electives permit at most6 credits from the own field. The alternative minor must be covered by an approved exchange agreement and complete its own structure, with at least15 credits. The free clause explicitly mentions program-arranged TU200+ GE; eligibility of other GE/free courses needs faculty confirmation. SO201/AN201/SA211 require at least C; GPA, approvals and other graduation conditions remain separate checks.'
    return {'sociology-454c741b4a3d':anth,'sociology-031a436556ef':research}

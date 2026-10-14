"""Thai integrated accounting/management2566, own PDFpp7–13 and29/33."""
import json

def build_integrated_business_requirements(root,rows,g,req,ge_100):
    ge_reference=json.loads((root/'scripts/curriculum-liberal-arts-reviewed-structures.json').read_text(encoding='utf-8'))
    ge_rows=ge_reference['generalEducationCourses'];ge=sorted({c['code'] for c in ge_rows})
    forbidden=sorted(set(ge_100)|{c for c in ge if c[-3]=='1'})
    foundation='BI201 BI202 BI203 BI204 BI301 BI302 BI401'.split();data='BI303 BI304 BI305 BI306 BI402'.split()
    sequences=[('chinese','ภาษาจีน','Chinese','BI151 BI152 BI251 BI252'.split()),
               ('japanese','ภาษาญี่ปุ่น','Japanese','BI161 BI162 BI261 BI262'.split()),
               ('german','ภาษาเยอรมัน','German','BI171 BI172 BI271 BI272'.split()),
               ('foreign','ภาษาต่างประเทศหนึ่งภาษา (ชุดBI)','One foreign language (BI sequence)','BI181 BI182 BI281 BI282'.split())]
    languages=[c for *_,cs in sequences for c in cs]
    account='AI211 AI311 AI312 AI313 AI314 AI315 AI411 AI439 BI315'.split()
    tracks=[('integrated-management-professional-track','สมรรถนะมืออาชีพด้านการจัดการ','Professional management competence','BI311 BI312 BI313 BI314 BI315 BI321 BI411 BI499'.split()),
            ('integrated-management-entrepreneur-track','สมรรถนะผู้ประกอบการธุรกิจ','Business entrepreneurship competence','BI315 BI321 BI322 BI323 BI324 BI325 BI499'.split())]
    out={}
    for suffix,program in [('accounting','business-b27c023992bb'),('management','business-aa0e020f3dcd')]:
        p='integrated-'+suffix;doc=f'Thammasat-Business-School/Integrated-{suffix.title()}-Bachelor-Master-2566.pdf'
        catalog={c['code']:c for c in rows[doc]};fixed=foundation+data+(account if suffix=='accounting' else [])
        for cs,total in [(foundation,30),(data,12),(account,30)] if suffix=='accounting' else [(foundation,30),(data,12)]+[(t[3],30) for t in tracks]:
            assert sum(catalog[c]['credits'] for c in cs)==total,(suffix,cs,total)
        for *_,cs in sequences:assert sum(catalog[c]['credits'] for c in cs)==12
        def language_route(sequence=None,outside=False):
            language_codes=sequence if sequence is not None else languages
            language_group=g(p+'-language','ภาษาต่างประเทศหนึ่งภาษา4วิชา','Four courses in one foreign language',12,p+'-extra',None if outside else language_codes,priority=130,requiredCourses=4,isSelectablePool=not outside)
            if outside:language_group.update(allowManualOutsideCourses=True,excludeCourseCodes=list(catalog)+forbidden)
            elif sequence is None:language_group['exclusiveCourseGroups']=[{'nameTh':th,'nameEn':en,'courseCodes':cs} for _,th,en,cs in sequences]
            groups=[g(p+'-ge','ศึกษาทั่วไปครบ5หมวด','General education across all five categories',30,cs=ge,priority=50,isSelectablePool=True),
                    g(p+'-specialized','วิชาเฉพาะ','Specialized courses',84),
                    g(p+'-foundation','พื้นฐานและทักษะทางธุรกิจ','Business foundation and skills',30,p+'-specialized',foundation,priority=140),
                    g(p+'-extra','ทักษะเสริมทางธุรกิจและวิเคราะห์ข้อมูล','Additional business and data analytics skills',24,p+'-specialized'),
                    g(p+'-data','ทักษะข้อมูลครบ5วิชา','All five business data courses',12,p+'-extra',data,priority=140),language_group]
            requirements=[req(p+'-foundation-required','พื้นฐานบังคับครบ7วิชา','All seven foundation courses',foundation,p+'-foundation'),
                          req(p+'-data-required','ทักษะข้อมูลบังคับครบ5วิชา','All five data skills courses',data,p+'-data')]
            for n,th,en in [(1,'ความเท่าทันโลกและสังคม','World and society'),(2,'สุนทรียะและการสื่อสาร','Aesthetics and communication'),(3,'คณิตศาสตร์วิทยาศาสตร์และเทคโนโลยี','Mathematics science and technology'),(4,'สุขภาวะและทักษะแห่งอนาคต','Wellbeing and future skills'),(5,'บริการสังคมและการปฏิบัติ','Service and experiential learning')]:
                pool=sorted({c['code'] for c in ge_rows if (c.get('groupTh') or '').startswith(f'1.{n}')})
                assert pool
                requirements.append(req(p+f'-ge-category-{n}',th+'อย่างน้อย1วิชา',en+' (at least one course)',pool,p+'-ge',1))
            if not outside:requirements.append(req(p+'-language-required','ภาษาต่างประเทศครบหนึ่งชุด4วิชา','Complete one four-course language sequence',language_codes,p+'-language',4))
            if suffix=='accounting':
                groups.append(g(p+'-competence','บูรณาการวิชาชีพบัญชี','Integrated professional accounting',30,p+'-specialized',account,priority=140))
                requirements.append(req(p+'-competence-required','บัญชีวิชาชีพครบ9วิชา','All nine professional accounting courses',account,p+'-competence'))
            else:
                groups.append(g(p+'-competence','เลือกหนึ่งกลุ่มสมรรถนะครบทุกวิชา','Complete one management competency track',30,p+'-specialized',list(dict.fromkeys(c for *_,cs in tracks for c in cs)),priority=140,
                                exclusiveCourseGroups=[{'nameTh':th,'nameEn':en,'courseCodes':cs} for _,th,en,cs in tracks]))
            groups.append(g(p+'-free','วิชาเลือกเสรี','Free electives',6,cs=[c for c in catalog if c not in fixed],priority=30,allowManualOutsideCourses=True,excludeCourseCodes=forbidden))
            assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==120
            return {'totalCredits':120,'requirementGroups':groups,'requirements':requirements,
                    'courseCategoryReview':{'requiredCourseCodes':fixed+([] if outside or sequence is None else sequence),'includeCourseCodes':list(catalog)}}
        entry=language_route();entry.update(curriculumYear='2566',sourceDocument=doc,useExplicitRequirementGroupsOnly=True)
        entry['pathways']=[language_route(cs)|{'id':p+'-language-'+s,'nameTh':th,'nameEn':en} for s,th,en,cs in sequences]
        entry['pathways'].append(language_route(outside=True)|{'id':p+'-language-outside','nameTh':'หนึ่งภาษาจากสถาบันภาษาหรือศิลปศาสตร์ (ต้องยืนยัน)','nameEn':'One language from the Language Institute or Liberal Arts (approval required)'})
        entry['focusOptions']=[]
        if suffix=='management':
            for ident,th,en,cs in tracks:
                entry['focusOptions'].append({'id':ident,'nameTh':th,'nameEn':en,'kind':'track','replaceRequirementGroupIds':[p+'-competence'],
                    'requirementGroups':[g(ident,th,en,30,p+'-specialized',cs,priority=150)],
                    'requirements':[req(ident+'-required',th+'ครบทุกวิชา',en+' (all courses)',cs,ident)]})
        entry['sourceNoteTh']='หลักสูตรไทย2566รวม120=GE30+เฉพาะ84(พื้นฐาน30+ข้อมูล12+ภาษา12+วิชาชีพ/หนึ่งกลุ่มสมรรถนะ30)+เสรี6 GEเลือกได้ทุกหมวดแต่ต้องครบ5หมวด ภาษาต้องครบ4วิชาหนึ่งภาษา12หน่วยกิต เลือกชุดBIหนึ่งชุดหรือจากสถาบันภาษา/ศิลปศาสตร์โดยต้องตรวจสถาบัน ภาษา และอนุมัติจริง ห้ามผสมชุดBI การจัดการเลือกครบ8วิชากลุ่มมืออาชีพหรือ7วิชากลุ่มผู้ประกอบการ AI439/BI411ฝึกงาน6ตามระยะเวลาที่หลักสูตรกำหนด ไม่ได้ระบุชั่วโมงตายตัว วิชาBA345/346/347/348ต้องอนุมัติเทียบโอนACCจึงนับได้และไม่คำนวณGPA ห้ามGEระดับ100นับเสรี/เลือก/โท โครงสร้างอนุปริญญา96หน่วยกิตไม่ใช่ปริญญาตรี ต้องตรวจเกรด เงื่อนไขฝึกงาน ภาษา รุ่นนักศึกษาและข้อกำหนดมหาวิทยาลัยเพิ่มเติม หลักสูตรนี้ไม่ใช่BBMนานาชาติ2569'
        entry['sourceNoteEn']='Own Thai2566 PDFpp7–13:120=GE30+specialized84(foundation30+data12+language12+professional/one management track30)+free6. GE must cover all five categories with no fixed course count per category. Complete four courses12 in ONE language, either one complete BI sequence or one language from TU Language Institute/Liberal Arts. The latter requires manual confirmation of institution, language and approval; four arbitrary courses are not certified. Do not mix BI sequences. Management requires all eight professional-track courses or all seven entrepreneurship-track courses. AI439/BI411 internships are6 credits for the period set by the program; no fixed hour count is invented. BA345/346/347/348 require approved ACC transfer and exclude GPA.100-level GE cannot count as free/elective/minor. The96-credit diploma structure is separate from the bachelor. Own printed Phython title spelling is retained. Grades, prerequisites, internship completion, approved transfers, cohort and university conditions need separate checks. This is not BBM international2569.'
        for path in entry['pathways']:path.update(sourceNoteTh=entry['sourceNoteTh'],sourceNoteEn=entry['sourceNoteEn'])
        out[program]=entry
    return out

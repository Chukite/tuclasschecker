"""ThaiPPE2566: own full curriculum, currentLampang manual and distribution form."""
import itertools,json

def build_thai_ppe_requirements(root,rows,g,req,ge_100):
    reference=json.loads((root/'scripts/curriculum-liberal-arts-reviewed-structures.json').read_text(encoding='utf-8'))
    ge_reference=reference['generalEducationCourses']
    core='CI200 CI201 CI202 CI203'.split();fixed='IP100 IP101 IP102 IP103 IP200 IP201 IP202 IP203 IP301'.split();language='IP230 IP231 IP232'.split();practice='IP400 IP401 IP402'.split()
    fields=[('philosophy','ปรัชญา','Philosophy','IP220 IP221 IP320 IP322'.split()),('politics','การเมืองกฎหมายและสิทธิมนุษยชน','Politics law and human rights','IP223 IP323 IP324 IP325'.split()),('economics','เศรษฐศาสตร์','Economics','IP224 IP225 IP330 IP331'.split())]
    all_fields=[c for *_,cs in fields for c in cs];pairs=list(itertools.combinations(fields,2));out={}
    for suffix,program,doc in [('thaprachan','interdisciplinary-eb94e0a2890c','Interdisciplinary-Studies/PPE-Tha-Prachan-Full-Curriculum-2566.pdf'),('lampang','interdisciplinary-6ed82dbadbb2','Interdisciplinary-Studies/PPE-Lampang-Course-Book-2566.pdf')]:
        p='ppe-thai-'+suffix;catalog={c['code']:c for c in rows[doc]};own_ge=[c for c,v in catalog.items() if v['groupEn']=='General education']
        ge=sorted(set(own_ge)|{c['code'] for c in ge_reference});math=['TU103','TU154']+(['CIS116'] if suffix=='lampang' else [])
        extras={'TU101':1,'TU109':1,'CIS105':1,'TU104':2,'LAS101':2,'EL105':2,'CIS112':2,'TU106':2,'TU107':3,'CIS107':3,'TU154':3,'CIS116':3,'TU103':3,'TU108':4,'TU201':4,'TU100':5}
        categories={n:sorted(({c['code'] for c in ge_reference if (c.get('groupTh') or '').startswith(f'1.{n}')}|{c for c in own_ge if extras.get(c)==n})-set(math)) for n in [1,2,4,5]}
        elective=sorted(c for c in catalog if c.startswith('IP') and c not in fixed+language+practice+all_fields)
        assert len(elective)==51 and sum(catalog[c]['credits'] for c in fixed+language+practice)==45
        foreign={c['code'] for c in ge_reference if (c.get('nameTh') or '').startswith('ภาษา') and not c['code'].startswith('TU')}
        foreign.update(['EL105','CIS112'])
        forbidden=sorted((set(ge_100)-foreign if suffix=='thaprachan' else {f'TU{n}' for n in range(100,157)})|{'TU103','TU107','TU154','CIS107','CIS116'})
        def structure(pair=None):
            selected=[c for *_,cs in pair for c in cs] if pair else all_fields
            economics=any(field[0]=='economics' for field in pair) if pair else None
            math_options=math if pair is None else (['TU154']+(['CIS116'] if suffix=='lampang' else []) if economics else ['TU103'])
            groups=[g(p+'-ge','ศึกษาทั่วไปครบ5หมวด','General education across five categories',30),
                    g(p+'-ge-math','วิชาศึกษาทั่วไปตามคู่สาขาที่เลือก','GE course corresponding to the selected fields',3,p+'-ge',math_options,priority=140,isSelectablePool=True),
                    g(p+'-ge-choices','ศึกษาทั่วไปอื่น (นอกบัญชีต้องอนุมัติ)','Other GE (outside-list approval required)',27,p+'-ge',[c for c in ge if c not in math],priority=70,isSelectablePool=True),
                    g(p+'-specialized','วิชาเฉพาะ','Specialized courses',90),
                    g(p+'-faculty-core','แกนร่วมคณะเลือก2จาก4วิชา','Choose two of four faculty core courses',6,p+'-specialized',core,priority=130,isSelectablePool=True),
                    g(p+'-compulsory','บังคับร่วมครบ9วิชา','All nine common compulsory courses',27,p+'-specialized',fixed,priority=150),
                    g(p+'-fields','สองสาขาจากสามสาขาครบ8วิชา','Complete eight courses in two of three fields',24,p+'-specialized',selected,priority=140,requiredCourses=8),
                    g(p+'-language','ภาษาบังคับครบ3วิชา','All three language courses',9,p+'-specialized',language,priority=150),
                    g(p+'-electives','เลือกสาขาครบ5วิชา','Five major electives',15,p+'-specialized',elective,priority=100,isSelectablePool=True),
                    g(p+'-practice','ฝึกปฏิบัติและภาคนิพนธ์ครบ3วิชา','All three internship and research courses',9,p+'-specialized',practice,priority=150),
                    g(p+'-free','วิชาเลือกเสรีตามข้อยกเว้นของหลักสูตร','Free electives subject to curriculum exclusions',6,cs=[c for c in catalog if c not in fixed+language+practice+selected],priority=20,allowManualOutsideCourses=True,excludeCourseCodes=forbidden)]
            requirements=[req(p+'-math-required','ศึกษาทั่วไปตามคู่สาขา1วิชา','One GE course corresponding to the selected fields',math_options,p+'-ge-math',1),
                          req(p+'-core-count','แกนร่วมคณะครบ2วิชา','Two faculty core courses',core,p+'-faculty-core',2),req(p+'-compulsory-required','บังคับร่วมครบ9วิชา','All nine common compulsory courses',fixed,p+'-compulsory'),
                          req(p+'-language-required','ภาษาบังคับครบ3วิชา','All three compulsory language courses',language,p+'-language'),req(p+'-elective-count','เลือกสาขาครบ5วิชา','Five major electives',elective,p+'-electives',5),
                          req(p+'-practice-required','ฝึกงานและภาคนิพนธ์1/2','Internship and both research papers',practice,p+'-practice')]
            for n,th,en in [(1,'ความเท่าทันโลกและสังคม','World and society'),(2,'สุนทรียะและการสื่อสาร','Aesthetics and communication'),(4,'สุขภาวะและทักษะแห่งอนาคต','Wellbeing and future skills'),(5,'บริการสังคมและการปฏิบัติ','Service and experiential learning')]:
                requirements.append(req(p+f'-ge-category-{n}',th+'อย่างน้อย1วิชา',en+' (at least one)',categories[n],p+'-ge-choices',1))
            if pair is None:
                routes=[{'nameTh':'+'.join(f[1] for f in pair),'nameEn':'+'.join(f[2] for f in pair),'courseCodes':[c for *_,cs in pair for c in cs]} for pair in pairs]
                groups[6]['exclusiveCourseGroups']=routes
                combinations=[]
                for field_pair,route in zip(pairs,routes):
                    for code in (['TU154']+(['CIS116'] if suffix=='lampang' else []) if any(f[0]=='economics' for f in field_pair) else ['TU103']):
                        combinations.append(dict(route,courseCodes=route['courseCodes']+[code]))
                checks=req(p+'-fields-math-link','สองสาขาครบและวิชาศึกษาทั่วไปตรงสาขา','Two complete fields and their corresponding GE course',all_fields+math,p+'-fields',9)
                checks.update(requiresGroupMatch=False,matchGroupIds=[p+'-fields',p+'-ge-math'],exclusiveCourseGroups=combinations)
                requirements.append(checks)
            else:requirements.append(req(p+'-fields-required','ครบ8วิชาของคู่สาขาที่เลือก','All eight courses of the selected field pair',selected,p+'-fields'))
            assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==126
            return {'totalCredits':126,'sourceDocument':doc,'requirementGroups':groups,'requirements':requirements,'useExplicitRequirementGroupsOnly':True,
                    'courseCategoryReview':{'requiredCourseCodes':fixed+language+practice+(selected if pair else [])+(math_options if len(math_options)==1 else []),'includeCourseCodes':list(catalog)}}
        entry=structure();entry.update(curriculumYear='2566',focusOptions=[])
        entry['pathways']=[structure(pair)|{'id':p+'-'+'-'.join(f[0] for f in pair),'nameTh':' + '.join(f[1] for f in pair),'nameEn':' + '.join(f[2] for f in pair)} for pair in pairs]
        entry['sourceNoteTh']='PPEไทยปรับปรุง2566รวม126=GE30+เฉพาะ90(แกนร่วมเลือก2จากCI200/201/202/203รวม6+บังคับ9วิชา27+เลือกสองสาขาครบสาขาละ4วิชารวม24+ภาษา3วิชา9+เลือก5วิชา15+ฝึกงาน/ภาคนิพนธ์9)+เสรี6 ต้องครบสองสาขาจากปรัชญา การเมืองฯ เศรษฐศาสตร์ ห้ามผสมบางวิชาทั้งสามสาขา ถ้าเลือกเศรษฐศาสตร์ต้องGE TU154 (หรือCIS116ตามคู่มือลำปาง) มิฉะนั้นTU103 เลือกวิชานี้เพียง1วิชา GEต้องครบ5หมวด วิชานอกบัญชีหลักสูตรต้องผู้อำนวยการอนุมัติก่อนลงทะเบียน IP4003ฝึกงาน135ชั่วโมง/ภาค IP4012และIP4024ต้องครบทั้งคู่ เอกสารเต็มมีTU104/หัวข้อGEเก่า คู่มือลำปางและใบกระจายใช้LAS101/CISและจัดTU106ต่างกันจึงยังต้องคณะยืนยัน ข้อห้ามเสรีต่างกัน:เอกสารเต็มห้ามGE100แต่ระบุรวมภาษาต่างประเทศ ขณะที่คู่มือลำปางห้ามเฉพาะTU100–156 ทั้งสองห้ามพื้นฐานวิทยาศาสตร์/คณิตศาสตร์ทุกวิชารวมวิชานอกบัญชี ต้องตรวจคุณสมบัติวิชาเสรีด้วยตนเอง GPA≥2 ผลลัพธ์การเรียนรู้และข้อกำหนดคณะ/มหาวิทยาลัยต้องครบ อนุปริญญา90ไม่ใช่ปริญญาตรี126'
        entry['sourceNoteEn']='ThaiPPE revised2566:126=GE30+specialized90(twoofCI200/201/202/203:6+common compulsory27+TWO complete subject fields24+language9+five electives15+internship/research9)+free6. Complete four courses in EACH of two fields (philosophy,politics/law/rights,economics); do not mix partial courses from all three. Economics requiresGE TU154 (orCIS116 inLampangmanual); the other pair requiresTU103. Count onlyone ofthese GE choices. Choose a field-pair pathway to make the corresponding checks explicit. GE covers all five categories; additional2023GE needsdirectorapproval BEFORE enrollment. IP4003 internship requires135hours/term; bothIP4012 andIP4024 arecompulsory. FullPDF printsTU104/legacyGE headings; Lampangmanual/form usesLAS101/CIS and differs onTU106category, requiringfacultyclarification. Freewording differs:fullPDF bans100-levelGE butalsoincludesforeign-languageGE; Lampangmanual bansTU100–156. BothbanALLfoundation science/math, includingoutside-list courses; manualfree-course eligibilityneedsseparateconfirmation. GPA>=2,outcomes andotherfaculty/university conditionsapply. Diploma90 is separatefrombachelor126.'
        for path in entry['pathways']:path.update(sourceNoteTh=entry['sourceNoteTh'],sourceNoteEn=entry['sourceNoteEn'])
        out[program]=entry
    return out

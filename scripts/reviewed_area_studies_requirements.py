"""Area Studies2566, own PDFpp11–29 and90; three different major structures."""

def build_area_studies_requirements(rows,g,req,ge_100):
    doc='Liberal-Arts/BA-Area-Studies-2567-Current.pdf';catalog={c['code']:c for c in rows[doc]}
    shared='TU101 TU109 IEA101 AS125 AS126 AS201 AS287 AP165 CIS102 CIS106 TU102 LAS101 LAS102 LAS103 LAS104 LAS105 TU103 TU107 TU155 DX100 TU201 TU202 TU235 TU236 TU237 TU240 TU241'.split()
    categories=[('world','ความเท่าทันโลกและสังคม','World and society',shared[:10]),('science','คณิตศาสตร์วิทยาศาสตร์และเทคโนโลยี','Mathematics science and technology','TU103 TU107 TU155 DX100'.split()),('wellbeing','สุขภาวะและทักษะแห่งอนาคต','Wellbeing and future skills','TU201 TU202 TU235 TU236 TU237 TU240 TU241'.split())]
    faculty_core='TH291 EG211 EG214 EG221'.split();program_core='ARS200 ARS201 ARS320 ARS400 ARS500'.split();core=faculty_core+program_core
    languages=[('chinese','ภาษาจีน','Chinese',71),('khmer','ภาษาเขมร','Khmer',73),('burmese','ภาษาพม่า','Burmese',75),('malay','ภาษามลายู','Malay',77),('vietnamese','ภาษาเวียดนาม','Vietnamese',79),('lao','ภาษาลาว','Lao',81),('indonesian','ภาษาอินโดนีเซีย','Indonesian',83),('filipino','ภาษาฟิลิปีโน','Filipino',85),('portuguese','ภาษาโปรตุเกส','Portuguese',87)]
    language_sets=[{'nameTh':th,'nameEn':en,'courseCodes':[f'SE{n+200}',f'SE{n+201}',f'SE{n+300}',f'SE{n+301}']} for _,th,en,n in languages]
    language_sets.append({'nameTh':'ภาษาไทย (เฉพาะนักศึกษาต่างชาติ)','nameEn':'Thai (foreign students only)','courseCodes':'SE291 SE292 SE391 SE392'.split()})
    pairs=[{'nameTh':th,'nameEn':en,'courseCodes':[f'{"CH" if n==71 else "AS"}{n+100}',f'{"CH" if n==71 else "AS"}{n+101}']} for _,th,en,n in languages]
    se_fixed='SE210 SE211 SE212 SE300 SE320 SE330 SE420 SE430 SE440'.split();ru_fixed='RU210 RU230 RU231 RU232 RU233 RU320 RU321 RU340 RU350 RU271 RU272 RU371 RU372'.split();ks_fixed='KS200 KS201 KS210 KS240 KS350 KS430 KS431 KS271 KS272 KS371 KS372 KS471 KS472'.split()
    out={}
    for suffix,program,prefix,fixed,choices in [('sea','liberal-arts-28fa620e3bc7','SE',se_fixed,'SE360 SE460 SE461 SE462'.split()),('russia','liberal-arts-81964240d9cf','RU',ru_fixed,'RU360 RU361 RU362 RU363'.split()),('korea','liberal-arts-69c9bff03f01','KS',ks_fixed,'KS390 KS460 KS461'.split())]:
        p='area-'+suffix;ge_fixed=['EL105','TU100']+(['RU121','RU171','RU172'] if prefix=='RU' else [])
        ge_language=[c for pair in pairs for c in pair['courseCodes']] if prefix=='SE' else []
        ge=shared+ge_fixed+ge_language;major_language=[c for sequence in language_sets for c in sequence['courseCodes']] if prefix=='SE' else []
        electives=sorted(c for c in catalog if c.startswith(prefix) and c not in ge+fixed+choices+major_language)
        included=ge+core+fixed+choices+major_language+electives;assert len(included)==len(set(included))
        forbidden=sorted(set(ge_100)|{c['code'] for c in catalog.values() if c['groupEn']=='General education' and c['code'][-3]=='1'})
        assert sum(catalog[c]['credits'] for c in fixed)==(27 if prefix=='SE' else 39)
        groups=[g(p+'-ge','ศึกษาทั่วไปครบ5หมวด','General education across five categories',30),
                g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ','Fixed general education',len(ge_fixed)*3,p+'-ge',ge_fixed,priority=150),
                g(p+'-ge-choices','ศึกษาทั่วไปเลือก','General education choices',30-len(ge_fixed)*3-(6 if prefix=='SE' else 0),p+'-ge',shared,priority=70,isSelectablePool=True),
                g(p+'-specialized','วิชาเฉพาะ','Specialized courses',87),g(p+'-core','วิชาแกน','Shared core',27,p+'-specialized'),
                g(p+'-faculty-core','แกนคณะศิลปศาสตร์','Liberal Arts faculty core',12,p+'-core',faculty_core,priority=150),
                g(p+'-program-core','แกนหลักสูตรอาณาบริเวณศึกษา','Area Studies program core',15,p+'-core',program_core,priority=150),
                g(p+'-major','วิชาเอก','Major courses',60,p+'-specialized'),
                g(p+'-compulsory','วิชาเอกบังคับ','Compulsory major courses',27 if prefix=='SE' else 39,p+'-major',fixed,priority=150),
                g(p+'-designated','วิชาเอกบังคับเลือก','Designated major choices',18 if prefix=='SE' else 6,p+'-major')]
        requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ','All fixed general education courses',ge_fixed,p+'-ge-fixed'),
                      req(p+'-faculty-required','แกนคณะครบ4วิชา','All four faculty core courses',faculty_core,p+'-faculty-core'),
                      req(p+'-program-required','แกนหลักสูตรครบ5วิชา','All five program core courses',program_core,p+'-program-core'),
                      req(p+'-major-required','วิชาเอกบังคับครบทุกวิชา','All compulsory major courses',fixed,p+'-compulsory')]
        for s,th,en,cs in categories:
            if prefix=='RU' and s=='world':continue
            requirements.append(req(p+'-ge-'+s,th+'อย่างน้อย1วิชา',en+' (at least one)',cs,p+'-ge-choices',1))
        if prefix=='SE':
            groups.extend([g(p+'-ge-language','เลือกหนึ่งภาษาระดับ1–2','One language at levels1–2',6,p+'-ge',ge_language,priority=130,exclusiveCourseGroups=pairs),
                           g(p+'-language','เลือกหนึ่งภาษาครบ4วิชา','One complete four-course language sequence',12,p+'-designated',major_language,priority=130,exclusiveCourseGroups=language_sets)])
            requirements.extend([req(p+'-ge-language-count','ภาษาศึกษาทั่วไปหนึ่งคู่2วิชา','One two-course GE language pair',ge_language,p+'-ge-language',2),req(p+'-language-count','ภาษาวิชาเอกหนึ่งชุด4วิชา','One four-course major language sequence',major_language,p+'-language',4)])
        groups.extend([g(p+'-seminar','เลือกวิชาบังคับเลือก2วิชา','Choose two designated courses',6,p+'-designated',choices,priority=120,isSelectablePool=True),
                       g(p+'-electives','วิชาเอกเลือก5วิชา','Five major electives',15,p+'-major',electives,priority=100,isSelectablePool=True),
                       g(p+'-free','วิชาเลือกเสรี','Free electives',12,cs=[c for c in included if c not in ge_fixed+core+fixed],priority=20,allowManualOutsideCourses=True,excludeCourseCodes=forbidden)])
        requirements.extend([req(p+'-designated-count','บังคับเลือกครบ2วิชา','Two designated courses',choices,p+'-seminar',2),req(p+'-electives-count','เอกเลือกครบ5วิชา','Five major electives',electives,p+'-electives',5)])
        if prefix=='SE':
            malay=language_sets[3]['courseCodes'];indonesian=language_sets[6]['courseCodes']
            groups[-1]['conditionalCourseExclusions']=[{'whenGroupId':p+'-language','whenCourseCodes':malay,'excludeCourseCodes':indonesian},{'whenGroupId':p+'-language','whenCourseCodes':indonesian,'excludeCourseCodes':malay}]
        assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==129
        entry={'curriculumYear':'2566','totalCredits':129,'sourceDocument':doc,'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,'focusOptions':[],'courseCategoryReview':{'requiredCourseCodes':ge_fixed+core+fixed,'includeCourseCodes':included}}
        entry['sourceNoteTh']='หลักสูตรปรับปรุง2566รวม129=GE30+เฉพาะ87(แกนคณะ12+แกนหลักสูตร15+เอก60)+เสรี12 ทุกเอกบังคับEL105/TU100 รัสเซียเพิ่มRU121/RU171/RU172 เอเชียตะวันออกเฉียงใต้เลือกภาษาศึกษาทั่วไปหนึ่งคู่2วิชา GEต้องครบ5หมวด เอกเอเชียตะวันออกเฉียงใต้บังคับ27+ภาษา12จากหนึ่งชุด4วิชา+สัมมนา6+เอกเลือก15 เอกRU/KSบังคับ39+บังคับเลือก6+เอกเลือก15 ภาษาไทยSE291/292/391/392เฉพาะนักศึกษาต่างชาติ มลายู/อินโดนีเซียเป็นภาษาหลักแล้วห้ามนับอีกภาษาหนึ่งเป็นเสรี ต้องตรวจวิชาบังคับก่อนและการยกเว้นจริง วิชาเอกบังคับเลือก/เลือกที่เกินเกณฑ์นำไปนับเสรีได้ตามเงื่อนไข แต่GE2566ระดับ100นับเสรีไม่ได้ SE/RU/KS561ฝึกงาน3เป็นวิชาเลือก มิใช่บังคับทุกคน ต้องGPA≥2และครบข้อกำหนดคณะ/มหาวิทยาลัย'
        entry['sourceNoteEn']='Own revised2566 curriculum129=GE30+specialized87(faculty core12+program core15+major60)+free12. All majors require EL105/TU100; Russia additionally RU121/RU171/RU172; SE chooses one two-course GE language pair. GE must cover all five categories. SE major: fixed27+one four-course language sequence12+seminars6+electives15. Russia/Korea major: fixed39+designated choices6+electives15. Thai SE291/292/391/392 is for foreign students only. Malay as the main language excludes Indonesian free credits, and vice versa. Prerequisites and exemptions need separate confirmation; no unprinted requirement linking the GE and major language choices is invented. Excess designated/elective major courses may count as free under the stated rules;100-level2023GE cannot. SE/RU/KS561 internships are3-credit options, not universal compulsory courses. GPA>=2 and other faculty/university conditions apply.'
        out[program]=entry
    return out

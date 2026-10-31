"""Joint Computer Science2566 PDF: separate CIS/Applied majors and paired project routes."""

def build_computer_science_requirements(rows,g,req,ge_100):
    doc='Science-and-Technology/BSc-Computer-Science-CIS-2566.pdf'
    ge='TU101 TU109 EL105 LAS101 TU106 EL295 TU108 TU100'.split()
    science='TU103 TU107'.split();finance='TU201 TU202 TU301'.split()
    core='MA211 CS101 ST216 ST329'.split()
    field_specs=[('organization','ประเด็นด้านองค์การและระบบสารสนเทศ','Users and organizations',3,['CS301']),
                 ('applications','เทคโนโลยีเพื่องานประยุกต์','Application technologies',9,'CS180 CS240 CS271'.split()),
                 ('software-fixed','เทคโนโลยีและวิธีการทางซอฟต์แวร์บังคับร่วม','Common software courses',6,'CS100 CS261'.split()),
                 ('infrastructure','โครงสร้างพื้นฐานของระบบ','System infrastructure',15,'CS102 CS111 CS232 CS251 CS305'.split())]
    projects='CS303 CS304 CS403 CS404'.split()
    # Some free options also occur earlier as compulsory courses of the
    # other major. Deduplication retains that earlier page, so page bounds
    # cannot recover this explicitly published eligibility set.
    free='CS100 CS103 CS104 CS140 CS180 CS223 CS224 CS240 CS246 CS255 CS265 CS285 CS287 CS299 CS310 CS320 CS325 CS335 CS336 CS337 CS340 CS341 CS342 CS343 CS345 CS346 CS347 CS351 CS353 CS354 CS355 CS356 CS360 CS361 CS365 CS366 CS368 CS370 CS371 CS372 CS373 CS374 CS381 CS382 CS384 CS385 CS390 CS420 CS430 CS440 CS450 CS480 CS490'.split()
    catalog={c['code']:c for c in rows[doc]}
    result={}
    for program_id,suffix,major,hardware in [('science-d0afe55df7c3','cis','CS213 CS217 CS222 CS223 CS241 CS242 CS314 CS331 CS332 CS372'.split(),'CS221'),
                                            ('science-d91c46418b12','applied','CS216 CS234 CS262 CS263 CS264 CS361 CS362 CS363 CS364 CS367'.split(),'CS233')]:
        p='cs-'+suffix;common=ge+core+sum([s[4] for s in field_specs],[])+[hardware]+major+['EL395']
        included=list(dict.fromkeys(common+science+finance+projects+free))
        assert len(common)==35 and len(included)==(92 if suffix=='cis' else 93),(suffix,len(common),len(included),len(free))
        for cs,total in [(ge,24),(core,12),(major,30)]+[(s[4],s[3]) for s in field_specs]:
            assert sum(catalog[c]['credits'] for c in cs)==total,(cs,total)
        def route(coop):
            project_codes=['CS304','CS404'] if coop else ['CS303','CS403']
            groups=[g(p+'-ge','วิชาศึกษาทั่วไป','General education',30),
                    g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ8วิชา','Eight compulsory GE courses',24,p+'-ge',ge,priority=140)]
            requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ8วิชา','All eight compulsory GE courses',ge,p+'-ge-fixed')]
            for s,th,en,cs in [('science','คณิตวิทย์เลือกTU103หรือTU107','Choose TU103 or TU107',science),('finance','การเงินเลือก1จาก3วิชา','One of three finance courses',finance)]:
                groups.append(g(p+'-ge-'+s,th,en,3,p+'-ge',cs,priority=130,isSelectablePool=True,
                                exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in cs]))
                requirements.append(req(p+'-ge-'+s+'-required',th,en,cs,p+'-ge-'+s,1))
            groups += [g(p+'-specialized','วิชาเฉพาะ','Specialized courses',87),
                       g(p+'-core','วิชาแกน','Core courses',12,p+'-specialized',core,priority=140),
                       g(p+'-field','วิชาเฉพาะด้าน','Field courses',42,p+'-specialized')]
            requirements.append(req(p+'-core-required','วิชาแกนครบ4วิชา','All four core courses',core,p+'-core'))
            for s,th,en,n,cs in field_specs:
                groups.append(g(p+'-'+s,th,en,n,p+'-field',cs,priority=140))
                requirements.append(req(p+'-'+s+'-required',th,en,cs,p+'-'+s))
            groups += [g(p+'-hardware','ฮาร์ดแวร์ตามวิชาเอก','Hardware course for the selected major',3,p+'-field',[hardware],priority=140),
                       g(p+'-project','สหกิจศึกษา1และ2' if coop else 'โครงงานพิเศษ1และ2','Co-operative Education1 and2' if coop else 'Special Projects1 and2',6,p+'-field',project_codes,priority=140),
                       g(p+'-major','วิชาเอกคอมพิวเตอร์ประยุกต์' if suffix=='applied' else 'วิชาเอกวิทยาการคอมพิวเตอร์และสารสนเทศ',
                         'Applied computer science major' if suffix=='applied' else 'Computer and information science major',30,p+'-specialized',major,priority=140),
                       g(p+'-outside','วิชาบังคับนอกสาขา','Required outside course',3,p+'-specialized',['EL395'],priority=140),
                       g(p+'-free','วิชาเลือกเสรี','Free electives',6,cs=[c for c in free if c not in common],priority=80,
                         allowManualOutsideCourses=True,excludeCourseCodes=ge_100)]
            for s,th,en,cs in [('hardware','ฮาร์ดแวร์ตามวิชาเอก','Hardware course for this major',[hardware]),
                              ('project','โครงงานหรือสหกิจครบคู่ตามแผน','Complete both courses of the selected project/co-op route',project_codes),
                              ('major','วิชาเอกครบ10วิชา','All ten major courses',major),('outside','ภาษาอังกฤษEL395','Required English course EL395',['EL395'])]:
                requirements.append(req(p+'-'+s+'-required',th,en,cs,p+'-'+s))
            assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==123
            return {'totalCredits':123,'requirementGroups':groups,'requirements':requirements,
                    'courseCategoryReview':{'requiredCourseCodes':common+project_codes,'includeCourseCodes':included}}
        entry=route(False);entry.update(curriculumYear='2566',sourceDocument=doc,useExplicitRequirementGroupsOnly=True,
                                        courseCategoryReview={'requiredCourseCodes':common,'includeCourseCodes':included})
        entry['pathways']=[route(False)|{'id':p+'-project','nameTh':'โครงงานพิเศษ','nameEn':'Special projects'},
                           route(True)|{'id':p+'-coop','nameTh':'สหกิจศึกษา','nameEn':'Co-operative education'}]
        entry['sourceNoteTh']='หลักสูตร2566รวม123=GE30+เฉพาะ87(แกน12+เฉพาะด้าน42+เอก30+นอกสาขา3)+เสรี6 GEบังคับ8วิชา24 และTU103หรือTU107หนึ่งวิชา3 กับTU201/TU202/TU301หนึ่งวิชา3 ฮาร์ดแวร์CS221สำหรับเอกวิทยาการคอมพิวเตอร์และสารสนเทศ หรือCS233สำหรับเอกคอมพิวเตอร์ประยุกต์ เอกแต่ละเอกบังคับ10วิชาแยกกัน เลือกคู่CS3032+CS4034หรือCS3042+CS4044 วิชาที่2กำหนดวิชาที่1ของคู่เดียวกันอย่างน้อยC วิชาโทเป็นทางเลือกเพิ่มเติมไม่ใช่บังคับของเอก นับซ้ำกับเฉพาะไม่ได้ ตารางวิชาโทและเลือกหน้า24–31ใช้เป็นเสรีได้ตามสิทธิ ห้ามGEระดับ100เป็นเสรี ต้องได้CในCS101/102/111 ค่าเฉลี่ย8วิชาCS100/101/102/111/232/240/251/261≥2 และGPAรวม≥2 ต้องตรวจภาษา เกรดจริง การฝึกและข้อกำหนดอื่น'
        entry['sourceNoteEn']='Joint approved2566 PDFpp16–31 covers both majors:123=GE30+specialized87(core12+field42+major30+outside3)+free6. Eight compulsory GE courses24 plus one of TU103/TU1073 and one of TU201/TU202/TU3013. Hardware is CS221 for CIS and CS233 for Applied. Each major has its own ten compulsory courses30. Choose CS3032+CS4034 or CS3042+CS4044; the second course requires at least C in the first course of its same route(PDFp81). Mixing unfinished routes does not complete the six-credit project block. Optional minors are not bachelor compulsory blocks and cannot double count specialized courses. Section5 explicitly offers the minor-course lists plus pp29–31 options for free electives; course/registration eligibility still applies. Free electives exclude100-level GE, not all CS100-level courses. Grades at least C in CS101/102/111, an average>=2 across CS100/101/102/111/232/240/251/261, and overall GPA>=2 are required(pp22,107); retakes of those eight are limited to grades below C. Grades, prerequisites, co-op completion, actual minor structures, language, cohort and other university conditions need separate checks. Registrar faculty9 lists both2566 majors at123; no course title is silently shortened to a differing Registrar label.'
        for path in entry['pathways']:path.update(sourceNoteTh=entry['sourceNoteTh'],sourceNoteEn=entry['sourceNoteEn'])
        result[program_id]=entry
    return result

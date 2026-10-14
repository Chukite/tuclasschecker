"""Distinct Mathematics2566 regular and Mathematics Learning Management rules."""


def mathematics_pools():
    return {
        'geFixed':'LAS101 EL105 TU154 TU156 EL115 TU100'.split(),
        'facultyCore':'SC115 SC135 SC301'.split(),
        'programCore':'MA121 MA211 MA212'.split(),
        'regularFixed':'MA213 MA221 MA252 MA313 MA315 MA331 MA332 MA351 MA391 MA412 MA491'.split(),
        'learningFixed':'MA213 MA221 MA253 MA311 MA313 MA333 MA334 MA351 MA392 MA412 MA492'.split(),
        'regularOutside':'AM200 ST211 ST212 EL295'.split(),
        'programmingChoice':['CS103','CS104'],
        'learningOutside':'ST219 LSE101 LSE102 LSE324 LSE334 LSE335'.split(),
        'regularOptions':'MA316 MA317 MA318 MA408 MA416 MA426 MA326 MA427 MA436 MA437 MA438 MA346 MA447 MA337 MA338 MA366 MA367'.split(),
        'learningOptions':'MA306 MA307 MA326 MA336 MA337 MA339 MA347 MA368 MA377 MA408'.split(),
        'regularAdditional':'MA396 MA406 AM321 AM327 AM336 AM456 ST221 ST321 ST322'.split(),
        'learningAdditional':'MA316 MA318 MA338 MA367 MA406 MA447 AM327 ST212 ST221 ST321 LSE322 LSE336'.split(),
    }


def build_mathematics_requirements(rows,g,req,ge_100):
    doc='Science-and-Technology/BSc-Mathematics-2566.pdf'
    catalog={c['code']:c for c in rows[doc]}
    pools=mathematics_pools()
    assert len(catalog)==88
    # Own pp22–23 expressly exclude these courses from accumulated degree
    # credits and GPA. Hiding their rows alone must not allow a manual override.
    forbidden_degree_codes = 'MA111 MA112 MA113 MA131 MA209 MA214 MA216 MA217 MA218 MA219 MA251 AM101 AM102 AM151 SC142'.split()
    for key,values in pools.items():assert set(values)<=catalog.keys(),key
    output={}
    for kind,pid,total in [('regular','science-52fb4edd143e',123),('learning','science-b7117e9447fc',121)]:
        prefix='math-'+kind
        gid=lambda key:prefix+'-'+key
        specialized=78 if kind=='regular' else 75
        major_fixed=pools[kind+'Fixed']
        outside=pools[kind+'Outside']
        fixed=pools['geFixed']+pools['facultyCore']+pools['programCore']+major_fixed+outside+(['MA393'] if kind=='learning' else [])
        groups=[g(gid('ge'),'วิชาศึกษาทั่วไป','General education',30),
                g(gid('communication'),'สุนทรียะและการสื่อสาร','Aesthetics and communication',9,gid('ge')),
                g(gid('communication-fixed'),'สื่อสารบังคับ','Compulsory communication',6,gid('communication'),['LAS101','EL105']),
                g(gid('science'),'คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี','Mathematics, science and technology',9,gid('ge')),
                g(gid('science-fixed'),'คณิตศาสตร์และคอมพิวเตอร์บังคับ','Compulsory mathematics and computing',6,gid('science'),['TU154','TU156']),
                g(gid('wellbeing'),'สุขภาวะและทักษะแห่งอนาคต','Wellbeing and future skills',6,gid('ge')),
                g(gid('wellbeing-fixed'),'ภาษาอังกฤษเพื่ออาชีพ','English for careers',3,gid('wellbeing'),['EL115']),
                g(gid('service'),'บริการสังคมและการเรียนรู้จากการปฏิบัติ','Social service and practice',3,gid('ge'),['TU100']),
                g(gid('specialized'),'วิชาเฉพาะ','Specialized courses',specialized),
                g(gid('core'),'วิชาแกน','Core courses',18,gid('specialized')),
                g(gid('faculty-core'),'วิชาแกนร่วมระดับคณะ','Faculty common core',9,gid('core'),pools['facultyCore']),
                g(gid('program-core'),'วิชาแกนร่วมระดับหลักสูตร','Curriculum common core',9,gid('core'),pools['programCore']),
                g(gid('major'),'วิชาเอก','Major courses',specialized-18,gid('specialized')),
                g(gid('major-required'),'วิชาเอกบังคับ','Compulsory major courses',45 if kind=='regular' else 48,gid('major')),
                g(gid('major-fixed'),'วิชาบังคับในสาขา','Compulsory courses in the major',30,gid('major-required'),major_fixed),
                g(gid('outside'),'วิชาเอกบังคับนอกสาขา','Compulsory courses outside the major',15 if kind=='regular' else 18,gid('major-required')),
                g(gid('outside-fixed'),'วิชานอกสาขาบังคับ','Fixed outside-major courses',12 if kind=='regular' else 18,gid('outside'),outside),
                g(gid('major-options'),'วิชาเอกเลือก','Major electives',15 if kind=='regular' else 9,gid('major'),pools[kind+'Options'],priority=100,isSelectablePool=True),
                g(gid('practice'),'วิชาภาคปฏิบัติ/วิชาเลือก','Practical experience or additional electives',9 if kind=='regular' else 10),
                g(gid('free'),'วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
        requirements=[]
        for key,codes in [('communication-fixed',['LAS101','EL105']),('science-fixed',['TU154','TU156']),
                          ('wellbeing-fixed',['EL115']),('service',['TU100']),('faculty-core',pools['facultyCore']),
                          ('program-core',pools['programCore']),('major-fixed',major_fixed),('outside-fixed',outside)]:
            requirements.append(req(gid(key)+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',codes,gid(key)))
        for key,th,en,options,parent in [
            ('global','ความเท่าทันโลกและสังคม (เลือก1)','World and society (choose1)',['TU101','TU122'],'ge'),
            ('communication-choice','สื่อสารเลือก1','Communication (choose1)',['TU102','TU106'],'communication'),
            ('science-choice','วิทยาศาสตร์เลือก1','Science (choose1)',['TU103','TU107'],'science'),
            ('wellbeing-choice','สุขภาวะเลือก1','Wellbeing (choose1)',['TU201','TU202','TU301'],'wellbeing'),
            *([('programming','การโปรแกรม (เลือก1)','Programming (choose1)',pools['programmingChoice'],'outside')] if kind=='regular' else []),
        ]:
            groups.append(g(gid(key),th,en,3,gid(parent),options,isSelectablePool=True,
                            exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in options]))
            requirements.append(req(gid(key)+'-required',th,en,options,gid(key),1))
        additional=sorted(set(pools[kind+'Options']+pools[kind+'Additional']))
        if kind=='regular':
            practice=next(x for x in groups if x['id']==gid('practice'))
            practice.update(courseCodes=additional,matchPriority=20,isSelectablePool=True)
        else:
            groups += [g(gid('practice-required'),'ฝึกปฏิบัติงานบังคับ','Compulsory practical experience',1,gid('practice'),['MA393']),
                       g(gid('practice-options'),'วิชาเลือกเพิ่มเติม','Additional electives',9,gid('practice'),additional,priority=20,isSelectablePool=True)]
            requirements.append(req(gid('practice-required')+'-required','ฝึกปฏิบัติงานบังคับ','Compulsory practical experience',['MA393'],gid('practice-required')))
        assert sum(catalog[c]['credits'] for c in major_fixed)==30
        assert len(fixed)==(27 if kind=='regular' else 30)
        assert sum(catalog[c]['credits'] for c in fixed)==(78 if kind=='regular' else 85)
        assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==total
        included=sorted(set(fixed+additional+pools[kind+'Options']+['MA207','MA208']+
                            'TU101 TU122 TU102 TU106 TU103 TU107 TU201 TU202 TU301'.split()+
                            (pools['programmingChoice'] if kind=='regular' else [])))
        assert len(included)==(66 if kind=='regular' else 63)
        output[pid]={
            'totalCredits':total,'curriculumYear':'2566','useExplicitRequirementGroupsOnly':True,
            'nonCreditCourseCodes':forbidden_degree_codes,
            'courseCategoryReview':{'requiredCourseCodes':fixed,'includeCourseCodes':included},'requirementGroups':groups,'requirements':requirements,
            'sourceNoteEn':('Mathematics regular major2566:123 credits, GE30+specialized78(core18+compulsory major45+major electives15)+practice/additional electives9+free6. Outside-major fixed12 plus one of CS103/104 gives15. MA396 is an optional1-credit/150-hour practical course, not compulsory. ' if kind=='regular' else
                            'Mathematics Learning Management special major2566:121 credits, GE30+specialized75(core18+compulsory major48+major electives9)+practice1/additional electives9+free6. MA393 is compulsory1 credit/150 hours; its9-credit additional-elective pool differs from the regular major. ')
                +'GE requires LAS101/EL105, TU154/TU156, EL115 and TU100; choose one each from TU101/122, TU102/106, TU103/107 and TU201/202/301. Major electives can be used for the additional-elective block but count once; assign courses to the intended block. MA207/208 are expressly allowed as free electives; GE100 is excluded. Own pp22–23 prohibit MA111/112/113/131/209/214/216/217/218/219/251, AM101/102/151 and SC142 from accumulated degree credits and GPA, including manual group assignments. The major/practice and free-course plan needs advisor approval by year2 term2. Grade/GPA, practical hours, language, equivalence, approved outside options and other graduation/cohort requirements need separate checks. The source prints CS104 English title with the typo Pyhon.',
            'sourceNoteTh':('คณิตศาสตร์ภาคปกติ2566 รวม123: GE30 เฉพาะ78(แกน18 เอกบังคับ45 เอกเลือก15) ปฏิบัติ/เลือกเพิ่ม9 เสรี6 วิชานอกสาขาบังคับ12และเลือกCS103/104อีก3 MA396เป็นวิชาปฏิบัติเลือก1หน่วยกิต150ชั่วโมง ' if kind=='regular' else
                            'วิทยาการจัดการเรียนรู้คณิตศาสตร์ภาคพิเศษ2566 รวม121: GE30 เฉพาะ75(แกน18 เอกบังคับ48 เอกเลือก9) ปฏิบัติบังคับMA393หนึ่งหน่วยกิต150ชั่วโมงและเลือกเพิ่ม9 เสรี6 ')
                +'GEบังคับLAS101 EL105 TU154 TU156 EL115 TU100และเลือกTU101/122 TU102/106 TU103/107 TU201/202/301กลุ่มละ1 วิชาเอกเลือกใช้ในช่องเลือกเพิ่มได้แต่ห้ามนับซ้ำ ให้จัดเข้าช่องที่ศึกษา MA207/208นับเสรีได้โดยระบุชัด เสรีห้ามGE100 ตามpp22–23ห้ามนับMA111/112/113/131/209/214/216/217/218/219/251 AM101/102/151 SC142เป็นหน่วยกิตสะสมหรือGPA แม้จัดเข้าหมวดด้วยตนเอง แผนเอก/ปฏิบัติและเสรีต้องผ่านอาจารย์ที่ปรึกษาภายในปี2เทอม2 ต้องตรวจเกรด GPA ชั่วโมงปฏิบัติ ภาษา เทียบโอน อนุมัติวิชานอกและเงื่อนไขสำเร็จการศึกษา/รุ่นเข้าแยก เอกสารพิมพ์ชื่ออังกฤษCS104ว่าPyhon',
        }
    return output

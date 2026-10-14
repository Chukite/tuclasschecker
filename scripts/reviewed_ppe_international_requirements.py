"""PPE International2566: two complete branches and one minor/elective route."""
from copy import deepcopy
from itertools import combinations


def ppe_international_pools():
    return {
        'ge-global': ('ความเท่าทันโลกและสังคม', 'Global awareness and social literacy', 'TU101 TU109'.split()),
        'ge-communication': ('สุนทรียะและทักษะการสื่อสาร', 'Aesthetics and communication skills', 'TU104 TU111 LAS104 EL105'.split()),
        'ge-science': ('คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี', 'Mathematics, science and technology', 'TU103 TU107 TU154'.split()),
        'ge-wellbeing': ('สุขภาวะและทักษะแห่งอนาคต', 'Wellbeing and future skills', 'TU106 TU201'.split()),
        'ge-service': ('บริการสังคมและการเรียนรู้จากการปฏิบัติ', 'Social service and experiential learning', 'TU100 TU200'.split()),
        'faculty': ('วิชาแกนร่วมคณะ (เลือก2)', 'Faculty common core (choose2)', 'CI200 CI201 CI202 CI203'.split()),
        'core': ('วิชาบังคับ', 'Core courses', 'IPI100 IPI101 IPI102 IPI103 IPI200 IPI201 IPI202 IPI203 IPI204'.split()),
        'practice': ('ภาคนิพนธ์และฝึกปฏิบัติ', 'Research papers and internship', 'IPI500 IPI501 IPI502'.split()),
        'language': ('วิชาบังคับภาษา', 'Compulsory English courses', 'IPI230 IPI231'.split()),
        'philosophy': ('ปรัชญา', 'Philosophy', 'IPI220 IPI221 IPI320 IPI322'.split()),
        'politics': ('การเมือง กฎหมาย และสิทธิมนุษยชน', 'Politics, law and human rights', 'IPI223 IPI323 IPI324 IPI325'.split()),
        'economics': ('เศรษฐศาสตร์', 'Economics', 'IPI224 IPI225 IPI330 IPI331'.split()),
        'modern-philosophy': ('ปรัชญายุคสมัยใหม่', 'Modern Philosophy', 'IPI346 IPI347 IPI348 IPI349 IPI456'.split()),
        'public-policy': ('นโยบายสาธารณะและการเมืองโลก', 'Public Policy and Global Politics', 'IPI356 IPI357 IPI358 IPI359 IPI467'.split()),
        'development': ('เศรษฐศาสตร์กับการศึกษาการพัฒนา', 'Economics and Development Studies', 'IPI366 IPI367 IPI368 IPI369 IPI478'.split()),
        'free': ('วิชาเลือกเสรีภายในหลักสูตร', 'Free electives within the curriculum', 'IPI446 IPI447 IPI468 IPI476 IPI477'.split()),
    }


def build_ppe_international_requirements(rows,g,req,ge_100):
    catalog={c['code']:c for c in rows['Interdisciplinary-Studies/PPE-International-Curriculum.pdf']}
    pools=ppe_international_pools()
    assert len(catalog)==63
    assert set(sum((x[2] for x in pools.values()),[]))==set(catalog)
    ge=sum((v[2] for k,v in pools.items() if k.startswith('ge-')),[])
    fixed=sum((pools[k][2] for k in ['core','practice','language']),[])
    branches=['philosophy','politics','economics']
    pairs=list(combinations(branches,2))
    branch_codes=sum((pools[k][2] for k in branches),[])
    optional=sorted(set(catalog)-set(ge+fixed))
    groups=[g('ppe-int-ge','วิชาศึกษาทั่วไป','General education',30,cs=ge,priority=120),
            g('ppe-int-specialized','วิชาเฉพาะ','Concentration',72),
            g('ppe-int-faculty','วิชาแกนร่วมคณะ (เลือก2)','Faculty common core (choose2)',6,'ppe-int-specialized',pools['faculty'][2],priority=110,isSelectablePool=True,
              exclusiveCourseGroups=[{'nameTh':' + '.join(c),'nameEn':' + '.join(c),'courseCodes':list(c)} for c in combinations(pools['faculty'][2],2)]),
            g('ppe-int-core','วิชาบังคับ','Core courses',27,'ppe-int-specialized',pools['core'][2],priority=120),
            g('ppe-int-branches','วิชาบังคับเลือก (เลือก2สาขาครบทั้งสาขา)','Selective core (two complete branches)',24,'ppe-int-specialized',branch_codes,priority=100,isSelectablePool=True,
              exclusiveCourseGroups=[{'nameTh':' + '.join(pools[k][0] for k in pair),'nameEn':' + '.join(pools[k][1] for k in pair),
                                      'courseCodes':sum((pools[k][2] for k in pair),[])} for pair in pairs]),
            g('ppe-int-practice','ภาคนิพนธ์และฝึกปฏิบัติ','Research papers and internship',9,'ppe-int-specialized',pools['practice'][2],priority=120),
            g('ppe-int-language','วิชาบังคับภาษา','Compulsory English courses',6,'ppe-int-specialized',pools['language'][2],priority=120),
            g('ppe-int-minor','วิชาโทหรือวิชาเลือกในหลักสูตร','Minor or program electives',15,cs=optional,priority=20,isSelectablePool=True,excludeCourseCodes=fixed),
            g('ppe-int-free','วิชาเลือกเสรี','Free electives',9,excludeCourseCodes=ge_100)]
    requirements=[req('ppe-int-'+k+'-required',pools[k][0],pools[k][1],pools[k][2],'ppe-int-'+k) for k in ['core','practice','language']]
    requirements += [req('ppe-int-'+k+'-required',th+' (อย่างน้อย1วิชา)',en+' (at least1 course)',cs,'ppe-int-ge',1)
                     for k,(th,en,cs) in pools.items() if k.startswith('ge-')]
    requirements += [req('ppe-int-faculty-required',pools['faculty'][0],pools['faculty'][1],pools['faculty'][2],'ppe-int-faculty',2),
                     req('ppe-int-branches-required','เรียนครบ2สาขาจาก3สาขา','Complete two of the three branches',branch_codes,'ppe-int-branches',8)]
    focuses=[]
    for k in ['modern-philosophy','public-policy','development']:
        th,en,cs=pools[k]
        focuses.append({'id':'ppe-int-minor-'+k,'nameTh':'วิชาโท'+th,'nameEn':en+' minor','kind':'minor',
                        'replaceRequirementGroupIds':['ppe-int-minor'],
                        'requirementGroups':[g('ppe-int-minor',th,en,15,cs=cs,priority=150)],
                        'requirements':[req('ppe-int-minor-'+k+'-required','วิชาโทบังคับ','Compulsory minor courses',cs,'ppe-int-minor')]})
    focuses.append({'id':'ppe-int-outside-minor','nameTh':'วิชาโทนอกหลักสูตรที่ได้รับอนุมัติ','nameEn':'Approved outside-program minor','kind':'minor',
                    'replaceRequirementGroupIds':['ppe-int-minor'],
                    'requirementGroups':[g('ppe-int-minor','วิชาโทนอกหลักสูตรที่ได้รับอนุมัติ','Approved outside-program minor',15,allowManualOutsideCourses=True,excludeCourseCodes=fixed+ge_100)]})
    result={'totalCredits':126,'curriculumYear':'2566','sourceUrl':'https://cis.tu.ac.th/ppe-inter',
            'courseCategoryReview':{'requiredCourseCodes':fixed},'useExplicitRequirementGroupsOnly':True,
            'requirementGroups':groups,'requirements':requirements,'focusOptions':focuses,
            'sourceNoteEn':'Approved PPE International2566 curriculum:126 credits, GE30+concentration72(faculty choices6, core27, two complete branches24, research/internship9, English6)+minor/program electives15+free9. GE must cover all five categories; courses in a sample term plan are not universal requirements. Choose two of the four faculty core courses and all four courses in each of two branches. Three named15-credit minors are available, or approved outside minors/program electives. A course counts once; unused branch/faculty courses may be assigned to approved elective slots. IPI500 is3 credits/135 hours, IPI501 is2 and IPI502 is4. The2566 curriculum removes the old minimum-C thesis condition; passing both papers, GPA2.00 and other graduation rules remain. The public webpage still summarizes the older81-credit concentration/free15 structure; the linked2566 approved PDF governs this entry. The plan page misprints Introduction to Politics as IPI100; the own current row is IPI101. Advisor approval by year2 term2, outside-minor structure, partner/double-degree transfers, grades, language and other cohort conditions need separate confirmation.',
            'sourceNoteTh':'PPEนานาชาติ2566 รวม126: GE30 เฉพาะ72(แกนคณะเลือก6 บังคับ27 เลือกครบ2สาขา24 ภาคนิพนธ์/ฝึกงาน9 ภาษา6) โท/เลือกในหลักสูตร15 เสรี9 GEต้องครบ5หมวด ไม่ถือวิชาในแผนตัวอย่างเป็นบังคับทุกคน แกนคณะเลือก2จาก4วิชา สาขาเลือก2จาก3และเรียนครบ4วิชาของแต่ละสาขา โทภายในมี3กลุ่ม กลุ่มละ15 หรือเลือกโทภายนอก/วิชาในหลักสูตรที่อนุมัติ วิชานับครั้งเดียว วิชาสาขา/แกนคณะที่เหลือจัดลงกลุ่มเลือกได้ตามสิทธิ์ IPI500มี3หน่วยกิต135ชั่วโมง IPI501มี2 IPI502มี4 ฉบับ2566ยกเลิกเกรดCขั้นต่ำภาคนิพนธ์ แต่ยังต้องสอบผ่านทั้งสองวิชาและGPA2.00 เว็บสรุปยังเป็นโครงสร้างเก่าเฉพาะ81/เสรี15 จึงใช้PDFฉบับ2566ที่เว็บเชื่อมไว้ แผนตัวอย่างพิมพ์การเมืองเป็นIPI100ผิด; ตารางรายวิชาคือIPI101 ต้องตรวจแผนที่ปรึกษาภายในปี2เทอม2 โทภายนอก เทียบโอน/สองปริญญา เกรด ภาษา และเงื่อนไขรุ่นแยก'}
    result['pathways']=[]
    for pair in pairs:
        cs=sum((pools[k][2] for k in pair),[])
        pg=deepcopy(groups)
        branch=next(x for x in pg if x['id']=='ppe-int-branches')
        branch.pop('exclusiveCourseGroups');branch.pop('isSelectablePool');branch['courseCodes']=cs
        result['pathways'].append({'id':'ppe-int-'+'-'.join(pair),'nameTh':' + '.join(pools[k][0] for k in pair),
                                   'nameEn':' + '.join(pools[k][1] for k in pair),'totalCredits':126,
                                   'courseCategoryReview':{'requiredCourseCodes':fixed+cs},'requirementGroups':pg,
                                   'requirements':[x for x in requirements if x['id']!='ppe-int-branches-required']+
                                       [req('ppe-int-branches-required','วิชาบังคับของ2สาขาที่เลือก','All courses in the two selected branches',cs,'ppe-int-branches')]})
    assert len(fixed)==14 and sum(catalog[c]['credits'] for c in fixed)==42
    assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==126
    return {'interdisciplinary-ef506d43f6ee':result}

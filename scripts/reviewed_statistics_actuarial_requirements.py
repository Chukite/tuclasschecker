"""Own2566 Statistics/Data Analytics and Actuarial Science degree rules."""
from itertools import combinations


def build_statistics_actuarial_requirements(rows,g,req,ge_100):
    out={}
    def choice(gid,th,en,credit,parent,codes,count=1):
        return g(gid,th,en,credit,parent,codes,priority=100,isSelectablePool=True,requiredCourses=count,
                 exclusiveCourseGroups=[{'nameTh':' / '.join(cs),'nameEn':' / '.join(cs),'courseCodes':list(cs)} for cs in combinations(codes,count)])

    doc='Science-and-Technology/BSc-Statistics-2566.pdf'
    ge='EL105 LAS101 TU154 TU156 EL295 TU100'.split()
    faculty='SC115 SC301'.split()
    shared_core='AM101 AM102 MA131 CS104 EL395'.split()
    shared_major='ST190 ST211 ST212 ST221 ST321 ST322 ST332 ST376 ST451 ST494 ST495'.split()
    forbidden='ST216 ST217 ST218 ST219 ST226 ST319 ST326 ST327 ST328 ST329 ST338 ST457 MA216 MA217 BA204'.split()
    ge_choices=[('world',['TU101','TU122']),('aesthetics',['TU102','TU106']),('science',['TU103','TU107','TU131','TU142']),
                ('wellbeing',['TU108','TU201','TU202','TU301'])]
    ge_all=ge+[c for _,cs in ge_choices for c in cs]
    reg_low='ST246 ST247 ST333 ST336 ST337 ST339 ST346 ST347 ST348 ST349 ST386'.split()
    reg_high='ST428 ST436 ST437 ST438 ST439 ST446 ST447 ST448 ST449 ST466 ST467 ST486 ST497'.split()
    da_options='ST276 ST333 ST351 ST378 ST422 ST431 ST438 ST486'.split()
    da_minor='ST246 ST247 ST336 ST337 ST346 ST348 ST386 ST436 ST466 ST468 ST476 ST487 ST498'.split()
    for pid,key,extra_core,extra_major in [('science-d8882ff5dcad','statistics',['CS103'],['ST351','ST422','ST431']),
                                         ('science-b54a1bd8bfa1','data-analytics',['EL202'],['ST271','ST371','ST481'])]:
        p='stats-'+key;core=shared_core+extra_core;major=shared_major+extra_major
        catalog={c['code']:c for c in rows[doc]}
        assert sum(catalog[c]['credits'] for c in core)==18
        assert sum(catalog[c]['credits'] for c in major)==37
        options=reg_low+reg_high if key=='statistics' else da_options
        groups=[g(p+'-ge','วิชาศึกษาทั่วไป','General education',30),
                g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ6วิชา','Six compulsory GE courses',18,p+'-ge',ge,priority=130),
                g(p+'-specialized','วิชาเฉพาะ','Specialized courses',88),
                g(p+'-core','วิชาแกน','Core courses',24,p+'-specialized'),
                g(p+'-faculty','แกนร่วมระดับคณะ','Faculty core',6,p+'-core',faculty,priority=130),
                g(p+'-program','แกนร่วมระดับหลักสูตร','Program core',18,p+'-core',core,priority=130),
                g(p+'-major','วิชาเอก','Major courses',49,p+'-specialized'),
                g(p+'-fixed','เอกบังคับ14วิชา','Fourteen compulsory major courses',37,p+'-major',major,priority=130),
                g(p+'-options','เอกเลือก','Major electives',12,p+'-major'),
                g(p+'-minor','วิชาโทหรือวิชาเลือกไม่เกิน4สาขา','Complete minor or electives from at most four departments',15,p+'-specialized',
                  cs=da_minor if key=='data-analytics' else None,priority=80,allowManualOutsideCourses=True,excludeCourseCodes=forbidden),
                g(p+'-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100+forbidden)]
        requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ','All compulsory GE courses',ge,p+'-ge-fixed'),
                      req(p+'-faculty-required','แกนคณะครบ','Complete faculty core',faculty,p+'-faculty'),
                      req(p+'-program-required','แกนหลักสูตรตามวิชาเอกที่เลือก','Complete core for this specific major',core,p+'-program'),
                      req(p+'-fixed-required','เอกบังคับตามวิชาเอกที่เลือก','All compulsory courses for this specific major',major,p+'-fixed')]
        for label,cs in ge_choices:
            gid=p+'-ge-'+label
            groups.append(choice(gid,'ศึกษาทั่วไปบังคับเลือก1วิชา','One designated GE choice',3,p+'-ge',cs))
            requirements.append(req(gid+'-required','บังคับเลือก1วิชา','One GE choice',cs,gid,1))
        if key=='statistics':
            groups += [g(p+'-options-low','เอกเลือกระดับ200/300อย่างน้อย6','Major electives at level200/300: at least6',6,p+'-options',reg_low,priority=100,isSelectablePool=True),
                       g(p+'-options-high','เอกเลือกระดับ400อย่างน้อย6','Major electives at level400: at least6',6,p+'-options',reg_high,priority=100,isSelectablePool=True)]
        if key=='data-analytics':
            next(gr for gr in groups if gr['id']==p+'-options').update(courseCodes=da_options,matchPriority=100,isSelectablePool=True)
        included=sorted(set(ge_all+faculty+core+major+options+(da_minor if key=='data-analytics' else [])))
        note='Own2566 curriculum PDFpp12–24:124=GE30+specialized88(core24+major49+minor/electives15)+free6. '+('Regular program is Statistics: program core includes CS103, compulsory major includes ST351/422/431, and electives12 require at least6 credits at200/300 and6 at400. ST333 is1credit; two courses including ST333 do not automatically meet the6-credit lower-level minimum.' if key=='statistics' else 'Special program is Data Analytics: program core includes EL202 instead of CS103; compulsory major includes ST271/371/481 instead of ST351/422/431. Its eight named major-elective options12 are separate from the thirteen named minor/elective options15.')+' Fourteen compulsory major courses total37, including ST4941 and ST4952. The15 named barred courses on pp21–22 cannot count toward degree/GPA; the following BA204 note also mentions conditional no-double-counting, so that wording discrepancy remains for confirmation. Extra AM321/TU155 definitions do not establish own-degree major eligibility. Elective alternative15 permits at most four departments; selected minors require their complete actual structure and may increase total credits. GE100 cannot count as free electives. Department count, full minor completion, ST333200-hour approval, grades/GPA, amendments and other graduation conditions remain separate checks.'
        out[pid]={'totalCredits':124,'curriculumYear':'2566','sourceDocument':doc,
                  'courseCategoryReview':{'requiredCourseCodes':ge+faculty+core+major,'includeCourseCodes':included,'excludeCourseCodes':forbidden},
                  'nonCreditCourseCodes':forbidden,'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
                  'sourceNoteEn':note,'sourceNoteTh':'หลักสูตร2566รวม124 GE30 เฉพาะ88(แกน24 เอก49 โท/เลือก15) เสรี6 แยกภาคปกติเอกสถิติศาสตร์กับภาคพิเศษเอกวิทยาการวิเคราะห์ข้อมูล เอกบังคับ14วิชา37ใช้คนละชุด เอกสถิติเลือกระดับ200/300อย่างน้อย6และ400อย่างน้อย6 ส่วนเอกวิเคราะห์ข้อมูลเลือกจาก8วิชา12และมีตัวเลือกโท/เลือกอีก13วิชา ST333มี1หน่วยกิต ห้าม15รายวิชาที่ระบุทั้งหน่วยกิตและGPA โท/เลือกทางเลือกไม่เกิน4สาขา ต้องตรวจโทครบ ชั่วโมงฝึกงาน เกรด รุ่นและเงื่อนไขจบเพิ่มเติม'}

    doc='Science-and-Technology/BSc-Actuarial-Science-2566.pdf';p='actuarial'
    catalog={c['code']:c for c in rows[doc]}
    ge='EL105 LAS101 TU106 TU103 TU154 TU156 TU100'.split()
    core='CS240 SC101 SC301 EL395'.split()
    fixed=sorted(c for c,r in catalog.items() if c.startswith('ASC') and r['category']=='required')
    assert len(fixed)==21 and sum(catalog[c]['credits'] for c in fixed)==63
    levels={200:'ASC216 ASC256'.split(),300:'ASC326 ASC356 ASC357 ASC397'.split(),
            400:'ASC426 ASC436 ASC456 ASC476 ASC497 ST436 ST438'.split()}
    groups=[g(p+'-ge','วิชาศึกษาทั่วไป','General education',30),
            g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ7วิชา','Seven compulsory GE courses',21,p+'-ge',ge,priority=130),
            choice(p+'-ge-world','โลกและสังคมเลือก1จาก2','One of two world/society courses',3,p+'-ge',['TU101','TU109']),
            choice(p+'-ge-wellbeing','สุขภาวะเลือก2จาก3','Two of three well-being courses',6,p+'-ge',['TU108','TU201','EL295'],2),
            g(p+'-specialized','วิชาเฉพาะ','Specialized courses',84),
            g(p+'-core','วิชาแกน4วิชา','Four core courses',12,p+'-specialized',core,priority=130),
            g(p+'-fixed','เอกบังคับ21วิชา','Twenty-one compulsory major courses',63,p+'-specialized',fixed,priority=130),
            g(p+'-options','วิชาเลือกระดับ200/300/400','Electives at each200/300/400 level',9,p+'-specialized'),
            g(p+'-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
    requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ','All compulsory GE courses',ge,p+'-ge-fixed'),
                  req(p+'-ge-world-required','โลกและสังคม1วิชา','One world/society course',['TU101','TU109'],p+'-ge-world',1),
                  req(p+'-ge-wellbeing-required','สุขภาวะ2วิชา','Two well-being courses',['TU108','TU201','EL295'],p+'-ge-wellbeing',2),
                  req(p+'-core-required','วิชาแกน4วิชา','All four core courses',core,p+'-core'),
                  req(p+'-fixed-required','เอกบังคับ21วิชา','All twenty-one compulsory major courses',fixed,p+'-fixed')]
    for level,cs in levels.items():
        gid=p+'-options-'+str(level)
        groups.append(choice(gid,'วิชาเลือกระดับ'+str(level)+'อย่างน้อย3','Level'+str(level)+' elective (at least3)',3,p+'-options',cs))
        requirements.append(req(gid+'-required','เลือกระดับ'+str(level)+'1วิชา','One elective at level'+str(level),cs,gid,1))
    out['science-1afa0b6ba00a']={'totalCredits':120,'curriculumYear':'2566','sourceDocument':doc,
                              'courseCategoryReview':{'requiredCourseCodes':ge+core+fixed},'useExplicitRequirementGroupsOnly':True,
                              'requirementGroups':groups,'requirements':requirements,
                              'sourceNoteTh':'หลักสูตร2566รวม120 GE30 เฉพาะ84(แกน12 บังคับ63 เลือก9) เสรี6 GEบังคับ7วิชา21 โลก/สังคมเลือก1จาก2 สุขภาวะเลือก2จาก3 ไม่บังคับEL295ทุกคน วิชาเลือกต้องครบระดับ200/300/400ระดับละ3 ASC397ฝึกปฏิบัติ3ไม่น้อยกว่า135ชั่วโมง ข้อกำหนดอนุปริญญ75ไม่ใช่ปริญญาตรี ต้องตรวจเกรดGPA ชั่วโมง/อนุมัติฝึกงาน รุ่นและเงื่อนไขจบเพิ่มเติม',
                              'sourceNoteEn':'Own2566 full curriculum pp11–17:120=GE30+specialized84(core12+compulsory63+electives9)+free6. GE fixed seven courses21, one of TU101/1093, and two of TU108/TU201/EL2956; EL295 is not universal. Four degree-core courses are CS240/SC101/SC301/EL395; the separate75-credit diploma rule is not the bachelor core. Twenty-one fixed ASC courses63. Electives require at least3 credits at each200/300/400 level, not any three options. ASC397 practical experience is3 and at least135hours. GE100 cannot count as elective/minor/free. Grades/GPA, actual internship approval/hours, selected additional-minor rules, amendments and all graduation conditions remain separate checks.'}
    return out

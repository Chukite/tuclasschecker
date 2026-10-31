"""SIIT approved2566 curricula, supplemented by the2026 current-cohort catalog."""
import json
import re
from copy import deepcopy
from pathlib import Path

SIIT_APPROVED = json.loads(Path(__file__).with_name('curriculum-siit-reviewed-structures.json').read_text(encoding='utf-8'))

SIIT_DOCUMENT='SIIT/SIIT-Undergraduate-Catalog-2026.pdf'
SIIT_GE='GTS231 TU109 EL105 TU106 GTS123 GTS124 GTS131 GTS101 TU100'.split()
SIIT_WELLBEING='TU108 TU201 TU202 TU301'.split()


def siit_blueprints():
    """Code sets transcribed from catalog PDFpp24,26,28,30,32,34,36,38."""
    common_science='MAS116 MAS117 SCS126 SCS136 SCS176 SCS186'
    ee_common='EES210 EES212 EES216 EES222 EES227 EES270 EES271 EES281 EES299 EES315 EES351 EES330 EES331 EES332 EES380 EES381 EES382 EES383 EES478 EES341'
    result={
      'BA':{'page':24,'total':139,'major':97,'free':12,
        'blocks':[('math','คณิตศาสตร์ สถิติและวิทยาศาสตร์','Mathematics, statistics and sciences',15,'BAS130 BAS131 BAS230 BAS331 GTS113'),
                  ('technology','พื้นฐานเทคโนโลยีและการวิเคราะห์','Technology and analytics foundations',18,'BAS213 BAS240 BAS241 BAS340 BAS341 BAS357'),
                  ('business','ธุรกิจและการจัดการ','Business and management',33,'BAS111 BAS210 BAS211 BAS212 BAS214 BAS215 BAS352 BAS411 BAS423 BAS441 GTS302 GTS303')],
        'routeCredits':7,'tracks':[('senior','โครงงาน','Senior project','BAS300 BAS400 BAS401',0),('exchange','แลกเปลี่ยน','Overseas exchange','BAS300 BAS491 BAS492',0),
                                 ('extended','ฝึกงานขยาย','Extended training','BAS300 BAS402',0),('startup','ธุรกิจเริ่มต้น','Startup','BAS300 BAS403 BAS404',0)],
        'optionCredits':24,'options':'BAS350 BAS351 BAS353 BAS354 BAS355 BAS358 BAS359 BAS360 BAS361 BAS362 BAS363 BAS364 BAS365 BAS366 BAS367 BAS368 BAS369 BAS371 BAS372 BAS374 BAS377 BAS380 BAS381 BAS382 BAS383 BAS384 BAS391 BAS392 BAS393 BAS394 BAS395 BAS396 BAS397 BAS398',
        'focus':[('business-analytics','การวิเคราะห์ธุรกิจ','Business analytics','BAS360 BAS361 BAS362 BAS363 BAS364'),
                 ('supply-chain','การวิเคราะห์โซ่อุปทาน','Supply chain analytics','BAS350 BAS351 BAS353 BAS354 BAS356'),
                 ('engineering-management','การจัดการวิศวกรรม','Engineering management','BAS321 BAS330 BAS351 BAS355 BAS358 BAS359 BAS361'),
                 ('management-analytics','การวิเคราะห์การจัดการ','Management analytics','')]},
      'CE':{'page':26,'total':141,'major':102,'free':9,
        'blocks':[('science','พื้นฐานคณิตศาสตร์และวิทยาศาสตร์','Basic mathematics and sciences',17,common_science+' MAS216'),
                  ('engineering','พื้นฐานวิศวกรรม','Basic engineering',22,'CES204 CES215 CES261 CES271 GTS302 MES300 MES350 SCS241'),
                  ('compulsory','วิศวกรรมบังคับ','Compulsory engineering',51,'CES312 CES321 CES322 CES351 CES352 CES354 CES414 CES202 CES281 CES282 CES331 CES332 CES333 CES334 CES444 CES341 CES343 CES353 CES355')],
        'routeCredits':12,'tracks':[('senior','โครงงาน','Senior project','CES303 CES403 CES407',6),('exchange','แลกเปลี่ยน','Overseas exchange','CES303 CES403 CES409 CES410',6),
                                 ('extended','ฝึกงานขยาย','Extended training','CES403 CES408',6)],'options':None},
      'ChE':{'page':28,'total':136,'major':97,'free':9,
        'blocks':[('science','พื้นฐานคณิตศาสตร์และวิทยาศาสตร์','Basic mathematics and sciences',14,common_science),
                  ('engineering','พื้นฐานวิศวกรรม','Basic engineering',14,'EES203 EES204 GTS302 MES231 MES300 SCS241'),
                  ('principles','หลักวิศวกรรมเคมี','Chemical engineering principles',18,'CHS211 CHS212 CHS213 CHS241 CHS242 CHS343'),
                  ('applied','วิศวกรรมเคมีประยุกต์','Applied chemical engineering',30,'CHS251 CHS261 CHS264 CHS275 CHS331 CHS352 CHS353 CHS355 CHS359 CHS362 CHS363 CHS416'),
                  ('design','การออกแบบโรงงานและการจัดการ','Plant design and management',12,'CHS314 CHS315 CHS417 CHS457')],
        'routeCredits':9,'tracks':[('senior','โครงงาน','Senior project','CHS301 CHS302 CHS484 CHS485',3),
                                 ('exchange','แลกเปลี่ยน (CHS486)','Overseas exchange (CHS486)','CHS301 CHS302 CHS486 CHS488',3),
                                 ('exchange-487','แลกเปลี่ยน (CHS487)','Overseas exchange (CHS487)','CHS301 CHS302 CHS487 CHS488',3),
                                 ('extended','ฝึกงานขยาย','Extended training','CHS302 CHS489',3)],
        'options':'CHS327 CHS328 CHS371 CHS374 CHS425 CHS481 CHS482 CHS483'},
      'CPE':{'page':30,'total':136,'major':97,'free':9,
        'blocks':[('core','วิชาแกน','Core courses',41,'BAS357 CSS322 CSS331 CSS400 DES102 DES103 DES201 DES221 DES229 DES231 EES216 EES270 GTS210 GTS302 MAS116 MAS117 SCS141'),
                  ('applications','เทคโนโลยีประยุกต์','Application technologies',4,'CSS325 CSS326'),
                  ('software','เทคโนโลยีและกระบวนการซอฟต์แวร์','Technologies and software processes',9,'CSS323 DES227 DES329'),
                  ('infrastructure','โครงสร้างพื้นฐานระบบ','System infrastructure',13,'CSS221 CSS225 CSS321 CSS324 DES352'),
                  ('hardware','ฮาร์ดแวร์และสถาปัตยกรรมคอมพิวเตอร์','Hardware and computer architecture',12,'CSS224 CSS332 CSS334 EES271')],
        'routeCredits':6,'tracks':[('senior','โครงงาน','Senior project','CSS300 CSS403',0),('exchange','แลกเปลี่ยน','Overseas exchange','CSS300 CSS495 CSS497',0),
                                 ('extended','ฝึกงานขยาย','Extended training','CSS499',0)],
        'optionCredits':12,'options':'CSS431 CSS432 CSS433 CSS434 CSS451 CSS452 CSS453 CSS454 CSS481 CSS482 CSS483 CSS484 CSS485 CSS486',
        'focus':[('ai','ปัญญาประดิษฐ์','Artificial intelligence','CSS431 CSS432 CSS433 CSS434'),
                 ('cloud-security','คลาวด์และความปลอดภัยไซเบอร์','Cloud computing and cyber security','CSS451 CSS452 CSS453 CSS454'),
                 ('general','วิศวกรรมคอมพิวเตอร์ทั่วไป','General computer engineering','')]},
      'DE':{'page':32,'total':136,'major':97,'free':9,
        'blocks':[('core','วิชาแกน','Core courses',40,'BAS357 CSS322 DES102 DES103 DES201 DES221 DES231 DES232 DES322 DES324 DES400 GTS210 GTS302 MAS116 MAS117 SCS141'),
                  ('applications','เทคโนโลยีประยุกต์','Application technologies',4,'CSS325 CSS326'),
                  ('software','เทคโนโลยีและกระบวนการซอฟต์แวร์','Technologies and software processes',9,'DES227 DES229 DES329'),
                  ('infrastructure','โครงสร้างพื้นฐานระบบ','System infrastructure',13,'CSS221 CSS225 CSS324 DES331 DES352'),
                  ('hardware','ฮาร์ดแวร์และสถาปัตยกรรมคอมพิวเตอร์','Hardware and computer architecture',13,'CSS224 CSS332 DES332 EES270 EES271')],
        'routeCredits':6,'tracks':[('senior','โครงงาน','Senior project','DES300 DES403',0),('exchange','แลกเปลี่ยน','Overseas exchange','DES300 DES495 DES497',0),
                                 ('extended','ฝึกงานขยาย','Extended training','DES499',0)],
        'optionCredits':12,'options':'DES421 DES422 DES423 DES424 DES431 DES432 DES433 DES435 DES481 DES482 DES483 DES484 DES485 DES486 DES487 DES488 DES489',
        'focus':[('application-software','พัฒนาซอฟต์แวร์ประยุกต์','Application software development','DES421 DES422 DES423 DES424'),
                 ('data-science','วิทยาการข้อมูล','Data science','DES431 DES432 DES433 DES435'),
                 ('general','วิศวกรรมดิจิทัลทั่วไป','General digital engineering','')]},
      'EE':{'page':34,'total':138,'major':99,'free':9,
        'blocks':[('science','พื้นฐานคณิตศาสตร์และวิทยาศาสตร์','Basic mathematics and sciences',14,common_science),
                  ('engineering','พื้นฐานวิศวกรรม','Basic engineering',10,'GTS302 IES303 MES211 SCS241')],
        'branchCredits':69,'branches':[('communication','วิศวกรรมสื่อสาร','Communication engineering',ee_common+' EES452 EES477 EES450 EES456 EES463 EES451 EES455 EES486'),
                                      ('power','วิศวกรรมไฟฟ้ากำลัง','Power engineering',ee_common+' EES340 EES445 EES342 EES441 EES442 EES443 EES447 EES449')],
        'routeCredits':6,'tracks':[('senior','โครงงาน','Senior project','EES300 EES498 EES499',0),('exchange','แลกเปลี่ยน','Overseas exchange','EES300 EES496 EES497',0),
                                 ('extended','ฝึกงานขยาย','Extended training','EES400',0)],'options':''},
      'IE':{'page':36,'total':138,'major':99,'free':9,
        'blocks':[('science','พื้นฐานคณิตศาสตร์และวิทยาศาสตร์','Basic mathematics and sciences',17,common_science+' IES201'),
                  ('engineering','พื้นฐานวิศวกรรม','Basic engineering',25,'EES203 EES204 GTS302 IES301 IES302 IES308 MES211 MES231 MES300 MES390 SCS241'),
                  ('manufacturing','วัสดุและกระบวนการผลิตสมัยใหม่','Materials and modern manufacturing',8,'IES332 IES337 IES361 IES362'),
                  ('work-safety','ระบบงานและความปลอดภัย','Work systems and safety',7,'IES312 IES315 IES343'),
                  ('quality','ระบบคุณภาพ','Quality systems',6,'IES331 IES391'),
                  ('economics','เศรษฐศาสตร์และการเงิน','Economics and finance',6,'IES341 IES342'),
                  ('operations','การผลิตและการดำเนินงาน','Production and operations',9,'IES321 IES323 IES351'),
                  ('integration','บูรณาการเทคนิควิศวกรรมอุตสาหการ','Integrated industrial engineering',9,'IES313 IES333 IES376')],
        'routeCredits':12,'tracks':[('senior','โครงงาน','Senior project','IES304 IES305 IES401',6),('exchange','แลกเปลี่ยน','Overseas exchange','IES304 IES402 IES405',6),
                                  ('extended','ฝึกงานขยาย','Extended training','IES404',0),('startup','สร้างธุรกิจเริ่มต้น','Startup business building','IES406',3)],
        'options':'IES324 IES334 IES335 IES336 IES345 IES353 IES363 IES364 IES365 IES372 IES374 IES377 IES378 IES392 IES394 IES395 IES396 IES403'},
      'ME':{'page':38,'total':139,'major':103,'free':6,
        'blocks':[('science','พื้นฐานคณิตศาสตร์และวิทยาศาสตร์','Basic mathematics and sciences',17,common_science+' MES210'),
                  ('engineering','พื้นฐานวิศวกรรม','Basic engineering',39,'EES203 EES204 GTS302 IES301 IES308 IES343 IES361 MES300 MES301 MES311 MES331 MES341 MES350 MES351 MES391 SCS241'),
                  ('machinery','เครื่องจักร','Machinery',9,'MES333 MES352 MES462'),
                  ('heat-fluids','ความร้อน ความเย็นและของไหลประยุกต์','Heat, cooling and applied fluids',9,'MES321 MES342 MES482'),
                  ('control','ระบบพลวัตและควบคุมอัตโนมัติ','Dynamic systems and automatic control',15,'IES394 MES382 MES383 MES384 MES486'),
                  ('systems','ระบบเครื่องกล','Mechanical systems',7,'IES341 MES392 MES484')],
        'routeCredits':7,'tracks':[('senior','โครงงาน','Senior project','MES303 MES401 MES403 MES404',0),
                                 ('exchange','แลกเปลี่ยน','Overseas exchange','MES303 MES401 MES403 MES405 MES406',0),
                                 ('extended','ฝึกงานขยาย','Extended training','MES401 MES408',0)],'options':''},
    }
    return result


def siit_code_sets(bp,definition_codes):
    fixed=SIIT_GE+[c for block in bp['blocks'] for c in block[4].split()]
    tracks=[set(t[3].split()) for t in bp['tracks']]
    branch_sets=[set(t[3].split()) for t in bp.get('branches',[])]
    fixed+=sorted(set.intersection(*tracks))
    if branch_sets:fixed+=sorted(set.intersection(*branch_sets))
    routes=set.union(*tracks)
    branches=set.union(*branch_sets) if branch_sets else set()
    options=(set(c for c in definition_codes if c.startswith('CES'))-set(fixed)-routes) if bp['options'] is None else set(bp['options'].split())
    focus_fixed={c for f in bp.get('focus',[]) for c in f[3].split()}
    eligible=set(fixed+SIIT_WELLBEING)|routes|branches|options|focus_fixed
    return fixed,options,eligible


def build_siit_requirements(rows,g,req,ge_100):
    catalog={c['code']:c for c in rows[SIIT_DOCUMENT]};blueprints=siit_blueprints();definitions={}
    for major,bp in blueprints.items():
        prefix='siit-'+major.lower();fixed,options,eligible=siit_code_sets(bp,catalog)
        approved=SIIT_APPROVED['majors'][major]
        assert (bp['total'],bp['major'],bp['free'])==(approved['total'],approved['major'],approved['free']),major
        free_codes=approved['freeElectiveCodes']
        assert set(free_codes)<=catalog.keys(),major
        eligible.update(free_codes)
        excluded_preparation=SIIT_APPROVED['degreeExcludedPreparationCodes']
        free_exclusions=sorted(set(ge_100+[c for c in SIIT_GE+SIIT_WELLBEING if re.fullmatch(r'[A-Z]+1\d{2}',c)]
                                   +excluded_preparation+approved.get('restrictedOutsideCourseCodes',[])))
        def credits(codes):return sum(catalog[c]['credits'] for c in codes)
        for key,th,en,target,codes in bp['blocks']:assert credits(codes.split())==target,(major,key,credits(codes.split()),target)
        base_groups=[g(prefix+'-ge','วิชาพื้นฐานทั่วไป','General basic courses',30),
                     g(prefix+'-ge-fixed','วิชาพื้นฐานทั่วไปบังคับ','Compulsory general basic courses',27,prefix+'-ge',SIIT_GE,priority=120),
                     g(prefix+'-ge-choice','สุขภาวะเลือกหนึ่งวิชา','One well-being alternative',3,prefix+'-ge',SIIT_WELLBEING,priority=100,isSelectablePool=True,
                       exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in SIIT_WELLBEING]),
                     g(prefix+'-major','วิชาเฉพาะ','Major/core courses',bp['major']),
                     g(prefix+'-free','วิชาเลือกเสรี','Free electives',bp['free'],cs=free_codes,priority=40,
                       allowManualOutsideCourses=True,excludeCourseCodes=free_exclusions)]
        base_requirements=[req(prefix+'-ge-fixed-required','วิชาพื้นฐานทั่วไปบังคับ','Compulsory general basic courses',SIIT_GE,prefix+'-ge-fixed'),
                           req(prefix+'-ge-choice-required','สุขภาวะเลือกหนึ่ง','Choose one well-being course',SIIT_WELLBEING,prefix+'-ge-choice',1)]
        for key,th,en,target,codes in bp['blocks']:
            base_groups.append(g(prefix+'-'+key,th,en,target,prefix+'-major',codes.split(),priority=120))
            base_requirements.append(req(prefix+'-'+key+'-required',th,en,codes.split(),prefix+'-'+key))
        focuses=[]
        if 'branches' in bp:
            group_id=prefix+'-branch';all_branch=sorted({c for b in bp['branches'] for c in b[3].split()})
            base_groups.append(g(group_id,'วิชาเฉพาะตามแขนง','Selected engineering branch',bp['branchCredits'],prefix+'-major',all_branch,priority=110,isSelectablePool=True,
                                 exclusiveCourseGroups=[{'nameTh':b[1],'nameEn':b[2],'courseCodes':b[3].split()} for b in bp['branches']]))
            common=sorted(set.intersection(*[set(b[3].split()) for b in bp['branches']]))
            base_requirements.append(req(prefix+'-branch-common-required','วิชาบังคับร่วมทั้งสองแขนง','Compulsory in both branches',common,group_id))
            for key,th,en,codes in bp['branches']:
                assert credits(codes.split())==bp['branchCredits'],(major,key,credits(codes.split()))
                focuses.append({'id':prefix+'-'+key,'kind':'track','nameTh':th,'nameEn':en,'replaceRequirementGroupIds':[group_id],
                                'requirementGroups':[g(group_id,th,en,bp['branchCredits'],prefix+'-major',codes.split(),priority=120)],
                                'requirements':[req(prefix+'-'+key+'-required',th,en,codes.split(),group_id)]})
        if 'optionCredits' in bp:
            group_id=prefix+'-options';base_groups.append(g(group_id,'วิชาเลือกตามตัวเลือกทั่วไป','General-option elective courses',bp['optionCredits'],prefix+'-major',sorted(options),priority=100,isSelectablePool=True))
            base_requirements.append(req(prefix+'-options-required','จำนวนวิชาเลือกตามตัวเลือก','Courses in the selected option',sorted(options),group_id,8 if major=='BA' else 4))
            for key,th,en,codes in bp['focus']:
                fixed_option=codes.split();remaining=bp['optionCredits']-credits(fixed_option)
                focus_groups=[g(group_id,th,en,bp['optionCredits'],prefix+'-major')];focus_requirements=[]
                if fixed_option:
                    focus_groups.append(g(group_id+'-fixed','วิชาบังคับตามตัวเลือก','Compulsory option courses',credits(fixed_option),group_id,fixed_option,priority=120))
                    focus_requirements.append(req(prefix+'-'+key+'-required',th,en,fixed_option,group_id+'-fixed'))
                if remaining:
                    pool=sorted(options-set(fixed_option));focus_groups.append(g(group_id+'-electives','วิชาเลือกเพิ่มเติม','Additional technical electives',remaining,group_id,pool,priority=100,isSelectablePool=True))
                    focus_requirements.append(req(prefix+'-'+key+'-electives-required','วิชาเลือกเพิ่มเติม','Additional technical electives',pool,group_id+'-electives',remaining//3))
                focuses.append({'id':prefix+'-'+key,'kind':'concentration','nameTh':th,'nameEn':en,'replaceRequirementGroupIds':[group_id],
                                'requirements':focus_requirements,'requirementGroups':focus_groups})
        paths=[]
        for key,th,en,codes,technical in bp['tracks']:
            route=codes.split();route_fixed=[c for c in fixed if c not in {v for t in bp['tracks'] for v in t[3].split()}]+route
            assert credits(route)+technical==bp['routeCredits'],(major,key,credits(route),technical)
            groups=deepcopy(base_groups);requirements=deepcopy(base_requirements)
            groups.append(g(prefix+'-route','วิชาบังคับตามแผน — '+th,'Compulsory study track — '+en,credits(route),prefix+'-major',route,priority=120))
            requirements.append(req(prefix+'-route-required','วิชาบังคับตามแผน','Compulsory courses in selected study track',route,prefix+'-route'))
            if technical:
                groups.append(g(prefix+'-technical','วิชาเลือกเทคนิค','Technical electives',technical,prefix+'-major',sorted(options),priority=100,isSelectablePool=True))
            assert sum(x['requiredCredits'] for x in groups if x.get('parentId')==prefix+'-major')==bp['major'],major
            paths.append({'id':prefix+'-'+key,'nameTh':th,'nameEn':en,'totalCredits':bp['total'],'sourceDocument':SIIT_DOCUMENT,'majorHeadings':[major],
                          'useExplicitRequirementGroupsOnly':True,'courseCategoryReview':{'requiredCourseCodes':route_fixed,'includeCourseCodes':sorted(eligible)},
                          'requirements':requirements,'requirementGroups':groups,'focusOptions':deepcopy(focuses)})
        extra={'BA':'BA options: Business Analytics five specified courses15+technical9; Supply Chain five15+technical9; Engineering Management seven21+technical3; Management Analytics technical24. The option list and the special-study track are independent. BAS356 is specified for Supply Chain although absent from the general technical-elective list; do not add it to that general pool.',
               'CE':'Civil technical electives6 use non-basic CES technical subjects in the current catalog; fixed major, seminar/project/training courses are kept in their own compulsory/track blocks. Eligibility of other or historical CES offerings requires program approval.',
               'ChE':'Chemical Engineering requires one of eight listed technical electives3. Exchange has CHS486/CHS4873 as alternatives, with CHS301/302/488 each1; the two exchange subjects cannot both replace that one slot.',
               'CPE':'Computer Engineering options: four specified AI subjects, four specified cloud/security subjects, or any four of the14 listed general-option subjects. A mixed option is allowed under the General Computer Engineering option.',
               'DE':'Digital Engineering options: four specified application-software subjects, four specified data-science subjects, or any four of the17 listed general-option subjects.',
               'EE':'Electrical Engineering requires one complete69-credit communication or power branch; do not combine partial branches. The branch choice and special-study track are independent.',
               'IE':'Industrial Engineering special-study/electives12: senior/exchange fixed6+technical6; extended IES40412 without extra technical minimum; startup9+technical3. Variable2/3-credit technical courses have no invented fixed course count. IES397 is restricted to non-IE students in the definition despite being retained as free in the comparison appendix; the app excludes it from own IE free credit pending clarification. The PLO appendix3 for GTS451/452 conflicts with the main-table6 used by the app.',
               'ME':'Mechanical Engineering requires one complete7-credit track. MES4011 is compulsory in every track; senior/exchange include MES303/4031each, with MES4044 or MES405/4062each; extended has MES4086. MES302 is expressly for non-ME students. The approved free heading, structure and study plan say6, but prose says9; the app follows6 pending an approved correction.'}[major]
        note=f'Approved2566 SIIT curriculum (university approval25April2566, PDFp3), corroborated by2026 SIIT catalog PDFpp{bp["page"]}–{bp["page"]+1}: {bp["total"]}=general basic30+major/core{bp["major"]}+free{bp["free"]}. GE nine fixed courses27 plus one of TU108/201/202/3013. Current EL105 applies to entry2025 onward; the approved base has LAS101, so earlier cohorts need their own source. Select the study track(default:senior project). '+extra+' Named free offerings come from the approved own free table. Free electives may be SIIT/TU courses but must not duplicate contents of courses used for graduation and exclude100-level GE. SCS140 is preparation outside degree totals; GTS401 serves the separate English condition after curriculum coursework. Grades/GPA, English proficiency, prerequisites, placement hours, exchange/startup approval, content equivalence and cohort/graduation conditions require separate confirmation.'
        definitions[major]={'totalCredits':bp['total'],'curriculumYear':'2566','useExplicitRequirementGroupsOnly':True,
                            'nonCreditCourseCodes':excluded_preparation,
                            'courseCategoryReview':{'requiredCourseCodes':fixed,'includeCourseCodes':sorted(eligible)},
                            'requirementGroups':deepcopy(paths[0]['requirementGroups']),'requirements':deepcopy(paths[0]['requirements']),
                            'pathways':paths,'focusOptions':focuses,'sourceNoteEn':note,
                            'sourceNoteTh':f'หลักสูตรอนุมัติ2566 สภามหาวิทยาลัย25เมษายน2566หน้า3 ตรวจร่วมคู่มือSIIT2026 หน้า{bp["page"]}–{bp["page"]+1} รวม{bp["total"]}=พื้นฐานทั่วไป30+เฉพาะ{bp["major"]}+เสรี{bp["free"]} GEบังคับ9วิชา27และเลือกTU108/201/202/301หนึ่งวิชา3 EL105ใช้รุ่นเข้า2025ขึ้นไป ฉบับอนุมัติเดิมใช้LAS101 รุ่นเก่าต้องตรวจฉบับตน เลือกแผนโครงงาน/แลกเปลี่ยน/ฝึกงานและStartupตามสาขา ห้ามผสมแผน เพิ่มรายวิชาเสรีที่ระบุในฉบับอนุมัติ เสรีห้ามGE100และเนื้อหาซ้ำ SCS140เป็นปรับพื้นฐานไม่นับรวมหน่วยกิต GTS401เป็นเงื่อนไขภาษาแยกหลังเรียนครบหลักสูตร MES302จำกัดสำหรับนักศึกษานอกME ส่วนIES397ขัดแย้งระหว่างคำอธิบายสำหรับนักศึกษานอกIEกับภาคผนวกวิชาเสรี จึงต้องยืนยันก่อนนับในIE โครงสร้างMEระบุเสรี6แต่ข้อความระบุ9 และภาคผนวกIEระบุGTS451/452สามหน่วยกิตต่างจากตารางหลักหกหน่วยกิต ต้องตรวจเกรดGPA ภาษา วิชาก่อน ชั่วโมงฝึก การอนุมัติและเงื่อนไขรุ่นแยก'}
    ids={'siit-72f2e95c2b13':'ChE','siit-f47cd9c7b969':'CE','siit-4048d5c8b6a8':'CPE','siit-b23359fd2c61':'DE','siit-acc4777501c3':'EE',
         'siit-93010d92a93f':'IE','siit-79036303924f':'ME','siit-daa2a7f53b9b':'BA','siit-2d7e9bf27b2f':'BA'}
    result={id:deepcopy(definitions[major]) for id,major in ids.items()}
    for id,majors,old_ids in [('siit-ad5435d6e9c3',['CPE','DE'],['siit-computer-engineering','siit-digital-engineering']),
                              ('siit-0e08648eed5a',['CE','EE','ChE','ME','IE'],['siit-general-civil','siit-general-electrical','siit-general-chemical','siit-general-mechanical','siit-general-industrial-logistics'])]:
        paths=[]
        for major,old_id in zip(majors,old_ids):
            for i,path in enumerate(deepcopy(definitions[major]['pathways'])):
                path['id']=old_id if i==0 else old_id+'-'+path['id'].split('-',2)[-1]
                path['nameTh']=major+' — '+path['nameTh'];path['nameEn']=major+' — '+path['nameEn'];path['sourceNoteEn']=definitions[major]['sourceNoteEn']
                paths.append(path)
        universal=set.intersection(*[set(definitions[m]['courseCategoryReview']['requiredCourseCodes']) for m in majors])
        result[id]={'totalCredits':136 if id=='siit-ad5435d6e9c3' else None,'curriculumYear':'2566','requirements':[],'requirementGroups':[],
                    'nonCreditCourseCodes':SIIT_APPROVED['degreeExcludedPreparationCodes'],
                    'useExplicitRequirementGroupsOnly':True,'courseCategoryReview':{'requiredCourseCodes':sorted(universal)},'pathways':paths,
                    'sourceNoteEn':'Approved2566 SIIT curricula and2026 SIIT catalog: combined inventory entry. Select the exact major and study track; original default-major pathway ids are preserved. Each route uses its own structure, fixed courses, named options and free offerings. Free electives excludeGE100 and duplicate contents. SCS140/GTS401 preparation does not fill degree slots. Current EL105 is for entry2025 onward; the approved base has LAS101. No single total is invented for the five-major entry. Cohort, grades, English, prerequisites, placements, content equivalence and documented source conflicts need separate confirmation.',
                    'sourceNoteTh':'รายการรวมSIITใช้หลักสูตรอนุมัติ2566ร่วมคู่มือ2026 เลือกสาขาและแผนให้ตรง เก็บรหัสเส้นทางสาขาเดิม แต่ละแผนมีโครงสร้าง บังคับ ตัวเลือกและเสรีของตน เสรีห้ามGE100และเนื้อหาซ้ำ SCS140/GTS401เป็นปรับพื้นฐานไม่นับในช่องวิชาปริญญา EL105ใช้รุ่นเข้า2025ขึ้นไป ฉบับเดิมใช้LAS101 ไม่กำหนดยอดเดียวให้รายการวิศวกรรม5สาขา ต้องตรวจรุ่น ภาษา เกรด วิชาก่อน ฝึกงาน เนื้อหาซ้ำและข้อขัดแย้งในเอกสารแยก'}
    return result

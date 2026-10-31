"""TEP/TEPE: source-specific TU lists, partner blocks and separate study plans."""
from copy import deepcopy
from itertools import combinations

TEP_GE='CIS106 EL105 LAS101 SC123 CN101 TU143 EL295 DE101 TU100'.split()
TEPE_PARTNER_GE=[c for c in TEP_GE if c!='DE101']
TEP_SCIENCE='SC173 SC133 SC134 SC185 MA111 MA112 MA214'.split()
TEP_ENGINEERING='TSE100 TSE101 ME100 IE121'.split()


def tep_blueprints():
    return {
      'tep-chemical':{'name':'TEP Chemical Engineering','doc':'Engineering/TEP-Chemical-Engineering-Curriculum-2025.pdf','form':'TEP-Chemical','total':144,'partner':45,
        'major':'CHE200 CHE203 CHE205 CHE213 CHE233 CHE270 CHE280 CHE284 CHE285 CHE311 CHE334 CE202 IE261 TSE200 LE207'},
      'tep-civil':{'name':'TEP Civil Engineering','doc':'Engineering/TEP-Civil-Engineering-Curriculum-2023.pdf','form':'TEP-Civil','total':143,'partner':48,
        'major':'CE202 CE211 CE212 CE213 CE221 CE223 CE231 CE232 CE251 CE271 CE272 CE351 CE352 CE383 TSE200 IE261'},
      'tep-electrical':{'name':'TEP Electrical Engineering','doc':'Engineering/TEP-Electrical-Engineering-Curriculum-2025.pdf','form':'TEP-Electrical','total':146,'partner':48,
        'major':'LE203 LE210 LE211 LE220 LE240 LE241 LE242 LE260 CE202 TSE200 EI211 SF211 CN200 CN361'},
      'tep-mechanical':{'name':'TEP Mechanical Engineering','doc':'Engineering/TEP-Mechanical-Engineering-Curriculum-2023.pdf','form':'TEP-Mechanical','total':148,'partner':48,
        'major':'ME200 ME210 ME220 ME230 ME240 ME310 ME322 CE202 EI201 LE207 LE203 IE250 IE252 IE261 TSE200'},
      'tepe-chemical-management':{'name':'TEPE Chemical Engineering and Management','doc':'Engineering/TEPE-Chemical-Engineering-Management-2025.pdf','form':'TEPE-Chemical-Management','total':150,'partner':20,
        'major':'CHE200 CHE203 CHE205 CHE213 CHE233 CHE270 CHE280 CHE284 CHE285 CHE311 CHE314 CHE315 CHE320 CHE323 CHE334 CHE335 CHE372 CHE373 CHE375 CHE381 CHE382 CHE461 CHE474 CHE482 CE202 IE261 LE207 DE321 DE324 IE406 TSE200 CHE480',
        'partnerRemove':'CHE375 CHE461 CHE474 CHE482 CHE480','project':'TSE405 TSE406','options':'CHE406 CHE407','internship':'TSE423'},
      'tepe-civil-real-estate':{'name':'TEPE Civil Engineering and Real Estate Development','doc':'Engineering/TEPE-Civil-Real-Estate-Development-2023.pdf','form':'TEPE-Civil-Real-Estate','total':151,'partner':18,
        'major':'CE202 CE211 CE212 CE213 CE221 CE223 CE231 CE232 CE251 CE271 CE272 CE321 CE331 CE332 CE341 CE351 CE352 CE353 CE361 CE371 CE372 CE383 TSE390 CE444 CE445 TSE480 RD103 RD151 RD252 RD281 IE261 DE321 TSE200',
        'partnerRemove':'CE372 CE445 TSE480 DE321','project':'TSE403 TSE404','options':'CE437 CE438 CE544','internship':'TSE422'},
      'tepe-electrical-data':{'name':'TEPE Electrical and Data Engineering','doc':'Engineering/TEPE-Electrical-Data-Engineering-2023.pdf','form':'TEPE-Electrical-Data','total':150,'partner':18,
        'major':'LE203 LE210 LE211 LE220 LE240 LE241 LE242 TSE300 LE314 LE324 LE326 CE202 DE321 IE406 TSE200 SF211 SF231 EI211 EI310 EI412 EI446 CN200 CN230 CN240 CN330 CN340 CN361 CN391 CN392',
        'partnerRemove':'DE321 IE406 EI446','project':'TSE401 TSE402','options':'LE411 LE412 LE413','referenceOptions':'LE408 LE409','internship':'TSE421'},
      'tepe-mechanical-industrial-management':{'name':'TEPE Mechanical Engineering and Industrial Management','doc':'Engineering/TEPE-Mechanical-Industrial-Management-Current-Official-Curriculum.pdf','form':'TEPE-Mechanical-Industrial-Management','total':150,'partner':14,
        'major':'ME200 ME210 ME220 ME230 ME240 ME300 ME310 ME320 ME321 ME322 ME330 ME331 ME351 ME391 TSE380 ME400 ME430 CE202 EI320 EI201 LE203 LE207 IE250 IE252 IE261 IE304 IE310 IE314 IE362 TSE200 TSE480',
        'partnerRemove':'ME400 ME430 TSE480','project':'TSE407 TSE408','options':'ME484 ME485 ME486','internship':'TSE424'},
    }


def build_tep_tepe_requirements(rows,g,req):
    paths=[]
    for id,bp in tep_blueprints().items():
        catalog={c['code']:c for c in rows[bp['doc']]}
        is_tepe=id.startswith('tepe-');major=bp['major'].split();ge=TEP_GE+(['AP168'] if is_tepe else [])
        def credits(cs):return sum(catalog[c]['credits'] for c in cs)
        assert credits(TEP_SCIENCE)==17 and credits(TEP_ENGINEERING)==7
        assert credits(major)==({'tep-chemical':39,'tep-civil':35,'tep-electrical':38,'tep-mechanical':40}.get(id,82 if id=='tepe-civil-real-estate' else 81)),(id,credits(major))
        variants=[('research','4ปี มธ. — โครงงาน','4years at TU — research project')] if is_tepe else [('twinning','สองสถาบัน','Twinning program')]
        if is_tepe:variants += [('exchange','4ปี มธ. — แลกเปลี่ยน','4years at TU — exchange track'),('internship','4ปี มธ. — ฝึกงานระยะยาว','4years at TU — long internship'),('partner','3ปี มธ. +1ปีคู่สัญญา','3years TU +1year partner')]
        for key,th,en in variants:
            partner=is_tepe and key=='partner';route_major=[c for c in major if c not in bp.get('partnerRemove','').split()] if partner else major
            route_ge=TEPE_PARTNER_GE if partner else ge;fixed=route_ge+TEP_SCIENCE+TEP_ENGINEERING+route_major
            prefix=id;special=bp['total']-30-6
            groups=[g(prefix+'-ge','วิชาศึกษาทั่วไป','General courses',30),
                    g(prefix+'-ge-tu','วิชาศึกษาทั่วไปที่มธ.','General courses at TU',24 if partner else 30 if is_tepe else 27,prefix+'-ge',route_ge,priority=120),
                    g(prefix+'-specialized','วิชาเฉพาะ','Engineering major courses',special),
                    g(prefix+'-science','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundations',17,prefix+'-specialized',TEP_SCIENCE,priority=120),
                    g(prefix+'-engineering','พื้นฐานวิศวกรรม','Basic engineering',7,prefix+'-specialized',TEP_ENGINEERING,priority=120),
                    g(prefix+'-major','วิชาบังคับเฉพาะ','Compulsory major courses',credits(route_major),prefix+'-specialized',route_major,priority=120)]
            requirements=[req(prefix+'-'+k+'-required','วิชาบังคับตามโครงสร้าง','Compulsory courses as specified',cs,prefix+'-'+k)
                          for k,cs in [('ge-tu',route_ge),('science',TEP_SCIENCE),('engineering',TEP_ENGINEERING),('major',route_major)]]
            if not is_tepe or partner:
                groups += [g(prefix+'-partner-ge','ศึกษาทั่วไปที่มหาวิทยาลัยคู่สัญญา','Approved partner GE credits',6 if partner else 3,prefix+'-ge',allowManualOutsideCourses=True),
                           g(prefix+'-partner-major','วิชาเฉพาะที่มหาวิทยาลัยคู่สัญญา','Approved partner major credits',bp['partner'],prefix+'-specialized',allowManualOutsideCourses=True),
                           g(prefix+'-free','วิชาเลือกเสรีตามการอนุมัติ','Approved free electives',6,allowManualOutsideCourses=True)]
            else:
                groups.append(g(prefix+'-route','วิชาเลือกตามแผน','Selected engineering study track',9,prefix+'-specialized'))
                if key=='research':
                    project=bp['project'].split();options=bp['options'].split();fixed+=project
                    groups += [g(prefix+'-project','โครงงานวิศวกรรม1และ2','Engineering projects I and II',3,prefix+'-route',project,priority=120),
                               g(prefix+'-options','เอกเลือกอย่างน้อย6หน่วยกิต','At least6 technical-elective credits',6,prefix+'-route',options,priority=100,isSelectablePool=True,
                                 exclusiveCourseGroups=[{'nameTh':' / '.join(cs),'nameEn':' / '.join(cs),'courseCodes':list(cs)} for cs in combinations(options,2)])]
                    requirements += [req(prefix+'-project-required','โครงงานวิศวกรรม1และ2','Both engineering projects',project,prefix+'-project'),
                                     req(prefix+'-options-required','เอกเลือกอย่างน้อย2วิชา','At least two technical electives',options,prefix+'-options',2)]
                else:
                    cs='TSE411 TSE412 TSE413'.split() if key=='exchange' else [bp['internship']];fixed+=cs
                    groups.append(g(prefix+'-route-fixed','วิชาบังคับตามแผน','Compulsory selected-track courses',9,prefix+'-route',cs,priority=120))
                    requirements.append(req(prefix+'-route-required','วิชาบังคับตามแผน','Compulsory selected-track courses',cs,prefix+'-route-fixed'))
                groups.append(g(prefix+'-free','วิชาเลือกเสรี (รหัสสูงกว่าระดับ200)','Free electives (codes above200level)',6,excludeCourseLevels=[0,100,200]))
            assert sum(x['requiredCredits'] for x in groups if x.get('parentId')==prefix+'-specialized')==special,(id,key,special)
            eligible=set(route_ge+TEP_SCIENCE+TEP_ENGINEERING+route_major)
            if is_tepe and key=='research':eligible.update(bp['project'].split()+bp['options'].split()+bp.get('referenceOptions','').split())
            elif is_tepe and not partner:eligible.update('TSE411 TSE412 TSE413'.split() if key=='exchange' else [bp['internship']])
            note='Sources: own current curriculum PDF and the official cohort66–70 BE2566 course structure form. TSE1000 is a compulsory zero-credit course; TSE4800, where listed, also remains compulsory. Credits count once. '
            if is_tepe:
                note+='Four-year TU plan:GE30+foundations24+compulsory'+str(credits(major))+'+one complete9-credit research/exchange/long-internship route+free6. Research requires both projects1+2 and two3-credit electives; exchange requires TSE411/412/4133each; long internship9requires at least480hours. The free-elective source says codes must be higher than200level; the report applies that wording literally and the acceptance of2xx courses requires confirmation. The3+1partner plan has TU GE24+partner GE6, its own reduced compulsory list and converted partner major/free blocks. Partner equivalences, free-elective provider split, grades, prerequisites, hours, language and approval/cohort conditions require separate confirmation. '
            else:
                note+='The TU-side fixed list is complete for the form; partner GE3, converted major credits'+str(bp['partner'])+' and free6 require approved partner evidence/manual assignment. Foreign course mentions are not automatically treated as TU credits or a complete partner curriculum. The full PDF free paragraph assigns electives to partner universities, while its summary table allocates them to TU; provider allocation needs confirmation. Partner conversion/degree/honours, prerequisites, grades, language and cohort conditions remain separate. '
            if id=='tep-chemical':note+='The form headings say chemical28/total40 but its coded rows sum27/39; the full PDF also gives39. Its major109 heading conflicts with24+39+45=108 and144total; the report uses the explicit course rows and144total, retaining the heading conflict. '
            if id=='tepe-chemical-management':note+='Current faculty full PDF is linked as2568 and specifies150; old Registrar2566 specifies149 and does not include CHE4801. Do not apply the new list to the old cohort without amendment evidence. Corrected CHE382 to1 and TSE423 to9. The form prints TSE382 for the partner internship; own descriptions identify CHE382. The form partner headings71/19 disagree with its70 coded compulsory credits and the full PDF70/20; retained70+20. Chemical/nonchemical subheadings redistribute CHE480 inconsistently; the combined compulsory total81 is unambiguous. '
            if id=='tepe-electrical-data':note+='Corrected published total150(from app155), TSE3001 and TSE4219. Research form lists LE411/412/413, while the full PDF lists LE408/409; default research matching uses the cohort form and keeps the two PDF codes as reference rows. Names for LE411/412/413 are unavailable in these sources and are not invented; faculty confirmation is required. '
            if id=='tepe-civil-real-estate':note+='Corrected TSE3901/TSE4229 and restored CE437/438/544. The form major113 heading is inconsistent with24+82+9=115 and151total; use115. Partner free heading6 conflicts with a full-PDF sentence saying3; require confirmation. '
            if id=='tepe-mechanical-industrial-management':note+='Replaced the tentative webpage with the current official full PDF and form; corrected TSE3801/TSE4249 and restored ME484/485/486. The form labels a compulsory zero-credit seminar TSE407, duplicating the one-credit project; the own full PDF and Registrar identify that seminar as TSE4800. The full PDF technical-elective sentence says3 but two3-credit courses, the9-credit route and the structure form require6. '
            path={'id':id if key in ['research','twinning'] else id+'-'+key,'nameTh':bp['name']+' — '+th,'nameEn':bp['name']+' — '+en,
                  'sourceDocument':bp['doc'],'totalCredits':bp['total'],'useExplicitRequirementGroupsOnly':True,
                  'courseCategoryReview':{'requiredCourseCodes':fixed,'includeCourseCodes':sorted(eligible)},'requirementGroups':groups,'requirements':requirements,
                  'sourceNoteEn':note,'sourceNoteTh':'ตรวจรายวิชากับPDFของสาขาและใบกระจายโครงสร้างรุ่น66–70 แยกแผนโครงงาน/แลกเปลี่ยน/ฝึกงาน9และ3+1 รักษาวิชาบังคับ0หน่วยกิต แก้ฝึกงาน9และฝึกสั้น1 ไม่ผสมแผน นับเครดิตครั้งเดียว ส่วนมหาวิทยาลัยคู่สัญญาต้องมีอนุมัติเทียบเครดิตและจัดกลุ่มด้วยตนเอง มีความขัดแย้งในหัวข้อ/รหัสและเงื่อนไขการใช้กับรุ่นตามบันทึกอังกฤษ ไม่รับรองจบจากยอดหน่วยกิตเพียงอย่างเดียว'}
            paths.append(path)
    result={}
    for program_id in ['engineering-e2e29bf7a3ce','engineering-ca19417900f5','engineering-7d9cfbfd4d07']:
        own=[p for p in paths if p['id'].startswith('tep-')] if program_id=='engineering-ca19417900f5' else paths
        result[program_id]={'totalCredits':None,'curriculumYear':None,'requirements':[],'requirementGroups':[],'useExplicitRequirementGroupsOnly':True,'pathways':deepcopy(own),
                           'sourceNoteEn':'Select the exact TEP/TEPE major and study plan. Own current faculty curricula and cohort66–70 structure forms reviewed; each pathway has its own total and compulsory list. There is no single total or single curriculum year for this collection. Some current PDFs and2566 forms/Registrar entries differ; see selected-path evidence notes. Partner curricula/transfer rules, source contradictions and conditional graduation requirements remain unresolved.',
                           'sourceNoteTh':'เลือกรายวิชาและแผนTEP/TEPEให้ตรง ตรวจPDFคณะปัจจุบันและใบกระจายโครงสร้างรุ่น66–70 แต่ละเส้นทางมียอดและวิชาบังคับของตน รายการรวมไม่มีหน่วยกิตหรือปีหลักสูตรเดียว PDFปัจจุบันบางฉบับต่างจากแบบ2566/ทะเบียน ต้องตรวจบันทึกเส้นทาง หลักสูตรคู่สัญญา การเทียบโอน ความขัดแย้งเอกสารและเงื่อนไขจบยังไม่ยืนยันครบ'}
    return result

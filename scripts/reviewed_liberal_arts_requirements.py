"""Own BA2566 rules checked against the faculty's major distribution forms."""
import json
from itertools import combinations


def build_liberal_arts_requirements(root, rows, g, req, ge_100):
    source=json.loads((root/'scripts/curriculum-liberal-arts-reviewed-structures.json').read_text(encoding='utf-8'))
    doc=source['sourceDocument']
    catalog={c['code']:c for c in rows[doc]}
    core=source['coreCourseCodes']
    ge_rows=source['generalEducationCourses']
    ge_codes=sorted({c['code'] for c in ge_rows})
    forbidden_ge=sorted(set(ge_100)|{c for c in ge_codes if len(c)>=5 and c[-3]=='1'})
    out={}

    def level_codes(codes,level):
        return [c for c in codes if c[-3:].isdigit() and int(c[-3:])//100*100==int(level)]

    for m in source['majors']:
        key=m['key'];prefix='arts-'+key
        fixed=m['fixedCourseCodes'];excluded=m['excludedCourseCodes']
        chosen={c for ch in m['choices'] for c in ch['courseCodes']}
        own=[c for c,r in catalog.items() if r.get('majorHeading')==m['nameTh']]
        # These are outside-student offerings or GE/foundation rows, rather
        # than options within the student's 63-credit major.
        not_options=set(fixed+excluded+m['geFixedCourseCodes']+['FR070','GR111','GR112','JP111','JP112','SP295','SP296'])
        options=sorted(set(own)-not_options-chosen)
        if key in ['history','philosophy','english-literature','spanish','french']:
            options=sorted(set(options)|chosen)
        assert set(fixed)<=catalog.keys(),key
        assert sum(catalog[c]['credits'] for c in fixed)==m['fixedCredits'],key
        assert m['fixedCredits']+sum(ch['credits'] for ch in m['choices'])+m['optionCredits']+(12 if key=='linguistics' else 0)==63,key

        def build_route(ge_fixed,ge_excluded=None):
            ge_excluded=ge_excluded or []
            ge_pool=sorted((set(ge_codes)|set(ge_fixed))-set(ge_excluded))
            groups=[
                g(prefix+'-ge','วิชาศึกษาทั่วไปครบ5หมวด','General education across all five categories',30,
                  cs=ge_pool,priority=40,isSelectablePool=True,allowManualOutsideCourses=True,excludeCourseCodes=ge_excluded),
                g(prefix+'-specialized','วิชาเฉพาะ','Specialized courses',84),
                g(prefix+'-core','วิชาแกนร่วมบังคับ','Compulsory common core',21,prefix+'-specialized',core,priority=130),
                g(prefix+'-major','วิชาเอก','Major courses',63,prefix+'-specialized'),
                g(prefix+'-fixed','วิชาเอกบังคับ','Compulsory major courses',m['fixedCredits'],prefix+'-major',fixed,priority=130),
                g(prefix+'-options','วิชาเลือกในสาขา','Major electives',m['optionCredits'],prefix+'-major',options,
                  priority=90,isSelectablePool=True,excludeCourseCodes=excluded+['SP295','SP296']),
                g(prefix+'-minor','วิชาโทหรือวิชาเลือกไม่เกิน4คณะ','Selected minor or electives from at most four faculties',18,
                  excludeCourseCodes=forbidden_ge+excluded),
                g(prefix+'-free','วิชาเลือกเสรี','Free electives',6,
                  cs=['JP111','JP112'] if key=='japanese' else None,
                  excludeCourseCodes=forbidden_ge+excluded,priority=130 if key=='japanese' else 20),
            ]
            requirements=[
                req(prefix+'-core-required','วิชาแกนบังคับ7วิชา','Seven compulsory common-core courses',core,prefix+'-core'),
                req(prefix+'-major-required','วิชาเอกบังคับตามโครงสร้าง','Compulsory major courses as specified',fixed,prefix+'-fixed'),
                req(prefix+'-ge-fixed','ศึกษาทั่วไปบังคับตามแผนภาษา','Compulsory GE for the selected language route',ge_fixed,prefix+'-ge'),
            ]
            for number,th,en in [(1,'ความเท่าทันโลกและสังคม','World and society'),(2,'สุนทรียะและทักษะการสื่อสาร','Aesthetics and communication'),
                                  (3,'คณิตศาสตร์ วิทยาศาสตร์และเทคโนโลยี','Mathematics, science and technology'),
                                  (4,'สุขภาวะและทักษะแห่งอนาคต','Well-being and future skills'),(5,'บริการสังคมและการเรียนรู้จากการปฏิบัติ','Service and experiential learning')]:
                pool=sorted({c['code'] for c in ge_rows if (c.get('groupTh') or '').startswith(f'1.{number}')}-set(ge_excluded))
                if number==2:pool=sorted(set(pool)|set(ge_fixed))
                requirements.append(req(prefix+f'-ge-category-{number}',th+'อย่างน้อย1วิชา',en+' (at least one course)',pool,prefix+'-ge',1))
            for ch in m['choices']:
                gid=prefix+'-'+ch['key']
                kw={}
                if ch['count']<=2 and len(ch['courseCodes'])<=5:
                    kw['exclusiveCourseGroups']=[{'nameTh':' / '.join(cs),'nameEn':' / '.join(cs),'courseCodes':list(cs)}
                                                 for cs in combinations(ch['courseCodes'],ch['count'])]
                groups.append(g(gid,'วิชาบังคับเลือก: '+str(ch['count'])+'วิชา','Designated choices: '+str(ch['count'])+' courses',
                                ch['credits'],prefix+'-major',ch['courseCodes'],priority=110,isSelectablePool=True,**kw))
                requirements.append(req(gid+'-required','เลือกให้ครบตามจำนวนรายวิชา','Required number of designated choices',ch['courseCodes'],gid,ch['count']))
                for level,count in ch.get('levelMinimums',{}).items():
                    requirements.append(req(gid+'-level-'+level,'รหัสระดับ'+level+'อย่างน้อย'+str(count)+'วิชา',
                                            level+'-level choices (at least '+str(count)+')',level_codes(ch['courseCodes'],level),gid,count))
            for level,count in m.get('levelMinimums',{}).items():
                requirements.append(req(prefix+'-options-level-'+level,'วิชาเลือกรหัสระดับ'+level+'อย่างน้อย'+str(count)+'วิชา',
                                        level+'-level major electives (at least '+str(count)+')',level_codes(options,level),prefix+'-options',count))
            if key=='linguistics':
                groups.append(g(prefix+'-foreign','ภาษาต่างประเทศภาษาเดียว4วิชา','Four courses in one foreign language',12,
                                prefix+'-major',requiredCourses=4,excludeCourseCodes=forbidden_ge+core))
            if key=='japanese':
                requirements.append(req(prefix+'-foundation','พื้นฐานญี่ปุ่นหรือACCที่ได้รับอนุมัติ','Japanese foundations or approved ACC',
                                        ['JP111','JP112'],prefix+'-free'))
            required=core+fixed+ge_fixed+(['JP111','JP112'] if key=='japanese' else [])
            return {'totalCredits':138,'curriculumYear':'2566','sourceDocument':doc,
                    'sharedCourseCodes':sorted(set(ge_codes)&catalog.keys()),
                    'courseCategoryReview':{'requiredCourseCodes':required,'excludeCourseCodes':excluded},
                    'nonCreditCourseCodes':excluded,'useExplicitRequirementGroupsOnly':True,
                    'requirementGroups':groups,'requirements':requirements}

        default_ge=m['geFixedCourseCodes']+(['GR111','GR112'] if key=='german' else [])
        definition=build_route(default_ge,['FR070'] if key=='french' else [])
        if key=='french':
            definition['pathways']=[
                build_route(m['geFixedCourseCodes'],['FR070'])|{'id':'arts-french-background','nameTh':'มีพื้นภาษาฝรั่งเศส','nameEn':'French background'},
                build_route(m['geFixedCourseCodes']+['FR070'])|{'id':'arts-french-beginner','nameTh':'ไม่มีพื้นภาษาฝรั่งเศส','nameEn':'No French background'},
            ]
        if key=='german':
            definition['pathways']=[
                build_route(default_ge)|{'id':'arts-german-standard','nameTh':'ศึกษาพื้นฐานGR111และGR112','nameEn':'Take GR111 and GR112'},
                build_route(m['geFixedCourseCodes']+['GR112'],['GR111'])|{'id':'arts-german-waive-gr111','nameTh':'ได้รับยกเว้นGR111และเรียนทดแทน','nameEn':'GR111 waived with replacement credits'},
                build_route(m['geFixedCourseCodes'],['GR111','GR112'])|{'id':'arts-german-waive-both','nameTh':'ได้รับยกเว้นGR111/112และเรียนทดแทน','nameEn':'Both foundations waived with replacement credits'},
            ]
        if key=='linguistics':
            definition['focusOptions']=[{
                'id':'arts-linguistics-english','nameTh':'ภาษาต่างประเทศที่เลือก: ภาษาอังกฤษ','nameEn':'Selected foreign language: English','kind':'track',
                'replaceRequirementGroupIds':[prefix+'-foreign'],
                'requirementGroups':[g(prefix+'-foreign','ภาษาอังกฤษ4วิชาในสาขาหรือสถาบันภาษา','Four English courses from the English department or Language Institute',12,
                                       prefix+'-major',coursePrefixes=['EG','EL'],requiredCourses=4,
                                       excludeCourseCodes=forbidden_ge+core,isSelectablePool=True)],
                'sourceNoteEn':'Own PDFp57 explicitly permits EG and/or EL for the same English-language choice. Four courses12 exclude GE100 and common-core EG211/214/221. Confirm approved course equivalence and prerequisites.',
            }]
        note='Own BA2566 and official major distribution form:138=GE30+specialized84(common core21+major63)+minor/electives18+free6. '+str(len(fixed))+' fixed major courses total'+str(m['fixedCredits'])+'; major electives'+str(m['optionCredits'])+'. GE requires EL105 and all five categories, with the selected major language foundations where specified. GE option identities/categories use exact-program Registrar2566 Library and Information Science197-row GE table as supporting evidence for the common BA rule. An unused designated choice may need manual reassignment to an eligible elective pool; credits count once. Minor18 requires a complete selected minor, or a15-credit minor plus3 supplementary credits; the alternative elective route permits at most four faculties. GE100 cannot count toward minor/free. Faculty count, all selected-minor rules, grades/GPA, placement, prerequisites, ACC, source amendments and other graduation conditions are not fully evaluated.'
        details={
            'library':' At least two400-level courses6 are required among the nine electives27.',
            'history':' Designated choices: two of HS240/241/242 and one of HS310/311. Electives42 require at least three courses9 at each200/300/400 level. Current PDF adds HS298; the form omits it.',
            'philosophy':' Choose four of11 designated courses12, then eight electives24; unused designated courses are eligible electives. PH200/201/401 require at least C.',
            'linguistics':' Major63=fixed18+electives33(at least two400-level courses6)+one foreign language12/four courses. The default foreign-language block needs manual confirmation of a single language; English has a source-backed EG/EL focus. Core English and GE100 language courses are excluded. Current PDF adds LG471 absent from the form.',
            'english-literature':' Designated choices15=one period course3+two theme courses6+two practical courses6. The separate elective15 block requires at least two400-level courses6; a400-level designated course cannot count again there.',
            'spanish':' Spanish choices6 and content choices12 are separate pools; content requires at least one300-level and one400-level course. SP395/495 and unused designated choices are eligible electives12. SP205/206 are forbidden for Spanish majors; SP295/296 may count only in minor/free, not major electives. GE SP171/172 and SP201/202/211 require at least C.',
            'french':' Initial view follows the French-background form: GE includes FR171/172. Students without French background additionally require FR070 within GE30; select that route. Choose FR380 or FR470; an unused alternative may be a major/free elective. Electives21 require at least three400-level courses9. FR205/206/225 are outside-student offerings.',
            'german':' Initial view requires GR111/112 in GE6, restored from own definitions and the German form. Placement can waive GR111 or both, but replacement bachelor credits are still required; select the approved route and place replacement courses manually. GR115/155 are explicitly eligible major electives despite their100-level numbers.',
            'russian':' GE requires EL105 plus RS171/172. Twelve fixed major courses36 and nine elective courses27 are separate; compulsory-major average must be at least2.00.',
            'chinese':' Four1.5-credit foundation rows are included in the14-course fixed36 total. Choose one of CH461/491/492 for3; electives24 require at least two400-level courses6. The current PDF adds CH461 and CH378 absent from the form; amendment/cohort applicability remains to be confirmed.',
            'japanese':' The15 fixed major courses45 exclude JP111/112. Own PDFp80 requires both foundations, taken or awarded approved ACC, in free electives6. The form says or while the full curriculum says both; retained the full curriculum rule and record the wording conflict. JP211 placement credit requires the prescribed JLPT/ACC approval and deadline.',
        }
        note=note.replace('GE100 cannot count toward minor/free.', 'GE100 cannot count toward the alternative elective route or free credits. A selected minor follows its own complete structure.')
        definition['sourceNoteEn']=note+details[key]+' Own minor/preparation tables pp86–101 and German preparation definitions restore 71 named 3-credit choices. ASEAN/Korean AS100 preparation belongs to GE, not minor credits. The Korean minor addition is dated22April2568; its cohort applicability and every selected minor structure still need confirmation.'
        definition['sourceNoteTh']='ตรวจหลักสูตรศิลปศาสตรบัณฑิต2566กับใบกระจายโครงสร้างของเอก รวม138: GE30 เฉพาะ84(แกนร่วม21 เอก63) โท/เลือก18 เสรี6 เอกบังคับ'+str(m['fixedCredits'])+'และเอกเลือก'+str(m['optionCredits'])+' ต้องครบGE5หมวดและวิชาภาษาตามแผน เอก'+m['nameTh']+'ต้องตรวจจำนวนวิชาเลือกรายกลุ่มและระดับรหัสตามรายการ วิชาโทต้องครบโครงสร้างหรือโท15บวกเพิ่ม3 ทางเลือกวิชาเลือกไม่เกิน4คณะ ห้ามGE100ในทางเลือกวิชาเลือกและเสรี ส่วนวิชาโทต้องตรวจโครงสร้างของโทที่เลือก คืนรายการวิชาโทและภาษาเตรียมพื้นฐาน71วิชา ภาษาAS100เตรียมพื้นฐานอาเซียน/เกาหลีนับในGEไม่ใช่หน่วยกิตโท โทเกาหลีเพิ่มวันที่22เมษายน2568ยังต้องยืนยันรุ่นที่ใช้ ย้ายบังคับเลือกส่วนเกินเข้ากลุ่มที่อนุญาตด้วยตนเองและนับครั้งเดียว ต้องยืนยันรุ่น ประกาศแก้ไข เกรดGPA การจัดระดับภาษา ACC วิชาก่อนและเงื่อนไขจบเพิ่มเติม รายละเอียดข้อแตกต่างแหล่งข้อมูลบันทึกในรายงานตรวจสอบ'
        for path in definition.get('pathways',[]):
            path['sourceNoteEn']=definition['sourceNoteEn'];path['sourceNoteTh']=definition['sourceNoteTh']
        out[m['programId']]=definition
    return out

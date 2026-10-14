"""Own source tables for five Engineering degrees and Landscape Architecture."""
import json
from itertools import combinations


def build_engineering_landscape_requirements(root, rows, g, req, ge_pool, ge_100):
    source=json.loads((root/'scripts/curriculum-engineering-landscape-reviewed-structures.json').read_text(encoding='utf-8'))
    out={}
    ge_option_codes=sorted({c['code'] for c in ge_pool}) if ge_pool and isinstance(ge_pool[0],dict) else sorted(set(ge_pool))

    def choose(gid,th,en,credits,parent,codes,count=None):
        kw={}
        if count is not None:
            kw['requiredCourses']=count
            if len(codes)<=6:
                kw['exclusiveCourseGroups']=[{'nameTh':' / '.join(cs),'nameEn':' / '.join(cs),'courseCodes':list(cs)} for cs in combinations(codes,count)]
        return g(gid,th,en,credits,parent,codes,isSelectablePool=True,priority=100,**kw)

    for m in source['engineering']:
        doc=m['sourceDocument'];p='eng-'+m['key'];catalog={c['code']:c for c in rows[doc]}
        science=sum(catalog[c]['credits'] for c in m['science'])
        basic=sum(catalog[c]['credits'] for c in m['basic'])
        assert sum(catalog[c]['credits'] for c in m['fixed'])==m['fixedCredits']
        route_specs={
            'computer':[('project','ฝึกงาน/โครงงาน','Internship and project','CN380 CN401 CN402',4,12),
                        ('cooperative','สหกิจศึกษา','Cooperative education','CN403 CN404',10,6),
                        ('research','โครงงานวิจัย','Research project','CN471 CN472 CN473',10,6)],
            'industrial':[('project','โครงงาน','Project','IE496 IE497',3,12),('cooperative','สหกิจศึกษา','Cooperative education','IE486 IE487',12,3)],
            'chemical':[('research','เน้นการวิจัย','Research','CHE496 CHE497',6,9),('internship','ฝึกงานระยะยาว','Long-term internship','CHE596 CHE597',9,6),
                        ('minor','วิชาโทนอกวิศวกรรมเคมี','Outside Chemical Engineering minor','',0,15)],
            'ebm':[('project','โครงงาน','Project','DE492 DE493',3,6),('exchange','แลกเปลี่ยนต่างประเทศ','Overseas exchange','DE495 DE496 DE497',9,0),
                   ('internship','ฝึกงานระยะยาว','Long-term internship','DE499',9,0)],
            'ipen':[('project','โครงงาน','Project','EI402 EI403',3,6),('exchange','แลกเปลี่ยนต่างประเทศ','Overseas exchange','EI421 EI422 EI423',9,0),
                    ('internship','ฝึกงานระยะยาว','Long-term internship','EI424',9,0)],
        }[m['key']]
        route_codes={code for spec in route_specs for code in spec[3].split()}
        if m['key']=='computer':
            design='CN310 CN320 CN330 CN340 CN350 CN360'.split()
            field='CN322 CN334 CN335 CN341 CN351'.split()
            options=sorted(c for c in catalog if c.startswith('CN') and c not in set(m['fixedAllCourseCodes']+m['excluded']+design+field) and c not in route_codes)
        elif m['key']=='industrial':
            options=sorted(c for c,r in catalog.items() if c.startswith('IE') and 15<=r['page']<=17 and c not in route_codes)
        elif m['key']=='chemical':
            options=sorted(c for c,r in catalog.items() if c.startswith('CHE') and 16<=r['page']<=19 and c not in route_codes)
        elif m['key']=='ebm':options='CE415 CE437 CE438 CE446 CE449 CE456 CE464 CE487 CE544 DE321 DE322 DE323 DE324 DE484 DE494'.split()
        else:options='IE302 IE341 DE321 DE324'.split()

        def build_route(spec):
            key,th,en,fixed_string,fixed_credits,option_credits=spec
            route_fixed=fixed_string.split()
            assert sum(catalog[c]['credits'] for c in route_fixed)==fixed_credits,(m['key'],key)
            groups=[g(p+'-ge','วิชาศึกษาทั่วไป','General education',30),
                    g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ','Compulsory general education',3*len(m['ge']),p+'-ge',m['ge'],priority=130),
                    g(p+'-specialized','วิชาเฉพาะ','Specialized courses',m['total']-36),
                    g(p+'-foundation','วิชาเฉพาะพื้นฐาน','Specialized foundations',science+basic,p+'-specialized'),
                    g(p+'-science','พื้นฐานคณิตศาสตร์และวิทยาศาสตร์','Mathematics and science foundations',science,p+'-foundation',m['science'],priority=130),
                    g(p+'-basic','พื้นฐานวิศวกรรม','Engineering foundations',basic,p+'-foundation',m['basic'],priority=130),
                    g(p+'-fixed','วิชาบังคับทางวิศวกรรม','Compulsory engineering courses',m['fixedCredits'],p+'-specialized',m['fixed'],priority=130),
                    g(p+'-free','วิชาเลือกเสรีรหัส200ขึ้นไป','Free electives at level200 or above',6,excludeCourseLevels=[0,100])]
            requirements=[req(p+'-ge-required','วิชาศึกษาทั่วไปบังคับครบทุกวิชา','All compulsory GE courses',m['ge'],p+'-ge-fixed'),
                          req(p+'-science-required','พื้นฐานคณิตศาสตร์/วิทยาศาสตร์ครบ','All mathematics/science foundations',m['science'],p+'-science'),
                          req(p+'-basic-required','พื้นฐานวิศวกรรมรวมจริยธรรม0หน่วยกิต','All engineering foundations including zero-credit ethics',m['basic'],p+'-basic'),
                          req(p+'-fixed-required','วิชาบังคับวิศวกรรมรวมวิชา0หน่วยกิต','All compulsory engineering courses including zero-credit requirements',m['fixed'],p+'-fixed')]
            if m['key'] in ['computer','industrial','chemical']:
                for label,codes,th_label,en_label in [('aesthetics',['TU102','TU106'],'สุนทรียะ/สื่อสาร','Aesthetics/communication'),
                                                     ('science',['CHE106','CHE107','TU103','TU107'],'วิทยาศาสตร์GE','Science GE')]:
                    gid=p+'-ge-'+label
                    groups.append(choose(gid,th_label+'เลือก1วิชา',en_label+' (choose one)',3,p+'-ge',codes,1))
                    requirements.append(req(gid+'-required','บังคับเลือก1วิชา','One designated GE choice',codes,gid,1))
                if m['key']=='computer':
                    others=sorted((set(ge_option_codes)|{'TU101','TU109','TU124'})-set(m['ge'])-{'TU102','TU106','CHE106','CHE107','TU103','TU107'})
                    groups.append(g(p+'-ge-other','ศึกษาทั่วไปเพิ่มเติม6','Additional GE6',6,p+'-ge',others,priority=30,isSelectablePool=True,allowManualOutsideCourses=True,
                                    excludeCourseCodes=m['science']+m['basic']+m['fixed']))
                else:
                    gid=p+'-ge-world';codes=['TU101','TU109']
                    groups.append(choose(gid,'โลกและสังคมเลือก1วิชา','World and society (choose one)',3,p+'-ge',codes,1))
                    requirements.append(req(gid+'-required','บังคับเลือก1วิชา','One designated world/society choice',codes,gid,1))
            if m['key']=='computer':
                groups.append(g(p+'-options-total','วิชาเลือก34','Electives34',34,p+'-specialized'))
                for label,pool,th_label,en_label in [('design',design,'ออกแบบและพัฒนา','Design and development'),('field',field,'เฉพาะสาขา','Field-specific')]:
                    gid=p+'-'+label
                    groups.append(choose(gid,th_label+'เลือก3วิชา',en_label+' (choose three)',9,p+'-options-total',pool,3))
                    requirements.append(req(gid+'-required','เลือก3วิชา','Three choices',pool,gid,3))
                route_parent=p+'-options-total';route_total=16
            else:route_parent=p+'-specialized';route_total=15 if m['key'] in ['industrial','chemical'] else 9
            groups.append(g(p+'-route','วิชาตามรูปแบบที่เลือก','Selected complete study route',route_total,route_parent))
            if route_fixed:
                groups.append(g(p+'-route-fixed','วิชาบังคับเฉพาะรูปแบบ','Compulsory courses in selected route',fixed_credits,p+'-route',route_fixed,priority=130))
                requirements.append(req(p+'-route-fixed-required','ครบทุกวิชาของรูปแบบที่เลือก','All selected-route compulsory courses',route_fixed,p+'-route-fixed'))
            if option_credits:
                if key=='minor':
                    groups.append(g(p+'-route-options','วิชาโทนอกสาขาที่อนุมัติ','Approved complete outside-major minor',option_credits,p+'-route',
                                    excludeCoursePrefixes=['CHE'],isSelectablePool=True))
                else:groups.append(choose(p+'-route-options','วิชาเลือกเพิ่มเติมตามรูปแบบ','Additional electives in selected route',option_credits,p+'-route',options,
                                          option_credits//3 if m['key'] in ['ebm','ipen'] else None))
            return {'totalCredits':m['total'],'curriculumYear':m['year'],'sourceDocument':doc,
                    'courseCategoryReview':{'requiredCourseCodes':m['fixedAllCourseCodes']+route_fixed,'excludeCourseCodes':m['excluded']},
                    'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements}
        definition=build_route(route_specs[0])
        # Universal compulsory rows remain distinct from route-specific ones
        # in the unselected catalog; each selected pathway carries its own set.
        definition['courseCategoryReview']={'requiredCourseCodes':m['fixedAllCourseCodes'],'excludeCourseCodes':m['excluded']}
        definition['pathways']=[build_route(spec)|{'id':p+'-'+spec[0],'nameTh':spec[1],'nameEn':spec[2]} for spec in route_specs]
        details={
            'computer':'GE fixed18+communication choice3+science choice3+additionalGE6. Specialized110=foundations24+fixed52+design choices9+field choices9+selected route16. Project route4+options12; cooperative10+options6; research10+options6, with CN4730 or approved publication equivalence. TU106 is3, not a following6-credit heading. CN391/392 belong to outside-program offerings, not own-major choices.',
            'industrial':'GE fixed21+three designated choices9. Specialized109=foundations25+compulsory69+route15. Project IE496/4973+options12; cooperative IE486/48712+options3. IE390 is1, not3; IE380/490 are compulsory0. Outside-student appendix IE252/304/310/314/374 is not the own-major option pool.',
            'chemical':'GE fixed21+three designated choices9. Specialized114=foundations25+compulsory74+route15. Research CHE496/4976+options9; long internship CHE596/5979+options6; or approved outside-major minor15 with complete actual minor rules. CHE382 is1, not3. CHE327 has no credit printed in the course table; its own definition establishes3. Outsider CHE203/211/270/281/375 is not the own-major option pool.',
            'ebm':'GE ten fixed courses30. Specialized111=foundations23+compulsory79+route9. Restored CE4453 to the own p13 compulsory list, and SC133/134 to the p11 foundation table. Project DE492/4933+two options6; exchange DE495/496/4979; or DE4999 internship. DE3901 and CE4900 remain compulsory.',
            'ipen':'GE ten fixed courses30. Specialized116=foundations26+compulsory81+route9. Project EI402/4033+two options6; exchange EI421/422/4239; or EI4249 internship. Both table p15 and definition p45 specify EI4249, not6. EI4001 and EI4010 remain compulsory. EI320 is an outside-program offering, not an own-major choice.',
        }[m['key']]
        definition['sourceNoteEn']='Own approved'+m['year']+' full curriculum; total'+str(m['total'])+'. '+details+' Complete one selected route; partial alternatives cannot be mixed. Free electives require level200 or above. Each course counts once. Surplus designated choices require manual reassignment only where the source permits it. Internship hours/approval, publication equivalence, actual minor completeness, exchange transfers, grades/GPA, prerequisites, cohort amendments and other graduation conditions remain separate checks.'
        definition['sourceNoteTh']='ตรวจตารางและโครงสร้างหลักสูตร'+m['year']+'ของสาขาเอง รวม'+str(m['total'])+' GE30 เฉพาะ'+str(m['total']-36)+' เสรี6 พื้นฐาน'+str(science+basic)+' วิศวกรรมบังคับ'+str(m['fixedCredits'])+' ต้องเลือกและเรียนครบรูปแบบใดรูปแบบหนึ่งตามรายการ ไม่รวมส่วนของคนละรูปแบบ วิชาบังคับ0หน่วยกิตยังต้องผ่าน วิชาเสรีต้องรหัส200ขึ้นไป ต้องยืนยันชั่วโมงฝึกงาน การอนุมัติ บทความทดแทน วิชาโทครบโครงสร้าง แลกเปลี่ยน/เทียบโอน เกรดGPA รุ่นเข้าและเงื่อนไขจบเพิ่มเติม'
        for path in definition['pathways']:
            path['sourceNoteTh']=definition['sourceNoteTh'];path['sourceNoteEn']=definition['sourceNoteEn']
        for pid in m['programIds']:out[pid]=definition

    m=source['landscape'];doc=m['sourceDocument'];p='landscape'
    digital='AR272 AR273 AR351 IA355 AR457 AR464'.split()
    sustainable='LN241 IA351 AR375 LN444 LN445 RD453 RD493'.split()
    urban='LN342 LN343 LN446 RD454 UP458 UP459 UD213 UD332'.split()
    advanced='LN155 LN251 LN255 LN351 LN452 LN453 LN454'.split()
    routes=[('elective','วิชาเลือก9หน่วยกิต','Electives9',138,advanced+digital+sustainable+urban),
            ('minor-digital','วิชาโทเทคโนโลยีดิจิทัล','Digital design minor',144,digital),
            ('minor-sustainable','วิชาโทออกแบบยั่งยืนและผู้ประกอบการ','Sustainable design and entrepreneurship minor',144,sustainable),
            ('minor-urban','วิชาโทสภาพแวดล้อมเมืองและสุขภาวะ','Urban environmental design and well-being minor',144,urban)]
    def landscape_route(spec):
        key,th,en,total,options=spec
        groups=[g(p+'-ge','วิชาศึกษาทั่วไปบังคับ','Compulsory GE',30,cs=m['ge'],priority=130),
                g(p+'-specialized','วิชาเฉพาะ','Specialized courses',total-36),
                g(p+'-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_100)]
        requirements=[req(p+'-ge-required','ศึกษาทั่วไปครบ10วิชา','All ten compulsory GE courses',m['ge'],p+'-ge')]
        for label,th_label,en_label,credits in [('foundation','พื้นฐานสาขา','Discipline foundations',21),('design','ออกแบบภูมิสถาปัตยกรรม','Landscape architectural design',36),
                                              ('technology','เทคโนโลยี','Technology',18),('support','สนับสนุนวิชาชีพ','Professional support',13)]:
            codes=m[label]
            assert sum(next(c['credits'] for c in rows[doc] if c['code']==code) for code in codes)==credits
            groups.append(g(p+'-'+label,th_label,en_label,credits,p+'-specialized',codes,priority=130))
            requirements.append(req(p+'-'+label+'-required','ครบรายวิชาบังคับ'+th_label,'All compulsory '+en_label.lower()+' courses',codes,p+'-'+label))
        groups.append(g(p+'-thesis','วิทยานิพนธ์','Thesis',5,p+'-specialized',['LN500'],priority=130))
        requirements.append(req(p+'-thesis-required','วิทยานิพนธ์บังคับ','Compulsory thesis',['LN500'],p+'-thesis'))
        groups.append(g(p+'-optional','วิชาเลือก9หรือวิชาโท15','Electives9 or a complete minor15',9 if total==138 else 15,p+'-specialized',options,
                        requiredCourses=3 if total==138 else 5,priority=100,isSelectablePool=True))
        return {'totalCredits':total,'curriculumYear':'2566','sourceDocument':doc,
                'courseCategoryReview':{'requiredCourseCodes':m['fixedAllCourseCodes']},'useExplicitRequirementGroupsOnly':True,
                'requirementGroups':groups,'requirements':requirements}
    definition=landscape_route(routes[0])
    definition.pop('totalCredits')
    definition['pathways']=[landscape_route(spec)|{'id':p+'-'+spec[0],'nameTh':spec[1],'nameEn':spec[2]} for spec in routes]
    definition['sourceNoteTh']='หลักสูตรเต็ม2566 หน้าPDF5–14 เลือก138หรือโท144 GE30 เฉพาะ102/108 เสรี6 พื้นฐาน21 ออกแบบ36 วิทยานิพนธ์5 เทคโนโลยี18 สนับสนุน13 เลือกคละกลุ่ม9หรือโทกลุ่มเดียว15 LN333ฝึกงาน1 ใบกระจายออนไลน์มีวิชาGEและตัวเลือกโทบางรายการต่างจากฉบับเต็ม จึงคงฉบับเต็มพร้อมข้อขัดแย้ง ต้องยืนยันประกาศแก้ไข/รุ่นและสอบประมวลความรู้S ชั่วโมงฝึกงาน เกรดGPAและเงื่อนไขจบ'
    definition['sourceNoteEn']='Own approved2566 full curriculum PDFpp5–14: elective route138 or minor route144. GE30+specialized102/108+free6; specialized=founds21+design36+thesis5+technology18+support13+electives9/minor15. LN333 internship is1 and compulsory. The elective9 route may mix listed pools; minor15 must use one complete source-defined specialization. Own full PDF lists three minors. Official online short form instead substitutes LAS101 for EL105 and has different minor codes plus an extra urban-community minor. Retained the full curriculum rules and recorded the form differences for amendment/cohort confirmation. The short form also requires comprehensive-exam S. The report does not yet certify this exam, internship240hours, grades/GPA or every graduation condition. GE100 cannot count toward free electives.'
    for path in definition['pathways']:
        path['sourceNoteTh']=definition['sourceNoteTh'];path['sourceNoteEn']=definition['sourceNoteEn']
    for pid in m['programIds']:out[pid]=definition
    return out

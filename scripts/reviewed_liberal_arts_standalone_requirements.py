"""Own2566 Psychology, Geography and Thai curricula plus major distribution forms."""
import json
from itertools import combinations


def build_liberal_arts_standalone_requirements(root, rows, g, req, ge_100):
    shared=json.loads((root/'scripts/curriculum-liberal-arts-reviewed-structures.json').read_text(encoding='utf-8'))
    ge_rows=shared['generalEducationCourses']
    ge_codes=sorted({c['code'] for c in ge_rows})
    ge_forbidden=sorted(set(ge_100)|{c for c in ge_codes if c[-3]=='1'})
    core='TH291 EG211 EG214 EG221'.split()
    out={}

    def common(prefix,doc,total,specialized,fixed_ge,excluded=None):
        excluded=excluded or []
        groups=[
            g(prefix+'-ge','ศึกษาทั่วไปครบ5หมวด','General education across all five categories',30,
              cs=ge_codes,priority=40,isSelectablePool=True,allowManualOutsideCourses=True,excludeCourseCodes=excluded),
            g(prefix+'-specialized','วิชาเฉพาะ','Specialized courses',specialized),
            g(prefix+'-core','วิชาแกนบังคับ4วิชา','Four compulsory common-core courses',12,prefix+'-specialized',core,priority=130),
            g(prefix+'-minor','วิชาโทหรือวิชาเลือก','Complete selected minor or eligible electives',18,excludeCourseCodes=ge_forbidden+excluded),
            g(prefix+'-free','วิชาเลือกเสรี','Free electives',6,excludeCourseCodes=ge_forbidden+excluded),
        ]
        requirements=[req(prefix+'-core-required','วิชาแกนบังคับ4วิชา','Four compulsory common-core courses',core,prefix+'-core'),
                      req(prefix+'-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Compulsory GE courses',fixed_ge,prefix+'-ge')]
        for n,th,en in [(1,'ความเท่าทันโลกและสังคม','World and society'),(2,'สุนทรียะและการสื่อสาร','Aesthetics and communication'),
                        (3,'คณิตศาสตร์ วิทยาศาสตร์และเทคโนโลยี','Mathematics, science and technology'),
                        (4,'สุขภาวะและทักษะแห่งอนาคต','Well-being and future skills'),(5,'บริการสังคมและการปฏิบัติ','Service and experiential learning')]:
            pool=sorted({c['code'] for c in ge_rows if (c.get('groupTh') or '').startswith(f'1.{n}')}-set(excluded))
            if n==2:pool=sorted(set(pool)|set(fixed_ge))
            requirements.append(req(prefix+f'-ge-category-{n}',th+'อย่างน้อย1วิชา',en+' (at least one course)',pool,prefix+'-ge',1))
        return {'totalCredits':total,'curriculumYear':'2566','sourceDocument':doc,'useExplicitRequirementGroupsOnly':True,
                'requirementGroups':groups,'requirements':requirements,'nonCreditCourseCodes':excluded}

    def add_fixed(d,prefix,codes,credits,parent=None):
        assert sum(next(c['credits'] for c in rows[d['sourceDocument']] if c['code']==code) for code in codes)==credits
        d['requirementGroups'].append(g(prefix+'-fixed','วิชาเอกบังคับ','Compulsory major courses',credits,parent or prefix+'-specialized',codes,priority=130))
        d['requirements'].append(req(prefix+'-fixed-required','วิชาเอกบังคับครบทุกวิชา','All compulsory major courses',codes,prefix+'-fixed'))

    d='Liberal-Arts/BSc-Psychology-2021-Current.pdf';p='arts-psychology'
    fixed='PY200 PY201 PY202 PY203 PY204 PY205 PY300 PY301 PY400 PY401'.split()
    choices='PY210 PY211 PY310 PY320 PY330'.split()
    outside='MD083 ST218 ST319'.split()
    general='PY250 PY251 PY252 PY253'.split()
    options=sorted({c['code'] for c in rows[d] if c['code'].startswith('PY')}-set(fixed))
    definition=common(p,d,139,85,['EL105'])
    definition['requirementGroups'].append(g(p+'-major','วิชาในสาขา','Major courses',64,p+'-specialized'))
    add_fixed(definition,p,fixed,31,p+'-major')
    definition['requirementGroups'] += [
        g(p+'-designated','บังคับเลือก3จาก5วิชา','Three of five designated choices',9,p+'-major',choices,priority=120,isSelectablePool=True,
          exclusiveCourseGroups=[{'nameTh':' / '.join(cs),'nameEn':' / '.join(cs),'courseCodes':list(cs)} for cs in combinations(choices,3)]),
        g(p+'-options','วิชาเลือกในสาขาอย่างน้อย8วิชา','Major electives (at least eight courses)',24,p+'-major',options,
          requiredCourses=8,priority=80,isSelectablePool=True),
        g(p+'-outside','วิชาบังคับนอกสาขา','Compulsory outside-major courses',9,p+'-specialized',outside,priority=130),
    ]
    definition['requirements'] += [req(p+'-designated-required','บังคับเลือก3วิชา','Three designated choices',choices,p+'-designated',3),
                                  req(p+'-outside-required','วิชานอกสาขาบังคับครบ3วิชา','All three compulsory outside-major courses',outside,p+'-outside')]
    definition['courseCategoryReview']={'requiredCourseCodes':core+fixed+outside+['EL105']}
    definition['courseCountLimits']=[{'courseCodes':general,'maximumCourses':1}]
    definition['sourceNoteTh']='หลักสูตรและใบกระจาย2566 รวม139: GE30 เฉพาะ85(แกน12 เอก64 นอกสาขา9) โท/เลือก18 เสรี6 เอกบังคับ10วิชา31 บังคับเลือก3จาก5รวม9 เลือกอย่างน้อย8วิชา24 PY211เป็นบังคับเลือกและPY250เป็นตัวเลือก ไม่บังคับจากโครงสร้างโทของนักศึกษานอกสาขา PY250/251/252/253นับหน่วยกิตได้ไม่เกิน1วิชาทั้งปริญญา ตัวเลือกเหลือย้ายไปเอกเลือกได้ นอกสาขาบังคับMD083/ST218/ST319 โท/เลือกทางเลือกไม่เกิน4สาขาวิชา ต้องตรวจเกรดC การครบโท รุ่นและเงื่อนไขจบเพิ่มเติม'
    definition['sourceNoteEn']='Own2566 curriculum pp12–19 and official Psychology distribution form:139=GE30+specialized85(core12+major64+outside9)+minor/electives18+free6. Major64=fixed ten courses31(PY2014)+three of five designated choices9+at least eight elective courses24. PY211 is a designated choice and PY250 an elective; neither is universally compulsory merely because the outsider minor lists them. Unused designated choices may be manually reassigned to eligible major electives. PY250/251/252/253 supply at most one degree-counting course across all groups, including manual assignments. MD083/ST218/ST319 are compulsory outside-major9. GE requires EL105 and all five categories; GE options/categories use the dated exact-program Library2566 Registrar table supporting the shared faculty rule. The elective alternative18 permits at most four departments/majors, not faculties; a15-credit minor requires3 supplementary credits. GE100 cannot count toward minor/free. Major fixed/designated and MD083 require at least C. Department count, selected-minor completeness, grades, amendments and other graduation conditions remain to be evaluated.'
    out['liberal-arts-977aa64a2d84']=definition

    d='Liberal-Arts/BSc-Geography-Geoinformatics-2021-Current.pdf';p='arts-geography'
    fixed='GE111 GE112 GE121 GE122 GE131 GE221 GE231 GE232 GE233 GE234 GE331 GE341 GE441 GE442'.split()
    physical='GE215 GE216 GE217 GE218 GE315 GE316'.split()
    human='GE225 GE226 GE227 GE228 GE325 GE326 GE327 GE425'.split()
    gis='GE235 GE335 GE336 GE337 GE338 GE339 GE435 GE436 GE437'.split()
    def geography_route(route):
        definition=common(p,d,138,84,['EL105'])
        definition['requirementGroups'].append(g(p+'-major','วิชาในสาขา','Major courses',72,p+'-specialized'))
        add_fixed(definition,p,fixed,42,p+'-major')
        definition['requirementGroups'][3].update(courseCodes=['GE345'],matchPriority=80)
        definition['requirementGroups'] += [
            g(p+'-physical','ภูมิศาสตร์กายภาพ2วิชา','Physical geography: two courses',6,p+'-major',physical,
              priority=110,requiredCourses=2,isSelectablePool=True),
            g(p+'-human','ภูมิศาสตร์มนุษย์2วิชา','Human geography: two courses',6,p+'-major',human,
              priority=110,requiredCourses=2,isSelectablePool=True),
            g(p+'-gis','เทคโนโลยีภูมิสารสนเทศ'+('6' if route=='gis' else '4')+'วิชา',
              'GIS: '+('six' if route=='gis' else 'four')+' courses',18 if route=='gis' else 12,p+'-major',gis,
              priority=110,requiredCourses=6 if route=='gis' else 4,isSelectablePool=True),
        ]
        if route=='concepts':
            # One combined18-credit concept pool enforces physical and human
            # minima without counting any course in both the base and extra6.
            definition['requirementGroups']=[gr for gr in definition['requirementGroups'] if gr['id'] not in [p+'-physical',p+'-human']]
            definition['requirementGroups'].append(g(p+'-concepts','กายภาพ/มนุษย์รวม6วิชา','Physical/human geography: six courses',18,p+'-major',physical+human,
                                                       priority=110,requiredCourses=6,isSelectablePool=True))
            for key,cs,th,en in [('physical',physical,'กายภาพ','Physical'),('human',human,'มนุษย์','Human')]:
                definition['requirements'].append(req(p+'-'+key+'-minimum',th+'อย่างน้อย2วิชา',en+' geography: at least two courses',cs,p+'-concepts',2))
        definition['requirements'].append(req(p+'-ge-science','ศึกษาทั่วไปวิทยาศาสตร์1จาก2','One of two science GE courses',['TU151','TU152'],p+'-ge',1))
        definition['courseCategoryReview']={'requiredCourseCodes':core+fixed+['EL105']}
        return definition
    definition=geography_route('concepts')
    definition['pathways']=[
        geography_route('concepts')|{'id':'arts-geography-concepts','nameTh':'กลุ่มทักษะแนวคิดภูมิศาสตร์','nameEn':'Geographical concepts skills'},
        geography_route('gis')|{'id':'arts-geography-gis','nameTh':'กลุ่มทักษะเทคโนโลยีภูมิสารสนเทศ','nameEn':'GIS technology skills'},
    ]
    definition['sourceNoteTh']='หลักสูตรและใบกระจาย2566 รวม138: GE30 เฉพาะ84(แกน12 เอก72) โท/เลือก18 เสรี6 เอกบังคับ14วิชา42 บังคับเลือก30 ฐานกายภาพ6 มนุษย์6 GIS12 บวกกลุ่มทักษะที่เลือกอีก6 แผนแนวคิดรวมกายภาพ/มนุษย์18โดยต้องมีอย่างน้อยกลุ่มละ2วิชา แผนGISรวมGIS18 เลือกแผนภายใต้ที่ปรึกษา GE345ฝึกงานนับเฉพาะโท/เสรี GEบังคับEL105และเลือกTU151/TU152 ต้องตรวจGPAวิชาเอก เงื่อนไขโทและการอนุมัติแผนเพิ่มเติม'
    definition['sourceNoteEn']='Own2566 curriculum pp14–19 and official Geography distribution form:138=GE30+specialized84(core12+major72)+minor/electives18+free6. Fourteen fixed major courses42; designated choices30 have a base physical6+human6+GIS12, then one complete advisor-supervised skills block6. The concepts route combines physical/human18 with at least two courses from each, plus GIS12; the GIS route requires physical6+human6+GIS18. Each course counts once. Confirm the advisor-approved route and any restriction on mixing the additional two concept courses between physical and human geography. GE345 optional internship counts only in minor/free, never designated major courses. GE requires EL105, one of TU151/TU152 and all five categories; option identities/categories use the dated Library2566 Registrar GE table supporting the shared faculty rule. Major compulsory/designated average2.00, internship eligibility, complete selected minor, amendments and other graduation conditions require separate checks. GE100 cannot count in minor/free.'
    for path in definition['pathways']:
        path['sourceNoteTh']=definition['sourceNoteTh'];path['sourceNoteEn']=definition['sourceNoteEn']
    out['liberal-arts-222fca763f79']=definition

    d='Liberal-Arts/BA-Thai-2021-Current.pdf';p='arts-thai'
    fixed='TH211 TH241 TH251 TH261 TH292 TH311 TH321 TH322 TH351 TH361'.split()
    excluded='TH228 TH238 TH248 TH249 TH289 TH348 TH349 TH368 TH389'.split()
    languages='TH213 TH223 TH233'.split();research='TH483 TH493'.split()
    options=sorted({c['code'] for c in rows[d] if c['code'].startswith('TH')}-set(fixed+excluded+['TH291']))
    definition=common(p,d,135,81,['LAS101','EL105'],excluded)
    add_fixed(definition,p,fixed,30)
    definition['requirementGroups'] += [
        g(p+'-language','บังคับเลือกภาษา1วิชา','One designated language choice',3,p+'-specialized',languages,priority=120,isSelectablePool=True),
        g(p+'-research','บังคับเลือกวิจัย1วิชา','One designated research choice',3,p+'-specialized',research,priority=120,isSelectablePool=True),
        g(p+'-options','วิชาเลือกในสาขา11วิชา','Eleven major electives',33,p+'-specialized',options,
          requiredCourses=11,priority=80,isSelectablePool=True,excludeCourseCodes=excluded),
    ]
    definition['requirements'] += [req(p+'-language-required','บังคับเลือกภาษา1จาก3','One of three designated language courses',languages,p+'-language',1),
                                  req(p+'-research-required','บังคับเลือกวิจัย1จาก2','One of two research courses',research,p+'-research',1)]
    definition['courseCategoryReview']={'requiredCourseCodes':core+fixed+['LAS101','EL105'],'excludeCourseCodes':excluded}
    definition['sourceNoteTh']='หลักสูตรและใบกระจาย2566 รวม135: GE30 เฉพาะ81(แกน12 บังคับ30 บังคับเลือก6 เลือก33) โท/เลือก18 เสรี6 GEบังคับLAS101/EL105 เลือกTH213/223/233หนึ่งวิชาและTH483/493หนึ่งวิชา วิชาที่เหลือย้ายเป็นเอกเลือกได้ เอกเลือกต้อง11วิชา33 ห้าม9วิชาเฉพาะนักศึกษาต่างประเทศในเอกไทย ต้องได้Cวิชาเอกบังคับ ห้ามGE100โท/เสรี ต้องยืนยันโครงสร้างโท เกรด เงื่อนไขเสริมประสบการณ์และการจบเพิ่มเติม'
    definition['sourceNoteEn']='Own2566 curriculum pp10–17 and official Thai distribution form agree135=GE30+specialized81(core12+fixed30+designated6+electives33)+minor/electives18+free6. GE requires LAS101/EL105 and all five categories; option identities/categories use the dated Library2566 Registrar table supporting the shared faculty rule. Choose one of TH213/223/233 and one of TH483/493; unused alternatives may be manually reassigned to eligible major electives. Electives33 require eleven courses. Nine named non-native-only courses are excluded from this Thai-major degree. All ten compulsory major courses require C. GE100 cannot count toward minor/free. The form has a separate experience-course area without explaining its requirement; it is outside its declared135 and the full curriculum credit structure, so no extra nine compulsory degree credits are invented. Complete selected-minor rules, experience requirements, grades, amendments and graduation conditions require separate confirmation.'
    out['liberal-arts-8ad7d1ab227d']=definition
    return out

"""Chemistry2566: regular/professional plans, own PDFpp12–24,70–71,90."""
import re

def build_chemistry_requirements(rows,g,req,ge_pool,ge_100,ge_reference):
    doc='Science-and-Technology/BSc-Chemistry-2566.pdf';p='chemistry'
    ge='TU399 TU155 EL105 LAS101'.split();entrepreneur='TU109 CIS105'.split()
    part2='TU101 CIS106 TU102 TU106 TU115 TU116 FD216 FD217 PC280 TU156 CHE106 CHE107 SF101 CN101 CIS104 CIS107 TU108 TU201 TU202 TU209 TU301 DE101 EL115 EL125 EL295 EL296 TU100 TU200 TU221 TU222'.split()
    wellbeing='TU108 TU201 TU202 TU209 TU301 DE101 EL115 EL125 EL295 EL296'.split();service='TU100 TU200 TU221 TU222'.split()
    # The own introduction expressly permits the university's central GE
    # curriculum. The shared2566 reference adds only GE eligibility/category,
    # never another degree's compulsory courses.
    for c in rows[ge_reference]:
        if c['code'] not in ge_pool:continue
        label=c.get('groupTh') or ''
        if 'สุขภาวะ' in label:wellbeing.append(c['code'])
        if 'บริการสังคม' in label:service.append(c['code'])
    wellbeing=list(dict.fromkeys(wellbeing));service=list(dict.fromkeys(service))
    foundation='SC113 SC126 SC127 SC135 SC163 SC176 SC177 SC185 MA218 MA219'.split()
    fixed='CM201 CM202 CM203 CM211 CM221 CM222 CM223 CM224 CM231 CM232 CM251 CM252 CM253 CM301 CM302 CM311 CM312 CM313 CM321 CM322 CM331 CM332 CM351 CM352 CM390 CM491'.split()
    options='CM308 CM316 CM317 CM346 CM355 CM366 CM376 CM377 CM386 CM387 CM406 CM407 CM416 CM417 CM418 CM419 CM426 CM427 CM428 CM436 CM437 CM438 CM439 CM446 CM447 CM458 CM466 CM467 CM468 CM477 CM478 CM486 CM487 CM497'.split()
    cross='FD271 FD477 FD478 FD487 FD488 CS100 CS104 CS180 CS240 CS265 BT207 BT346 BT347 BT348 BT358 BT359 BT487 ES346 ES438 ES446 ES487 ES488'.split()
    catalog={c['code']:c for c in rows[doc]};common=ge+foundation+fixed
    assert len(common)==40
    for cs,total in [(ge,12),(foundation,22),(fixed,45),('CM492 BT282 BT284'.split(),6),(['CM493'],6)]:
        assert sum(catalog[c]['credits'] for c in cs)==total,(cs,total)
    forbidden=list(dict.fromkeys(ge_100+[c for c in ge+entrepreneur+part2 if re.fullmatch(r'[A-Z]+1\d{2}',c)]))
    def route(professional):
        skills=['CM493'] if professional else 'CM492 BT282 BT284'.split()
        groups=[g(p+'-ge','วิชาศึกษาทั่วไปครบ5หมวด','General education covering all five categories',30),
                g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ4วิชา','Four compulsory GE courses',12,p+'-ge',ge,priority=140),
                g(p+'-entrepreneur','ผู้ประกอบการเลือก1วิชา','One entrepreneurship alternative',3,p+'-ge',entrepreneur,priority=130,isSelectablePool=True,
                  exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in entrepreneur]),
                g(p+'-ge-part2','ศึกษาทั่วไปส่วนที่2','Additional general education',15,p+'-ge'),
                g(p+'-wellbeing','สุขภาวะและทักษะแห่งอนาคตอย่างน้อย1วิชา','At least one wellbeing course',3,p+'-ge-part2',wellbeing,priority=120,isSelectablePool=True),
                g(p+'-service','บริการสังคมอย่างน้อย1วิชา','At least one service course',3,p+'-ge-part2',service,priority=120,isSelectablePool=True),
                g(p+'-ge-additional','ศึกษาทั่วไปเพิ่มเติม','Additional GE choices',9,p+'-ge-part2',list(dict.fromkeys(part2+ge_pool)),priority=70,excludeCourseCodes=ge+entrepreneur),
                g(p+'-specialized','วิชาเฉพาะ','Specialized courses',95),
                g(p+'-foundation','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundation',22,p+'-specialized',foundation,priority=140),
                g(p+'-fixed','วิชาบังคับในสาขา','Compulsory major courses',45,p+'-specialized',fixed,priority=140),
                g(p+'-skills','ประสบการณ์วิชาชีพเคมี' if professional else 'โครงงานวิจัยและชีวเคมี',
                  'Chemistry professional experience' if professional else 'Research project and biochemistry',6,p+'-specialized',skills,priority=140),
                g(p+'-options','วิชาเลือกเฉพาะศาสตร์','Chemistry electives',16,p+'-specialized',options,priority=110,isSelectablePool=True),
                g(p+'-cross','วิชาเลือกข้ามศาสตร์','Cross-disciplinary electives',6,p+'-specialized',cross,priority=110,isSelectablePool=True),
                g(p+'-free','วิชาเลือกเสรี','Free electives',6,allowManualOutsideCourses=True,excludeCourseCodes=forbidden)]
        requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ4วิชา','All four compulsory GE courses',ge,p+'-ge-fixed'),
                      req(p+'-entrepreneur-required','เลือกTU109หรือCIS105','Choose TU109 or CIS105',entrepreneur,p+'-entrepreneur',1),
                      req(p+'-wellbeing-required','มีวิชาหมวดสุขภาวะ','Complete the wellbeing category',wellbeing,p+'-wellbeing',1),
                      req(p+'-service-required','มีวิชาหมวดบริการสังคม','Complete the service category',service,p+'-service',1)]
        for suffix,th,en,cs in [('foundation','พื้นฐานครบ10วิชา','All ten foundation courses',foundation),('fixed','บังคับในสาขาครบ26วิชา','All26 compulsory major courses',fixed),('skills','พัฒนาทักษะวิชาชีพครบตามแผน','Complete the selected professional skills plan',skills)]:
            requirements.append(req(p+'-'+suffix+'-required',th,en,cs,p+'-'+suffix))
        assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==131
        return {'totalCredits':131,'requirementGroups':groups,'requirements':requirements,'courseCategoryReview':{'requiredCourseCodes':common+skills}}
    result=route(False);result.update(totalCredits=131,curriculumYear='2566',sourceDocument=doc,useExplicitRequirementGroupsOnly=True,
                                       courseCategoryReview={'requiredCourseCodes':common})
    result['pathways']=[route(False)|{'id':'chemistry-regular','nameTh':'แผนปกติ','nameEn':'Regular plan'},
                        route(True)|{'id':'chemistry-professional','nameTh':'แผนทักษะวิชาชีพ','nameEn':'Professional skills plan'}]
    result['sourceNoteTh']='หลักสูตร2566ทั้งสองแผน131=GE30+เฉพาะ95(พื้นฐาน22+บังคับ45+ทักษะวิชาชีพ6+เลือกเฉพาะ16+ข้ามศาสตร์6)+เสรี6 GEบังคับTU399/TU155/EL105/LAS101และTU109หรือCIS105 อีก15ต้องรวมให้ครบทั้ง5หมวด แผนปกติCM492+BT282+BT284 แผนวิชาชีพCM493หกหน่วยกิตฝึกอย่างน้อย450ชั่วโมง วิชาเลือกเฉพาะ34และข้ามศาสตร์22รายวิชาตามตาราง เสรีใช้วิชาเลือกที่เหลือได้แต่ไม่นับซ้ำ ห้ามGEระดับ100 โค้ดCS100/CS180เป็นวิชาข้ามศาสตร์ไม่ใช่GE จึงไม่ถูกห้ามตามระดับเพียงอย่างเดียว รายวิชาที่เปิดให้สาขาอื่นและคำอธิบายที่ไม่อยู่ในตารางเอกไม่ถือเป็นบังคับ/เลือกเอกอัตโนมัติ ต้องตรวจGPA≥2 การผ่านรายวิชา ภาษา ชั่วโมง รุ่นและข้อกำหนดอื่น'
    result['sourceNoteEn']='Own approved2566 PDFpp12–24: both plans131=GE30+specialized95(foundation22+compulsory45+professional skills6+chemistry electives16+cross-disciplinary6)+free6. GE fixes TU399/TU155/EL105/LAS101 plus one of TU109/CIS105; the additional15 must cover all five categories overall, including wellbeing and service. The introduction permits the university central GE curriculum. Unused eligible GE choices may be assigned to the additional9, once only. The regular plan requires CM492+BT282+BT284; the professional plan requires CM4936 with at least450hours(PDFp71). The named pools contain34 chemistry and22 cross-disciplinary options. Free electives can use unused2.4/2.5 options without double counting and exclude100-level GE specifically. CS100/CS180 are named cross-disciplinary options, not GE, and are not banned by level alone. Twelve courses offered for outside majors plus SC123/CM389 from definitions are excluded from the explicit degree catalog without inventing a degree-wide ban. Graduation also requires passing the curriculum, GPA>=2 and other faculty/university conditions(PDFp90); actual hours, prerequisites, language, cohort and amendments need separate checks.'
    for path in result['pathways']:path.update(sourceNoteTh=result['sourceNoteTh'],sourceNoteEn=result['sourceNoteEn'])
    return {'science-f81ce3e8299f':result}

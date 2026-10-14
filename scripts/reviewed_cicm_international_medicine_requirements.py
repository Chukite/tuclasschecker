"""CICM's own approved2567 international MD/Medical Science curriculum."""


def cicm_international_medicine_pools():
    return {
        'ge-fixed':'CMM124 CMM126 CMM123 CMM203 CMM127 EL296 CMM121 CMM122 CMM120'.split(),
        'communication':['LAS101','EL105'],
        'biology':['CMM110','CMM111'],
        'chemistry':['CMM103','CMM113'],
        'laboratory':['CMM104','CMM114'],
        'physics':['CMM109','CMM112'],
        'professional':'CMM206 CMM231 CMM232 CMM233 CMM234 CMM235 CMM331 CMM332 CMM333 CMM334 CMM335 CMM337 CMM361'.split(),
        'clinical':'CMM421 CMM422 CMM431 CMM432 CMM441 CMM442 CMM451 CMM452 CMM461 CMM462 CMM463 CMM467 CMM521 CMM522 CMM531 CMM532 CMM533 CMM541 CMM542 CMM551 CMM552 CMM563 CMM564 CMM565 CMM566 CMM567 CMM621 CMM622 CMM631 CMM632 CMM641 CMM651 CMM661'.split(),
        'institution-preclinical':'CMM201 CMM202 CMM207 CMM208 CMM209 CMM301 CMM302 CMM303 CMM304 CMM309 CMM338'.split(),
        'institution-clinical':'CMM401 CMM403 CMM501 CMM509 CMM602 CMM603'.split(),
        'research':['CMM402'],
        'options-research':['CMM470','CMM570'],
        'options-clinical':'CMM480 CMM481 CMM482 CMM483 CMM484 CMM485 CMM486 CMM580 CMM581 CMM582 CMM583 CMM584 CMM585 CMM586 CMM680 CMM681 CMM682 CMM683 CMM684 CMM685 CMM686 CMM687'.split(),
        'options-public-health':'CMM490 CMM491 CMM590 CMM591 CMM690 CMM691 CMM692 CMM693 CMM694'.split(),
        'free':'CMM191 CMM192 CMM193 CMM194 CMM291 CMM292 CMM293 CMM294 CMM391 CMM392 CMM393 CMM394 CMM395 CMM396 CMM397'.split(),
    }


def build_cicm_international_medicine_requirements(rows,g,req):
    doc='CICM/MD-International-Current-Full-Curriculum.pdf'
    catalog={c['code']:c for c in rows[doc]}
    p=cicm_international_medicine_pools()
    assert len(catalog)==131 and set(sum(p.values(),[]))==set(catalog)
    options=sum((p[k] for k in ['options-research','options-clinical','options-public-health']),[])
    source_url='https://cicm.tu.ac.th/education/doctor-of-medicine-ip/'
    def route(kind):
        md=kind=='md';total=254 if md else 126;special=209 if md else 87
        fixed=p['ge-fixed']+p['biology']+p['professional']+p['institution-preclinical']+p['research']
        if md:fixed+=p['clinical']+p['institution-clinical']
        groups=[g('cicm-ip-ge','วิชาศึกษาทั่วไป','General education',30),
                g('cicm-ip-ge-fixed','วิชาศึกษาทั่วไปบังคับ','Fixed general education',27,'cicm-ip-ge',p['ge-fixed'],priority=120),
                g('cicm-ip-communication','สื่อสาร (เลือก1)','Communication (choose1)',3,'cicm-ip-ge',p['communication'],priority=120,isSelectablePool=True,
                  exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in p['communication']]),
                g('cicm-ip-specialized','วิชาเฉพาะ','Specialized courses',special),
                g('cicm-ip-foundation','วิชาพื้นฐานวิทยาศาสตร์','Science foundations',11,'cicm-ip-specialized'),
                g('cicm-ip-biology','ชีววิทยาบังคับ','Compulsory biology',4,'cicm-ip-foundation',p['biology'],priority=120),
                g('cicm-ip-professional','วิชาพื้นฐานวิชาชีพ','Professional foundations',54,'cicm-ip-specialized',p['professional'],priority=120),
                g('cicm-ip-institution','วิชาเฉพาะจุดเน้นสถาบัน','Institutional focus courses',29 if md else 18,'cicm-ip-specialized',p['institution-preclinical']+(p['institution-clinical'] if md else []),priority=120),
                g('cicm-ip-research','โครงการวิจัยทางวิทยาศาสตร์การแพทย์','Medical science research project',4,'cicm-ip-specialized',p['research'],priority=120),
                g('cicm-ip-free','วิชาเลือกเสรีที่ได้รับอนุมัติ','Approved free electives',15 if md else 9,cs=p['free']+(options if md else []),priority=10,isSelectablePool=True,
                  allowManualOutsideCourses=True,excludeCourseCodes=fixed+p['communication'])]
        requirements=[req('cicm-ip-'+key+'-required','วิชาบังคับตามหลักสูตร','Compulsory courses as specified',codes,'cicm-ip-'+key)
                      for key,codes in [('ge-fixed',p['ge-fixed']),('biology',p['biology']),('professional',p['professional']),
                                        ('institution',p['institution-preclinical']+(p['institution-clinical'] if md else [])),('research',p['research'])]]
        for key,th,en,target in [('chemistry','เคมีหรือสรีรวิทยา','Chemistry or physiology',None),
                                 ('laboratory','ปฏิบัติการเคมีหรือชีวเคมี','Chemistry laboratory or biochemistry',None),
                                 ('physics','ฟิสิกส์หรือกายวิภาคศาสตร์','Physics or anatomy',3)]:
            group=g('cicm-ip-'+key,th,en,target,'cicm-ip-foundation',p[key],priority=110,isSelectablePool=True,
                    exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in p[key]])
            if target is None:group.pop('requiredCredits')
            groups.append(group)
            requirements.append(req('cicm-ip-'+key+'-required',th+' (เลือก1)',en+' (choose1)',p[key],'cicm-ip-'+key,1))
        requirements.append(req('cicm-ip-communication-required','สื่อสาร (เลือก1)','Communication (choose1)',p['communication'],'cicm-ip-communication',1))
        if md:
            groups += [g('cicm-ip-clinical','การฝึกปฏิบัติงานทางคลินิก','Clinical courses and practice',107,'cicm-ip-specialized',p['clinical'],priority=120),
                       g('cicm-ip-options','วิชาเลือกในชั้นคลินิก','Clinical interest electives',4,'cicm-ip-specialized',options,priority=100,isSelectablePool=True,allowManualOutsideCourses=True)]
            requirements.append(req('cicm-ip-clinical-required','วิชาคลินิกบังคับ','Compulsory clinical courses',p['clinical'],'cicm-ip-clinical'))
        included=sorted(set(catalog) if md else set(catalog)-set(p['clinical']+p['institution-clinical']+options))
        assert sum(catalog[c]['credits'] for c in p['professional'])==54
        assert sum(catalog[c]['credits'] for c in p['clinical'])==107
        assert sum(catalog[c]['credits'] for c in p['institution-preclinical'])==18
        assert sum(catalog[c]['credits'] for c in p['institution-clinical'])==11
        assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==total
        assert sum(catalog[c]['credits'] for c in fixed)==(225 if md else 107)
        return {'totalCredits':total,'curriculumYear':'2567','sourceDocument':doc,'sourceUrl':source_url,
                'courseCategoryReview':{'requiredCourseCodes':fixed,'includeCourseCodes':included},
                'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,
                'sourceNoteEn':'CICM international curriculum2567, approved document published after the April28,2569 council amendment. MD254=GE30+specialized209+approved free15; Medical Science BSc126=GE30+specialized87+approved free9. This replaces an unrelated Faculty of Medicine Thai125-credit Registrar catalog. GE requires nine fixed courses/27 credits plus LAS101 or EL105. Science foundations require biology4 and one course from each of CMM103/113, CMM104/114 and CMM109/112; their credit values differ, and the foundation block must total at least11. Professional foundations54 and researchCMM4024 are compulsory in both degree structures. Institutional focus is29 for MD and18 for BSc; clinical107 and interest electives4 apply to MD only. Free electives are the listed courses, unused clinical-interest electives or CICM-approved medical-school electives, not every university course automatically. Courses printed after the separate other-program service-course heading onp53 are excluded. Confirm permitted foundation combinations, BSc awarding/clinical-course eligibility, external electives, grades/GPA, language, transfers, clinical hours and other cohort/professional conditions separately.',
                'sourceNoteTh':'หลักสูตรCICMนานาชาติ2567 เอกสารอนุมัติเผยแพร่หลังแก้ไขสภา28เมษายน2569 พ.บ.254=GE30+เฉพาะ209+เสรีที่อนุมัติ15 วท.บ.วิทยาศาสตร์การแพทย์126=GE30+เฉพาะ87+เสรี9 แก้การนำทะเบียนแพทย์ภาคไทย125หน่วยกิตคนละหลักสูตรมาใช้ GEบังคับ9วิชา27และเลือกLAS101/EL105หนึ่งวิชา วิทยาศาสตร์พื้นฐานบังคับชีววิทยา4และเลือกอย่างละ1จากCMM103/113 CMM104/114 CMM109/112 โดยหน่วยกิตต่างกันและพื้นฐานรวมต้องอย่างน้อย11 พื้นฐานวิชาชีพ54และวิจัยCMM4024บังคับทั้งสองปริญญา จุดเน้นสถาบันพ.บ.29 วท.บ.18 คลินิก107และเลือกตามสนใจ4ใช้เฉพาะพ.บ. เสรีจากรายวิชาที่ระบุ/วิชาเลือกคลินิกที่ยังไม่ใช้/วิชาเลือกคณะแพทย์ที่CICMอนุมัติ ไม่รับทุกวิชาอัตโนมัติ ตัดวิชาบริการหลักสูตรอื่นหลังหัวข้อแยกในหน้า53 ต้องยืนยันชุดวิชาพื้นฐานที่อนุญาต การให้ปริญญาวท.บ./สิทธิ์วิชาคลินิก วิชาภายนอก เกรดGPA ภาษา เทียบโอน ชั่วโมงคลินิก และเงื่อนไขรุ่น/วิชาชีพแยก'}
    result=route('md')
    result['pathways']=[{'id':'cicm-ip-'+kind,'nameTh':th,'nameEn':en,**route(kind)} for kind,th,en in
                        [('md','แพทยศาสตรบัณฑิต (254หน่วยกิต)','Doctor of Medicine (254credits)'),
                         ('bsc','วิทยาศาสตรบัณฑิต วิทยาศาสตร์การแพทย์ (126หน่วยกิต)','BSc Medical Science (126credits)')]]
    return {'cicm-0bef042f60cd':result}

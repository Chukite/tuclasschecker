"""International BBA2566 Finance/Marketing and the named15-credit minors."""
import json


def build_international_business_requirements(root, rows, g, req, ge_pool, ge_100):
    d = json.loads((root/'scripts/curriculum-international-business-reviewed-structures.json').read_text(encoding='utf-8'))
    catalog = {c['code']:c for c in rows[d['sourceDocument']]}
    core, ge = d['core'], d['geFixed']
    world, science = ['TU101','TU109'], ['TU103','TU107']
    # Own p94 reserves BA291 for non-TBS students and explicitly refuses
    # AC291 credits to TBS students. These restrictions also apply to a
    # manually assigned outside elective; hiding the rows is insufficient.
    conditional = ['BA291','AC291','BA335']
    assert len(catalog) == 162
    for key in ['core','geFixed','geChoice','financeFixed','marketingFixed','financeOptions','financeOutsideOptions','marketingOptions','accountingMinor']:
        assert set(d[key]) <= catalog.keys(), key

    def route(kind):
        prefix = 'bba-int-' + kind
        ids = {k:prefix+'-'+k for k in ['ge','world','communication','science','wellbeing','service','ge-extra','specialized','core','major','major-electives','finance-options','outside-options','optional','free']}
        fixed = d[kind+'Fixed']
        fixed_credits, optional_credits = (21,15) if kind=='finance' else (36,18)
        required = core+ge+fixed
        groups = [
            g(ids['ge'],'วิชาศึกษาทั่วไป','General education',30),
            g(ids['world'],'ความเท่าทันโลกและสังคม (เลือก1)','World and society (choose1)',3,ids['ge'],world,isSelectablePool=True,
              exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in world]),
            g(ids['communication'],'สุนทรียะและการสื่อสาร','Aesthetics and communication',12,ids['ge'],['TU102','TU106','LAS101','EL105']),
            g(ids['science'],'คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี (เลือก1)','Mathematics, science and technology (choose1)',3,ids['ge'],science,isSelectablePool=True,
              exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in science]),
            g(ids['wellbeing'],'สุขภาวะและทักษะแห่งอนาคต','Wellbeing and future skills',6,ids['ge'],['EL125','EL295']),
            g(ids['service'],'บริการสังคมและการเรียนรู้จากการปฏิบัติ','Social service and practice',3,ids['ge'],['TU100']),
            g(ids['ge-extra'],'ศึกษาทั่วไปเลือกเพิ่มเติม','Additional eligible general education',3,ids['ge'],
              sorted(set(ge_pool+world+science)-set(required)),priority=10,excludeCourseCodes=required),
            g(ids['specialized'],'วิชาเฉพาะ','Specialized courses',99),
            g(ids['core'],'วิชาแกนร่วมบังคับ','Compulsory common core',45,ids['specialized'],core),
            g(ids['major'],'วิชาเอกบังคับ','Compulsory major courses',fixed_credits,ids['specialized'],fixed),
            g(ids['free'],'เลือกเสรีนอกสาขาวิชาเอก','Free electives outside the selected major',6,
              excludeCourseCodes=sorted(set(ge_100+ge+world+science+conditional)),excludeCoursePrefixes=['FN' if kind=='finance' else 'MK']),
        ]
        requirements = [req(prefix+'-core-required','วิชาแกนร่วมบังคับ','Compulsory common core',core,ids['core']),
                        req(prefix+'-major-required','วิชาเอกบังคับ','Compulsory major courses',fixed,ids['major'])]
        for key,values,count in [('world',world,1),('science',science,1),
                                 ('communication',['TU102','TU106','LAS101','EL105'],None),('wellbeing',['EL125','EL295'],None),('service',['TU100'],None)]:
            requirements.append(req(prefix+'-'+key+'-required','ศึกษาทั่วไปตามโครงสร้าง','General education as specified',values,ids[key],count))
        if kind=='finance':
            groups += [g(ids['major-electives'],'วิชาเอกเลือก','Major electives',18,ids['specialized']),
                       g(ids['finance-options'],'เอกเลือกในสาขาการเงิน','Finance major electives',15,ids['major-electives'],d['financeOptions'],priority=100,isSelectablePool=True),
                       g(ids['outside-options'],'เอกเลือกนอกสาขาการเงิน','Outside-finance major electives',3,ids['major-electives'],d['financeOutsideOptions'],priority=100,isSelectablePool=True)]
            optional = d['financeOutsideOptions']
        else:
            optional = sorted(set(catalog)-set(required+world+science+conditional))
        groups.append(g(ids['optional'],'วิชาเลือกหรือวิชาโท','Electives or minor',optional_credits,ids['specialized'],optional,
                        priority=20,isSelectablePool=True,allowManualOutsideCourses=kind=='marketing',excludeCourseCodes=required+conditional))

        def minor(key,th,en,minor_fixed,minor_options=None,option_credits=0):
            replaced=[ids['optional']]
            focus_groups=[g(ids['optional'],'วิชาโทและวิชาเพิ่มเติม','Minor and supplementary electives',optional_credits,ids['specialized']),
                          g(prefix+'-'+key+'-fixed','วิชาโทบังคับ','Compulsory minor courses',15-option_credits,ids['optional'],minor_fixed,priority=150)]
            focus_requirements=[req(prefix+'-'+key+'-required','วิชาโทบังคับ','Compulsory minor courses',minor_fixed,prefix+'-'+key+'-fixed')]
            if option_credits:
                focus_groups.append(g(prefix+'-'+key+'-options','วิชาโทเลือก','Minor electives',option_credits,ids['optional'],minor_options,
                                      priority=120,isSelectablePool=True,excludeCourseCodes=required+minor_fixed+conditional))
            if optional_credits>15:
                focus_groups.append(g(prefix+'-'+key+'-supplement','วิชาโทเพิ่มเติมหรือวิชาเลือก','Supplementary minor or elective courses',optional_credits-15,ids['optional'],optional,
                                      priority=20,isSelectablePool=True,allowManualOutsideCourses=True,excludeCourseCodes=required+minor_fixed+conditional))
            if kind=='finance':
                # Outside-major options cannot also satisfy the selected minor.
                replaced.append(ids['outside-options'])
                excluded=minor_fixed+(minor_options or [])
                focus_groups.append(g(ids['outside-options'],'เอกเลือกนอกสาขาการเงิน (ไม่ซ้ำวิชาโท)','Outside-finance electives not used in the minor',3,ids['major-electives'],
                                      sorted(set(d['financeOutsideOptions'])-set(excluded)),priority=100,isSelectablePool=True))
            return {'id':prefix+'-'+key,'nameTh':th,'nameEn':en,'kind':'minor','replaceRequirementGroupIds':replaced,
                    'requirementGroups':focus_groups,'requirements':focus_requirements}

        focuses=[minor('accounting-minor','วิชาโทการบัญชี','Accounting minor',d['accountingMinor'])]
        if kind=='finance':
            mk_pool=sorted({c for c in catalog if c.startswith('MK')}-{'MK201','MK211','MK312'})
            focuses.append(minor('marketing-minor','วิชาโทการตลาด','Marketing minor',['MK211','MK312'],mk_pool,9))
        else:
            fn_pool=sorted({c for c in catalog if c.startswith('FN')}-{'FN201','FN211','FN311','FN312'})
            focuses.append(minor('finance-minor','วิชาโทการเงิน','Finance minor',['FN211','FN311','FN312'],fn_pool,6))
        focuses.append({'id':prefix+'-outside-minor','nameTh':'วิชาโทอื่นที่เลือก (ต้องตรวจโครงสร้างโท)','nameEn':'Other selected minor (verify its complete structure)',
                        'kind':'minor','replaceRequirementGroupIds':[ids['optional']],
                        'requirementGroups':[g(ids['optional'],'วิชาโทที่เลือกและวิชาเพิ่มเติม','Selected minor and supplementary electives',optional_credits,ids['specialized'],excludeCourseCodes=required+conditional)]})
        note='International BBA2566 single-major135: GE30+common core45+compulsory '+kind+str(fixed_credits)+(' +major electives18(finance15+outside3)' if kind=='finance' else '')+' +electives/minor'+str(optional_credits)+'+free6. Choose the specific major. The two official structure sheets agree with the full curriculum; Marketingp3 is updated May1,2025. GE chooses TU101/109 and TU103/107 plus an unused eligible GE course3. Named accounting/marketing/finance minors require their fixed courses and their specified15-credit structure; Marketing adds3 supplementary credits to its18-credit slot. Other minors require their complete approved structure. Outside-finance options cannot overlap the selected minor or another elective block. Free electives exclude the selected major and GE100. BA335 is only for incoming foreign exchange students. FN281 earns no credit when the specified earlier/concurrent BA202/FN453/FN312/AC318/LA336/insurance courses apply; FN421 earns no credit after AC413. These conditional restrictions, grades/GPA, prerequisite enrolment, ACC approval, outside-course approval, language, transfer and double-major150–159 rules still require confirmation from the applicable transcript/cohort. Incomplete-minor conversion requires at least9 minor credits.'
        return {'id':prefix,'nameTh':'เอกการเงิน' if kind=='finance' else 'เอกการตลาด','nameEn':kind.title()+' major',
                'totalCredits':135,'sourceDocument':d['sourceDocument'],'sourceUrl':'https://bba.tbs.tu.ac.th/coursestructure.php',
                'courseCategoryReview':{'requiredCourseCodes':required,'excludeCourseCodes':conditional},
                'requirementGroups':groups,'requirements':requirements,'focusOptions':focuses,'useExplicitRequirementGroupsOnly':True,
                'sourceNoteEn':note,
                'sourceNoteTh':'หลักสูตรนานาชาติ2566 เอกเดี่ยว135หน่วยกิต: GE30 แกนร่วม45 เอกบังคับ'+str(fixed_credits)+(' เอกเลือก18(ในสาขา15/นอกสาขา3)' if kind=='finance' else '')+' เลือก/โท'+str(optional_credits)+' เสรี6 เลือกเอกให้ตรง ใบโครงสร้างการตลาดหน้า3ปรับ1พ.ค.2568 วิชาโทบัญชี/การตลาด/การเงินต้องครบวิชาบังคับและโครงสร้าง15หน่วยกิต; เอกการตลาดเพิ่มเลือกอีก3ให้ครบช่อง18 วิชาโทอื่นต้องตรวจครบโครงสร้าง เอกเลือกนอกการเงินห้ามซ้ำวิชาโทหรือช่องเลือกอื่น เสรีห้ามวิชาในเอกและGE100 BA335เฉพาะนักศึกษาแลกเปลี่ยนจากต่างประเทศ FN281/FN421มีเงื่อนไขไม่นับหน่วยกิตเมื่อเคยเรียน/เรียนพร้อมวิชาที่ระบุ ต้องตรวจประวัติ เกรด GPA วิชาบังคับก่อน ACC การอนุมัติวิชานอก ภาษา เทียบโอน รุ่นเข้า และเอกคู่150–159แยก โทไม่ครบจะเปลี่ยนนับเลือกได้เมื่อเรียนโทแล้วอย่างน้อย9หน่วยกิต'}

    routes=[route('finance'),route('marketing')]
    out={}
    for pid,selected in [('business-9525c8bcfc03',routes[:1]),('business-a1b0dc37f6cf',routes[1:]),('business-f78c3d202bbe',routes)]:
        first=selected[0]
        out[pid]={k:first[k] for k in ['totalCredits','requirementGroups','requirements','focusOptions','useExplicitRequirementGroupsOnly','sourceNoteEn','sourceNoteTh']}
        out[pid].update(curriculumYear='2566',nonCreditCourseCodes=conditional,
                        courseCategoryReview={'requiredCourseCodes':core+ge if len(selected)>1 else first['courseCategoryReview']['requiredCourseCodes'],
                                              'excludeCourseCodes':conditional})
        if len(selected)>1:
            out[pid]['pathways']=selected
            out[pid]['sourceNoteEn']+=' Initial view:Finance; choose the studied major.'
            out[pid]['sourceNoteTh']+=' ค่าเริ่มต้นเอกการเงิน โปรดเลือกเอกที่ศึกษา'
    for program in out.values():
        for view in [program, *program.get('pathways', [])]:
            view['sourceNoteEn'] += ' Own p94 reserves BA291 for non-TBS students and refuses AC291 credits to TBS students; both are excluded from these BBA degree credits, including manual outside electives.'
            view['sourceNoteTh'] += ' หน้า94 กำหนด BA291 สำหรับนักศึกษานอกคณะ และ AC291 ไม่นับหน่วยกิตให้นักศึกษาในคณะ จึงไม่ให้นับสองวิชานี้ในปริญญา BBA แม้จัดเข้าวิชาเลือกนอกด้วยตนเอง'
    return out

"""Four BC international majors, own revised2566 PDFpp12,14–24,68."""

def build_business_communication_requirements(rows,g,req):
    doc='Liberal-Arts/BA-Business-Communication-2021-Current.pdf';catalog={c['code']:c for c in rows[doc]}
    prefixes=('EB','CB','JB','KB');ge=sorted(c for c in catalog if not c.startswith(prefixes))
    ge_fixed='AS287 LAS101 TU107 TU201 TU100'.split()
    core='EB100 EB101 EB102 EB103 EB104 EB200 EB201 EB202 EB300 EB301'.split()
    majors=[('english','liberal-arts-6b72ecfbffe7','EB','ภาษาอังกฤษเชิงธุรกิจ','Business English','EB150 EB230 EB250 EB260 EB350 EB351 EB360 EB361 EB390 EB391 EB470 EB480 EB490'.split()),
            ('chinese','liberal-arts-4c617d4ab779','CB','ภาษาจีนเชิงธุรกิจ','Business Chinese','CB110 CB111 CB130 CB131 CB210 CB211 CB270 CB271 CB310 CB311 CB312 CB350 CB480'.split()),
            ('japanese','liberal-arts-421ed5f7b08c','JB','ภาษาญี่ปุ่นเชิงธุรกิจ','Business Japanese','JB110 JB111 JB130 JB131 JB210 JB211 JB230 JB231 JB310 JB311 JB330 JB370 JB480'.split()),
            ('korean','liberal-arts-831f11f1ecac','KB','ภาษาเกาหลีเชิงธุรกิจ','Business Korean','KB110 KB111 KB130 KB131 KB210 KB211 KB230 KB231 KB310 KB311 KB330 KB410 KB480'.split())]
    assert len(catalog)==153 and len(ge)==39 and sum(catalog[c]['credits'] for c in core)==30
    out={}
    for suffix,program,prefix,th,en,major_fixed in majors:
        p='bc-'+suffix;fixed=ge_fixed+core+major_fixed
        own_electives=sorted(c for c in catalog if c.startswith(prefix) and c not in core+major_fixed)
        options=sorted(c for c in catalog if c not in ge+core+major_fixed) if suffix=='english' else own_electives
        included=list(catalog) if suffix=='english' else ge+core+major_fixed+own_electives
        assert len(major_fixed)==13 and sum(catalog[c]['credits'] for c in major_fixed)==42
        assert len(own_electives)==(16 if suffix=='english' else 12)
        groups=[g(p+'-ge','ศึกษาทั่วไป','General education',30,cs=ge,priority=70,isSelectablePool=True),
                g(p+'-specialized','วิชาเฉพาะ','Specialized courses',90),
                g(p+'-core','วิชาแกนครบ10วิชา','All ten shared core courses',30,p+'-specialized',core,priority=150),
                g(p+'-major',th,en,60,p+'-specialized'),
                g(p+'-compulsory','วิชาเอกบังคับครบ13วิชา','All thirteen major compulsory courses',42,p+'-major',major_fixed,priority=150),
                g(p+'-electives','วิชาเอกเลือก6วิชา','Six major elective courses',18,p+'-major',options,priority=100,isSelectablePool=True,requiredCourses=6),
                g(p+'-free','วิชาเลือกเสรี','Free electives',12,cs=[c for c in included if c not in fixed],priority=20,allowManualOutsideCourses=True,excludeCourseCodes=[f'TU{n}' for n in range(100,200)])]
        requirements=[req(p+'-ge-fixed','ศึกษาทั่วไปบังคับ5วิชา','Five fixed general education courses',ge_fixed,p+'-ge'),
                      req(p+'-core-required','วิชาแกนบังคับครบ10วิชา','All ten core courses',core,p+'-core'),
                      req(p+'-major-required','วิชาเอกบังคับครบ13วิชา','All thirteen major compulsory courses',major_fixed,p+'-compulsory'),
                      req(p+'-elective-count','วิชาเอกเลือกครบ6วิชา','Six major elective courses',options,p+'-electives',6)]
        assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==132
        entry={'curriculumYear':'2566','totalCredits':132,'sourceDocument':doc,'useExplicitRequirementGroupsOnly':True,'requirementGroups':groups,'requirements':requirements,'focusOptions':[],
               'courseCategoryReview':{'requiredCourseCodes':fixed,'includeCourseCodes':included}}
        entry['sourceNoteTh']='หลักสูตรปรับปรุง2566/2023รวม132=GE30(บังคับAS287 LAS101 TU107 TU201 TU100รวม15และเลือกอีก15)+เฉพาะ90(แกน10วิชา30+เอกบังคับ13วิชา42+เอกเลือก6วิชา18)+เสรี12 เอกอังกฤษเลือกวิชาในหัวข้อเอกจีน/ญี่ปุ่น/เกาหลีเป็นเอกเลือกได้ตามเงื่อนไขภาษา วิชาบังคับก่อนและการอนุมัติ เอกอื่นใช้รายวิชาเลือกของตน เสรีห้ามเฉพาะGEรหัสTUระดับ100 ไม่ใช่ห้ามGEระดับ100ทุกวิชา การจัดระดับอาจให้ACCที่ได้รับหน่วยกิต:จีนCB110+CB130 หรือเพิ่มCB111 หรือเพิ่มCB131;ญี่ปุ่นJB110 หรือเพิ่มJB111 แล้วJB210 แล้วJB211;เกาหลีKB110 หรือเพิ่มKB111 แล้วKB210 แล้วKB211 ต้องมีหลักฐานอนุมัติ ไม่ลดเกณฑ์132 ฝึกงานEB/CB/JB/KB480มี6หน่วยกิต ยังต้องตรวจGPA≥2และเงื่อนไขมหาวิทยาลัย ชื่อEB391/EB490ในRegistrarสลับกับตารางและคำอธิบายPDFจึงคงชื่อPDFและรอยืนยัน วิชา396จากRegistrarยังไม่พบเอกสารแก้ไขหลักสูตร หลักสูตร2570แบบ125/146เป็นคนละรุ่น'
        entry['sourceNoteEn']='Own revised2566/2023 curriculum132=GE30(fixed AS287 LAS101 TU107 TU201 TU100:15 plus choices15)+specialized90(ten core courses30+thirteen major compulsory courses42+six electives18)+free12. English may use courses in the Chinese/Japanese/Korean major sections as major electives, subject to language, prerequisites and approval; other majors use their own published elective pools. Free electives exclude only TU100-level GE, not all100-level GE. Approved placement ACC awards credit: Chinese CB110+CB130, optionally adding CB111 then CB131; Japanese JB110, optionally adding JB111 then JB210 then JB211; Korean KB110, optionally adding KB111 then KB210 then KB211. Evidence of ACC is required; the132-credit degree target does not shrink. Each480 internship is6. GPA>=2 and other program/university conditions require separate checks. Registrar swaps EB391/EB490 titles relative to both PDF table and definitions; PDF names retained pending faculty clarification. OwnRegistrar396 electives lack a located approved amendment. Future2570 single125/dual146 is a different curriculum.'
        out[program]=entry
    return out

"""Biotechnology2566: own four-track structure and elective limits, PDFpp13–25."""

def build_biotechnology_requirements(rows,g,req,ge_100):
    doc='Science-and-Technology/BSc-Biotechnology-2566-Faculty.pdf';p='biotech'
    ge='TU109 LAS101 EL105 TU155 TU156 BT116 SC121 EL296'.split()
    wellbeing='TU201 TU202 TU209'.split();service='TU100 TU200 TU221 TU222'.split()
    foundation='SC111 SC112 SC122 SC135 SC161 SC162 SC171 SC172 SC185 MA218 MA209'.split()
    fixed='BT201 BT202 BT231 BT242 BT243 BT251 BT252 BT282 BT284 BT332 BT344 BT345 BT352 BT355 BT440 BT450 BT491 BT492 BT493 BT494 BT495'.split()
    outside='CM206 CM227'.split();statistics='ST338 ST431'.split()
    options='BT206 BT207 BT246 BT256 BT306 BT308 BT309 BT317 BT329 BT349 BT357 BT358 BT366 BT367 BT368 BT369 BT378 BT379 BT406 BT407 BT416 BT417 BT418 BT419 BT427 BT436 BT437 BT438 BT439 BT446 BT448 BT457 BT459 BT466 BT467 BT486 BT488'.split()
    tracks=[('industrial','เทคโนโลยีชีวภาพอุตสาหกรรม','Industrial biotechnology','BT336 BT337 BT338 BT376 BT377 BT476 BT477 BT487 BT478'.split()),
            ('plant','เทคโนโลยีชีวภาพพืช','Plant biotechnology','BT307 BT359 BT326 BT327 BT426 BT449'.split()),
            ('bioinformatics','เทคโนโลยีชีวภาพชีวสารสนเทศศาสตร์','Bioinformatics biotechnology','BT307 BT359 BT346 BT347 BT348 BT447'.split()),
            ('bioresources','ทรัพยากรชีวภาพและการประยุกต์','Bioresources and applications','BT307 BT359 BT316 BT318 BT319 BT456'.split())]
    catalog={c['code']:c for c in rows[doc]};all_fixed=ge+foundation+fixed+outside
    assert len(all_fixed)==42
    for cs,total in [(ge,24),(foundation,23),(fixed,38),(outside,8)]+[(t[3],18) for t in tracks]:
        assert sum(catalog[c]['credits'] for c in cs)==total,(cs,total)
    def route(track):
        id,th,en,cs=track
        groups=[g(p+'-ge','วิชาศึกษาทั่วไป','General education',30),
                g(p+'-ge-fixed','ศึกษาทั่วไปบังคับ8วิชา','Eight compulsory GE courses',24,p+'-ge',ge,priority=140)]
        requirements=[req(p+'-ge-required','ศึกษาทั่วไปบังคับครบ8วิชา','All eight compulsory GE courses',ge,p+'-ge-fixed')]
        for suffix,th2,en2,choices in [('wellbeing','สุขภาวะเลือก1วิชา','One wellbeing course',wellbeing),('service','บริการสังคมเลือก1วิชา','One service course',service)]:
            groups.append(g(p+'-ge-'+suffix,th2,en2,3,p+'-ge',choices,priority=130,isSelectablePool=True,
                            exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in choices]))
            requirements.append(req(p+'-ge-'+suffix+'-required',th2,en2,choices,p+'-ge-'+suffix,1))
        groups += [g(p+'-specialized','วิชาเฉพาะ','Specialized courses',98),
                   g(p+'-foundation','พื้นฐานวิทยาศาสตร์และคณิตศาสตร์','Science and mathematics foundation',23,p+'-specialized',foundation,priority=140),
                   g(p+'-fixed','วิชาบังคับในสาขา','Compulsory major courses',38,p+'-specialized',fixed,priority=140),
                   g(p+'-outside','วิชาบังคับเลือกนอกสาขา','Required outside courses',11,p+'-specialized'),
                   g(p+'-outside-fixed','เคมีบังคับ2วิชา','Two compulsory chemistry courses',8,p+'-outside',outside,priority=140),
                   g(p+'-statistics','สถิติเลือก1วิชา','One statistics alternative',3,p+'-outside',statistics,priority=130,isSelectablePool=True,
                     exclusiveCourseGroups=[{'nameTh':c,'nameEn':c,'courseCodes':[c]} for c in statistics]),
                   g(p+'-electives','วิชาเลือกตามแขนงและเพิ่มเติม','Track and additional electives',26,p+'-specialized'),
                   g(p+'-track','รายวิชาตามแขนง: '+th,'Track courses: '+en,18,p+'-electives',cs,priority=140),
                   g(p+'-additional','วิชาเลือกในสาขาหรือนอกสาขาที่ได้รับอนุมัติ','Listed major or approved outside electives',8,p+'-electives',options,priority=110,
                     isSelectablePool=True,allowManualOutsideCourses=True,manualOutsideCourseLevels=[300,400],
                     excludeCourseCodes=all_fixed+cs+wellbeing+service+statistics),
                   g(p+'-free','วิชาเลือกเสรี','Free electives',6,allowManualOutsideCourses=True,
                     excludeCourseCodes=list(dict.fromkeys(ge_100+['BT116','SC121'])))]
        for suffix,th2,en2,choices in [('foundation','พื้นฐานครบ11วิชา','All eleven foundation courses',foundation),
                                      ('fixed','บังคับในสาขาครบ21วิชา','All21 compulsory major courses',fixed),
                                      ('outside-fixed','เคมีบังคับครบ2วิชา','Both required chemistry courses',outside),
                                      ('track','รายวิชาตามแขนงครบ','All published track courses',cs)]:
            requirements.append(req(p+'-'+suffix+'-required',th2,en2,choices,p+'-'+suffix))
        requirements.append(req(p+'-statistics-required','เลือกST338หรือST431','Choose ST338 or ST431',statistics,p+'-statistics',1))
        assert sum(x['requiredCredits'] for x in groups if not x.get('parentId'))==134
        return {'id':p+'-'+id,'nameTh':th,'nameEn':en,'totalCredits':134,'requirementGroups':groups,'requirements':requirements,
                'courseCategoryReview':{'requiredCourseCodes':all_fixed+cs}}
    result=route(tracks[0]);result.pop('id');result.pop('nameTh');result.pop('nameEn')
    result.update(totalCredits=134,curriculumYear='2566',sourceDocument=doc,useExplicitRequirementGroupsOnly=True,
                  courseCategoryReview={'requiredCourseCodes':all_fixed},pathways=[route(t) for t in tracks])
    result['sourceNoteTh']='โครงสร้าง2566รวม134=GE30+เฉพาะ98(พื้นฐาน23+บังคับ38+นอกสาขา11+แขนง18+เลือกเพิ่ม8)+เสรี6 GEบังคับ8วิชา24 เลือกสุขภาวะ1และบริการสังคม1อย่างละ3 นอกสาขาCM206/CM227และST338หรือST431 เลือกหนึ่งใน4แขนง วิชาเลือกเพิ่มใช้รายชื่อ2.4.5หรือวิชา3XX/4XXหลักสูตรอื่นในคณะวิทยาศาสตร์ฯที่เปิดให้เอกอื่นและได้รับการยืนยันสิทธิ BT426เป็น2 BT466เป็น3 BT491เป็น1 วัดผลS/Uฝึกอย่างน้อย180ชั่วโมง GEระดับ100ห้ามเป็นเสรี PDFหน้า83ระบุจบ138ขัดกับโครงสร้าง134และเว็บสาขาปัจจุบันที่ระบุ2566=134 ต้องยืนยันแก้ไขก่อนรับรองการจบ แขนงชีวสารสนเทศ/ทรัพยากรใช้คำว่าควรศึกษาต่างจากต้องศึกษาในอีกสองแขนง ต้องตรวจการอนุมัติทดแทน GPA≥2 ภาษา รุ่นและเงื่อนไขจบอื่น'
    result['sourceNoteEn']='Own2566 structure:134=GE30+specialized98(foundation23+major38+outside11+track18+additional8)+free6. GE has eight fixed courses24, one wellbeing3 and one service3. Outside requirements are CM206, CM227 and one of ST338/ST431. Choose one of four18-credit tracks. Additional8 uses the explicit section2.4.5 list or approved300/400-level courses in other Science and Technology curricula open to outside majors; manual placement requires that approval. Listed BT200-level options remain eligible. Do not automatically import the outside-student minor or definition-only codes. BT426=2; BT466=3. BT491 has a printed1credit, S/U assessment and minimum180hours; its English definition says no credit, another wording discrepancy requiring confirmation. Free electives exclude100-level GE. PDFp83 says138 for graduation, conflicting with the134 structure and the current official department page explicitly listing2566 as134. The graduation total needs an approved correction before certification. The introduction requires one track, while bioinformatics/bioresources use should study instead of must in their course lists; approved substitutions need confirmation. GPA>=2, S in BT491, hours, language, cohort and other graduation conditions remain separate checks. The newly linked2570 document has a blank council-approval entry and is not substituted for2566.'
    for path in result['pathways']:path.update(sourceNoteTh=result['sourceNoteTh'],sourceNoteEn=result['sourceNoteEn'])
    return {'science-9c9a707faab9':result}

"""Rebuild field-reviewed Study Report rules from the current course catalog.

Run after generate-curriculum-courses.py --reviewed-only. The manual choices
below come from the sources recorded in curriculum-source-reviews.json and
in docs/curriculum-audit/reviews.json; these are not a complete certification.
Usage: python scripts/generate-reviewed-curriculum-requirements.py
"""
import json,re
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parents[1]
raw=json.loads((root/"src/data/curriculum-courses.json").read_text(encoding="utf-8"))
rows={name:doc["courses"] for name,doc in raw["documents"].items()}
def codes(doc,fn):return sorted({c["code"] for c in rows[doc] if c["code"] and fn(c)})

ge_reference="Official-Web-Source-Pages/Registrar-Science-Environmental-Science-2566.html"
ge_pool=codes(ge_reference,lambda c:(c["groupTh"] or "").startswith("1."))
ge_100=[c for c in ge_pool if re.fullmatch(r"[A-Z]+1\d{2}",c)]
def g(id,th,en,credits,parent=None,cs=None,priority=50,**kw):
 d={"id":id,"nameTh":th,"nameEn":en,"requiredCredits":credits}
 if parent:d["parentId"]=parent
 if cs:d.update(courseCodes=cs,matchPriority=priority)
 return d|kw
def req(id,th,en,cs,group,count=None):
 d={"id":id,"nameTh":th,"nameEn":en,"type":"courses","courseCodes":cs,"groupId":group}
 if count is not None:d["requiredCourses"]=count
 return d
def option(id,th,en,cs):return {"nameTh":th,"nameEn":en,"courseCodes":cs}
data={}
# Law: 25 fixed courses (71 credits) plus one of three practical courses (3).
d="Law/LLB-Regular-2566.pdf"
fixed=codes(d,lambda c:c["category"]=="required" and c["code"]!="LA150" and c["code"].startswith("LA"))
practice=["LA470","LA471","LA472"]
general=["LA150","TU103","TU100","TU102","TU106","LAS101","EL105"]
groups=[
 g("law-regular-general","วิชาศึกษาทั่วไป","General education",30,cs=general,coursePrefixes=["TU","LAS","EL"],priority=10),
 g("law-regular-specialized","วิชาเฉพาะ","Specialized courses",92),
 g("law-regular-core","วิชาแกน","Core courses",74,"law-regular-specialized",fixed+practice),
 g("law-regular-electives","วิชาเลือกทางกฎหมาย","Law electives",18,"law-regular-specialized",codes(d,lambda c:c["category"]=="elective"),isSelectablePool=True),
 g("law-regular-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[
 req("law-regular-fixed","วิชาแกนบังคับ","Compulsory core courses",fixed,"law-regular-core"),
 req("law-regular-practice","วิชาแกนภาคปฏิบัติ (เลือก 1 วิชา)","Practical core (choose 1)",practice,"law-regular-core",1),
 req("law-regular-ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",["LA150","TU103","TU100"],"law-regular-general"),
 req("law-regular-ge-communication","หมวดสุนทรียะและการสื่อสาร (เลือก 1 วิชา)","Aesthetics and communication (choose 1)",["TU102","TU106","LAS101","EL105"],"law-regular-general",1)]
for id in ["law-847d8d25bfdf","law-93b780c4a1fb"]:
 data[id]={"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร 2566: วิชาแกนบังคับ 71 หน่วยกิต และเลือก LA470/LA471/LA472 อีก 3 หน่วยกิต วิชาเลือกทางกฎหมาย 18 หน่วยกิตอาจมีเงื่อนไขเพิ่มเติมตามสาขาความเชี่ยวชาญที่เลือก ต้องตรวจวิชาศึกษาทั่วไปครบทั้ง 5 หมวด",
 "sourceNoteEn":"2566 curriculum: 71 compulsory core credits plus one of LA470/LA471/LA472 (3 credits). The 18-credit law elective block has additional conditions if a legal specialization is selected. General education must cover all five categories."}
# Economics: four alternative pairs are not eight compulsory courses.
d="Economics/BEcon-Thai-2566.pdf"
fixed=["EC211","EC212","EC215","EC311","EC312","EL241","EL341"]
pairs=[["MA211","MA216"],["ST211","ST216"],["EC320","EC421"],["EC325","EC425"]]
designated=["EC404","EC406","EC460"]
seminar=["EC409","EC439","EC449","EC459","EC469","EC470","EC479","EC489","EC490","EC499","EC500"]
field=codes(d,lambda c:c["code"].startswith("EC") and int(c["code"][2:])>=400 and c["code"]!="EC500")
elective=codes(d,lambda c:c["category"]=="elective")
groups=[
 g("econ-ge","วิชาศึกษาทั่วไป","General education",30,coursePrefixes=["TU","EL","LAS"],priority=10),
 g("econ-specialized","วิชาเฉพาะ","Specialized courses",71),
 g("econ-core","วิชาบังคับ","Compulsory courses",35,"econ-specialized",fixed+sum(pairs,[]),priority=100),
 g("econ-designated","วิชาบังคับเลือก","Designated electives",3,"econ-specialized",designated,priority=100,isSelectablePool=True),
 g("econ-field","วิชาเฉพาะด้าน","Field courses",30,"econ-specialized"),
 g("econ-field-400","วิชาบังคับเฉพาะด้าน (เลือก 21 หน่วยกิต)","Field options at 400 level or above",21,"econ-field",field,isSelectablePool=True),
 g("econ-field-electives","วิชาเลือกเฉพาะด้าน","Field electives",9,"econ-field",elective,isSelectablePool=True),
 g("econ-seminar","วิชาสัมมนาหรือปริญญานิพนธ์","Seminar or honors thesis",3,"econ-specialized",seminar,priority=80,isSelectablePool=True),
 g("econ-minor","วิชาโทหรือวิชาเลือก","Minor or electives",24,
   excludeCourseCodes=ge_100,excludeCoursePrefixes=["EC"]),
 g("econ-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=ge_100)]
requirements=[req("econ-fixed","วิชาบังคับร่วม","Compulsory common courses",fixed,"econ-core")]
for i,p in enumerate(pairs):
 requirements.append(req(f"econ-alternative-{i}","วิชาบังคับ (เลือก 1 วิชา)","Compulsory alternative (choose 1)",p,"econ-core",1))
requirements += [
 req("econ-ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",["TU100","TU101","TU106"],"econ-ge"),
 req("econ-ge-math","หมวดวิทยาศาสตร์ (เลือก 1 วิชา)","Science category (choose 1)",["TU103","TU107"],"econ-ge",1),
 req("econ-ge-wellbeing","หมวดสุขภาวะ (เลือก 1 วิชา)","Well-being category (choose 1)",["TU108","EL295"],"econ-ge",1)]
data["economics-29f0bed123fa"]={"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร 2566 กำหนดทางเลือก 4 คู่ในวิชาบังคับ และวิชาเฉพาะด้านเป็นกลุ่มให้เลือกตามหน่วยกิต วิชาโท/วิชาเลือกและวิชาเลือกเสรีห้ามนับวิชาศึกษาทั่วไประดับ 100 วิชาโท/วิชาเลือกต้องเป็นวิชานอกคณะเศรษฐศาสตร์ และวิชาเลือกนอกคณะได้ไม่เกิน 2 คณะ ต้องตรวจโครงสร้างวิชาโท การอนุมัติวิชานอก เกรดและ GPA ตามหลักสูตร รายวิชาหนึ่งนับซ้ำหลายกลุ่มไม่ได้",
 "sourceNoteEn":"The 2566 compulsory block includes four alternative pairs. Field courses are credit-based choice pools. Own p21 excludes 100-level GE from minor/elective and free blocks; minor/electives must be outside Economics. The elective route permits at most two faculties. Complete minor structure, faculty count, outside-course approval, grades and GPA still need separate checks. Foreign-language GE is permitted as free credit subject to the same 100-level exclusion. A course cannot count in multiple groups."}
# Thai Studies: registered2566 credit cells resolve THS404; brochure discrepancies remain visible.
d="PBIC/Curriculum-2023-Thai-Studies-Program.pdf"
core=["PD201","PD202","PD203","PD204"]
major=codes(d,lambda c:c["category"]=="required" and c["code"].startswith("THS"))
options=codes(d,lambda c:c["category"]=="choice" and c["code"].startswith("THS") and c["code"] not in ["THS403","THS404"])
minor=codes(d,lambda c:c["category"]=="elective")
groups=[
 g("ths-ge","วิชาศึกษาทั่วไป","General education",30),
 g("ths-ge-fixed","วิชาศึกษาทั่วไปบังคับ7วิชา","Seven fixed GE courses",21,"ths-ge",["PD101","PD102","PD103","PD104","TU100","TU101","TU103"],priority=120),
 g("ths-ge-aesthetics","สุนทรียะและการสื่อสารเลือก2จาก3","Two of three aesthetics/communication courses",6,"ths-ge",["TU106","LAS101","EL105"],priority=100,isSelectablePool=True,
   exclusiveCourseGroups=[option("ths-ge-pair", " / ".join(cs)," / ".join(cs),cs) for cs in [["TU106","LAS101"],["TU106","EL105"],["LAS101","EL105"]]]),
 g("ths-ge-wellbeing","สุขภาวะเลือก1จาก2","One of two well-being courses",3,"ths-ge",["TU108","EL295"],priority=100,isSelectablePool=True),
 g("ths-specialized","วิชาเฉพาะ","Specialized courses",75),
 g("ths-core","วิชาแกน","Core courses",12,"ths-specialized",core),
 g("ths-major","วิชาไทยศึกษาบังคับ","Thai Studies compulsory courses",30,"ths-specialized",major),
 g("ths-major-electives","วิชาเลือกเอก","Major electives",27,"ths-specialized",options,isSelectablePool=True),
 g("ths-internship","ฝึกงานหรือโครงการวิจัย","Internship or research project",6,"ths-specialized",["THS403","THS404"],isSelectablePool=True),
 g("ths-minor","วิชาเลือกหรือวิชาโท","Elective or minor",18,cs=minor,isSelectablePool=True),
 g("ths-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[
 req("ths-fixed-ge","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",["PD101","PD102","PD103","PD104","TU100","TU101","TU103"],"ths-ge-fixed"),
 req("ths-ge-two","วิชาศึกษาทั่วไป (เลือก 2 วิชา)","General education (choose 2)",["TU106","LAS101","EL105"],"ths-ge-aesthetics",2),
 req("ths-ge-one","วิชาศึกษาทั่วไป (เลือก 1 วิชา)","General education (choose 1)",["TU108","EL295"],"ths-ge-wellbeing",1),
 req("ths-core-required","วิชาแกนบังคับ","Compulsory core",core,"ths-core"),
 req("ths-major-required","วิชาไทยศึกษาบังคับ","Thai Studies compulsory courses",major,"ths-major"),
 req("ths-internship-choice","ฝึกงานหรือวิจัย (เลือก 1 วิชา)","Internship or research (choose 1)",["THS403","THS404"],"ths-internship",1)]
data["pbic-318f75fcdaa2"]={"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร2566 รวม129 ทะเบียนของหลักสูตรระบุTHS403และTHS404วิชาละ6หน่วยกิต ตรงกับกลุ่มฝึกงาน/วิจัย6 จึงใช้THS404=6พร้อมเก็บข้อขัดแย้งโบรชัวร์ที่พิมพ์3 เพิ่มGBP300–307จากทะเบียนเป็นตัวเลือกโท/เลือก ไม่บังคับทุกคน LAS101อยู่ในโบรชัวร์/เว็บไซต์แต่ไม่มีในทะเบียน ต้องยืนยันรุ่น/ประกาศแก้ไข วิชาโทภาษาไทยสำหรับนักศึกษาต่างชาติบางกลุ่มกำหนด24ต่างจากกลุ่มมาตรฐาน18 และกลุ่มภาษาจีนมีเงื่อนไขHSK4",
 "sourceNoteEn":"2566 curriculum129. The exact-program Registrar lists THS403 and THS404 as6credits each, matching the6-credit internship/research block; the report uses registeredTHS4046 while retaining that the brochure prints THS404 as3credits. Added GBP300–307 as elective/minor options, not universal requirements. LAS101 remains a faculty-brochure/website option despite absence from Registrar; confirm the applicable amendment/cohort. The eligible international-student Thai minor requires24credits versus the standard18block, and Chinese-language options have HSK4 and Chinese-taught/minor restrictions. Full minor, outside-course and graduation eligibility remains conditional."}
# Sports Science: 12 foundation + 61 compulsory + 11 electives + 8 skills.
d="Allied-Health/BSc-Sports-Science-Exercise-2566.pdf"
ge_specs=[("global","ความเท่าทันโลกและสังคม","Global and social awareness",6,"ความเท่าทัน"),
 ("communication","สุนทรียะและการสื่อสาร","Aesthetics and communication",6,"สุนทรียะ"),
 ("science","คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี","Mathematics, science and technology",6,"คณิตศาสตร์"),
 ("wellbeing","สุขภาวะและทักษะแห่งอนาคต","Well-being and future skills",9,"สุขภาวะ"),
 ("service","บริการสังคมและการเรียนรู้จากการปฏิบัติ","Service and experiential learning",3,"บริการสังคม")]
groups=[g("sports-ge","วิชาศึกษาทั่วไป","General education",30)]
for suffix,th,en,n,key in ge_specs:
 groups.append(g("sports-ge-"+suffix,th,en,n,"sports-ge",codes(d,lambda c:key in (c["groupTh"] or "") and c["page"]<=9),isSelectablePool=True))
foundation=codes(d,lambda c:c["category"]=="required" and c["code"].startswith("SC"))
major=codes(d,lambda c:c["category"]=="required" and c["code"].startswith("SN"))
groups += [
 g("sports-specialized","วิชาเฉพาะ","Specialized courses",92),
 g("sports-foundation","วิชาพื้นฐานทางวิทยาศาสตร์","Science foundation",12,"sports-specialized",foundation),
 g("sports-major","วิชาพื้นฐานวิทยาศาสตร์การกีฬาและการออกกำลังกาย","Sports and exercise science",80,"sports-specialized"),
 g("sports-compulsory","วิชาบังคับ","Compulsory courses",61,"sports-major",major),
 g("sports-electives","วิชาเลือก","Electives",11,"sports-major",codes(d,lambda c:c["category"]=="elective"),isSelectablePool=True),
 g("sports-skills","ทักษะกีฬาและการออกกำลังกาย","Sports and exercise skills",8,"sports-major",codes(d,lambda c:c["code"].startswith("SN") and c["category"]=="choice"),isSelectablePool=True),
 g("sports-free","วิชาเลือกเสรี","Free electives",6)]
data["allied-health-992087c7606e"]={"requirementGroups":groups,"requirements":[
 req("sports-foundation-required","วิชาพื้นฐานทางวิทยาศาสตร์","Science foundation",foundation,"sports-foundation"),
 req("sports-compulsory-required","วิชาบังคับ","Compulsory courses",major,"sports-compulsory")],
 "sourceNoteTh":"หลักสูตร 2566: วิชาศึกษาทั่วไป 30 วิชาเฉพาะ 92 และเลือกเสรี 6 หน่วยกิต SN473 มี 9 หน่วยกิต กลุ่มทักษะกีฬาเลือกให้ครบ 8 หน่วยกิต ไม่ได้บังคับเรียนทุกรายวิชา",
 "sourceNoteEn":"2566 curriculum: 30 GE, 92 specialized and 6 free-elective credits. SN473 is 9 credits. Choose 8 credits from the sports-skills pool; its courses are not all compulsory."}
# Innovation: Registrar course identities cross-checked with 2566 forms for cohorts 66–69.
for pid,short,reg,core_n,opt_n,free_n in [
 ("innovation-2eac5abf179c","dx","10021407",78,15,6),
 ("innovation-39d937f94575","bmci","10021406",66,24,9),
 ("innovation-9bedd0a34865","bsi","10021408",81,12,6)]:
 d=f"Official-Web-Source-Pages/Registrar-Innovation-{reg}.html"
 core=codes(d,lambda c:c["category"]=="required")
 ge=codes(d,lambda c:(c["groupTh"] or "").startswith("1."))
 groups=[g(short+"-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge,priority=10),
  g(short+"-specialized","วิชาเฉพาะ","Specialized courses",core_n+opt_n),
  g(short+"-core","วิชาบังคับ","Compulsory courses",core_n,short+"-specialized",core),
  g(short+"-free","วิชาเลือกเสรี","Free electives",free_n)]
 requirements=[req(short+"-core-required","วิชาบังคับ","Compulsory courses",core,short+"-core")]
 if short=="bmci":
  language_groups=defaultdict(list)
  for c in rows[d]:
   if (c["groupTh"] or "").startswith("2.2."):language_groups[c["groupTh"]].append(c["code"])
  languages=[option(k,k,re.sub(r"^2\.2\.\d+\s*","",k),sorted(v)) for k,v in language_groups.items()]
  language_codes=sorted({c for r in languages for c in r["courseCodes"]})
  groups.extend([
   g("bmci-language","ภาษาและวัฒนธรรม (เลือก 1 กลุ่ม)","Language and culture (choose 1 sequence)",9,"bmci-specialized",language_codes,isSelectablePool=True,exclusiveCourseGroups=languages),
   g("bmci-electives","วิชาเลือกในสาขา","Major electives",15,"bmci-specialized",codes(d,lambda c:(c["groupTh"] or "").startswith("2.3.")),isSelectablePool=True)])
  # BMCI's GE list totals 30 credits, with TU201/TU108 as alternatives.
  fixed_ge=[c for c in ge if c not in ["TU201","TU108"]]
  requirements.extend([req("bmci-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",fixed_ge,"bmci-ge"),
   req("bmci-ge-wellbeing","หมวดสุขภาวะ (เลือก 1 วิชา)","Well-being (choose 1)",["TU201","TU108"],"bmci-ge",1)])
  th="หลักสูตร 2566 สำหรับรหัส 66–69: เลือกภาษาและวัฒนธรรมหนึ่งกลุ่มให้ครบ 9 หน่วยกิต วิชาเลือกในสาขา 15 และเลือกเสรี 9 หน่วยกิต ตรวจข้อมูลกับใบกระจายโครงสร้างที่เผยแพร่เดือนมีนาคม 2569"
  en="2566 curriculum for cohorts 66–69: one complete 9-credit language sequence, 15 major-elective credits and 9 free-elective credits. Course codes and blocks were cross-checked with the March 2026 distribution form."
 elif short=="dx":
  tracks=[option("marketing","การตลาดดิจิทัล","Digital marketing",[f"DX{i}" for i in range(465,470)]),
          option("media","สื่อสร้างสรรค์","Creative media",[f"DX{i}" for i in range(475,480)])]
  groups.append(g("dx-electives","วิชาเลือก (เลือก 1 หมวด)","Major electives (choose 1 track)",15,"dx-specialized",sum((r["courseCodes"] for r in tracks),[]),isSelectablePool=True,exclusiveCourseGroups=tracks))
  data.setdefault(pid,{})["focusOptions"]=[{"id":"dx-"+name,"nameTh":r["nameTh"],"nameEn":r["nameEn"],"kind":"track",
   "replaceRequirementGroupIds":["dx-electives"],
   "requirementGroups":[g("dx-"+name+"-electives",r["nameTh"],r["nameEn"],15,"dx-specialized",r["courseCodes"])],
   "requirements":[req("dx-"+name+"-required",r["nameTh"],r["nameEn"],r["courseCodes"],"dx-"+name+"-electives")]}
   for name,r in zip(["marketing","creative-media"],tracks)]
  th="หลักสูตร 2566 สำหรับรหัส 66–69: วิชาบังคับ 78 และเลือกหนึ่งหมวดวิชาเลือก 15 หน่วยกิต ห้ามผสมสองหมวด ข้อมูลชื่อและรหัสจากทะเบียนตรวจเทียบกับใบกระจายโครงสร้างเดือนมีนาคม 2569; โครงสร้างย่อยของเลือกเสรีต่างกันระหว่างสองแหล่ง"
  en="2566 curriculum for cohorts 66–69: 78 compulsory credits and one complete 15-credit elective track. Do not mix the tracks. Registrar identities were checked against the March 2026 distribution form; the two sources differ in the subdivision of free electives."
 else:
  groups.append(g("bsi-electives","วิชาเลือก","Major electives",12,"bsi-specialized",codes(d,lambda c:c["category"]=="elective"),isSelectablePool=True))
  th="หลักสูตร 2566 สำหรับรหัส 66–69: วิชาบังคับ 81 รวม SV484 ฝึกงาน 270 ชั่วโมง เลือกในสาขา 12 และเลือกเสรี 6 หน่วยกิต ใบกระจายโครงสร้างมี LAS101 เป็นตัวเลือกศึกษาทั่วไป แต่ตารางทะเบียนไม่ได้แสดงวิชานี้"
  en="2566 curriculum for cohorts 66–69: 81 compulsory credits including SV484 (270 internship hours), 12 major-elective and 6 free-elective credits. The form includes LAS101 as a GE option that the Registrar table omits."
 if short!="bmci":
  for suffix,thname,enname,n,key in ge_specs:
   pool=codes(d,lambda c:key in (c["groupTh"] or "") and (c["groupTh"] or "").startswith("1."))
   if short=="bsi" and suffix=="communication":pool.append("LAS101");groups[0]["courseCodes"].append("LAS101")
   if pool:requirements.append(req(short+"-ge-"+suffix,thname+" (เลือกอย่างน้อย 1 วิชา)",enname+" (choose at least 1)",pool,short+"-ge",1))
 data.setdefault(pid,{}).update(requirementGroups=groups,requirements=requirements,sourceNoteTh=th,sourceNoteEn=en)

# Food Science and Technology: 136, not the older 138-credit curriculum.
d="Science-and-Technology/BSc-Food-Science-Technology-2566.pdf"
groups=[g("food-tech-general-education","วิชาศึกษาทั่วไป","General education",30)]
for suffix,th,en,n,key in ge_specs:
 n={"global":6,"communication":9,"science":9,"wellbeing":3,"service":3}[suffix]
 groups.append(g("food-ge-"+suffix,th,en,n,"food-tech-general-education",
  codes(d,lambda c:key in (c["groupTh"] or "") and c["page"]<=19),isSelectablePool=True))
foundation=["SC113","SC122","SC135","SC163","SC171","SC172","SC185","MA209","MA218","BT201","BT202","BT282","BT284"]
outside=["SC301","CM206","CM227","CM236","ST338"]
inside=codes(d,lambda c:c["code"].startswith("FD") and c["category"]=="required")
excluded=["FD216","FD217","FD218"]
electives=codes(d,lambda c:c["code"].startswith("FD") and c["category"]=="elective" and c["code"] not in excluded)
groups += [
 g("food-tech-specialized","วิชาเฉพาะ","Specialized courses",100),
 g("food-foundation","พื้นฐานวิทยาศาสตร์และคณิตศาสตร์","Science and mathematics foundation",27,"food-tech-specialized",foundation),
 g("food-major","วิชาบังคับในสาขา","Major compulsory courses",50,"food-tech-specialized",inside),
 g("food-outside","วิชาบังคับนอกสาขา","Outside-major compulsory courses",17,"food-tech-specialized",outside),
 g("food-electives","วิชาเลือกในสาขา","Major electives",6,"food-tech-specialized",electives,isSelectablePool=True),
 g("food-tech-free-electives","วิชาเลือกเสรี","Free electives",6)]
data["science-13e57637d6a3"]={"requirementGroups":groups,"nonCreditCourseCodes":excluded,"requirements":[
 req("food-foundation-required","วิชาพื้นฐานวิทยาศาสตร์และคณิตศาสตร์","Science and mathematics foundation",foundation,"food-foundation"),
 req("food-major-required","วิชาบังคับในสาขา","Major compulsory courses",inside,"food-major"),
 req("food-outside-required","วิชาบังคับนอกสาขา","Outside-major compulsory courses",outside,"food-outside"),
 req("food-ge-english","ภาษาอังกฤษบังคับ","Compulsory English",["EL105"],"food-ge-communication"),
 req("food-ge-science-required","ศึกษาทั่วไปด้านวิทยาศาสตร์บังคับ","Compulsory science GE",["TU155","SC121"],"food-ge-science")],
 "sourceNoteTh":"หลักสูตร 2566 กำหนด 136 หน่วยกิต (30+100+6) ไม่ใช่ 138 หน่วยกิตของหลักสูตร 2561 ห้ามนับ FD216/FD217/FD218 เป็นหน่วยกิตสำหรับนักศึกษาในหลักสูตรนี้ และห้ามนับวิชาศึกษาทั่วไป มธ. ระดับ 100 เป็นเลือกเสรี; แก้รหัส FD497 ที่พิมพ์ผิดใน PDF โดยตรวจเทียบทะเบียน",
 "sourceNoteEn":"The 2566 curriculum requires 136 credits (30+100+6); 138 belongs to 2561. FD216/FD217/FD218 cannot contribute degree credits for students in this program. TU 100-level GE cannot count as free electives. The PDF's FD497 code typo was cross-checked with the Registrar."}
# Applied Mathematics: explicit English and GE alternatives.
d="Science-and-Technology/BSc-Applied-Mathematics-2566.pdf"
core=["MA131","MA252","MA351","AM101","AM102","CS103","ST211","ST212","ST221","ST226"]
english=["EL202","EL205","EL212","EL217","EL221","EL395","EG221"]
major=["AM100","AM151","AM200","AM201","AM211","AM231","AM241","AM260","AM321","AM322","AM360","AM361","AM411","AM460"]
ge=["TU109","LAS101","EL105","TU154","TU156","TU131","TU142","TU143","TU201","TU202","TU301","EL115","EL295","TU100","TU200"]
groups=[
 g("am-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
 g("am-specialized","วิชาเฉพาะ","Specialized courses",84),
 g("am-core","วิชาแกน","Core courses",33,"am-specialized",core+english),
 g("am-major","วิชาบังคับ","Compulsory major courses",36,"am-specialized",major),
 g("am-electives","วิชาเลือก","Major electives",15,"am-specialized",codes(d,lambda c:c["category"]=="elective"),isSelectablePool=True),
 g("am-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[
 req("am-core-required","วิชาแกนบังคับ","Compulsory core",core,"am-core"),
 req("am-core-english","ภาษาอังกฤษแกน (เลือก 1 วิชา)","Core English (choose 1)",english,"am-core",1),
 req("am-major-required","วิชาบังคับในสาขา","Major compulsory courses",major,"am-major"),
 req("am-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory GE",["TU109","LAS101","EL105","TU154","TU156"],"am-ge"),
 req("am-ge-science","วิทยาศาสตร์ (เลือก 2 วิชา)","Science (choose 2)",["TU131","TU142","TU143"],"am-ge",2),
 req("am-ge-finance","การเงิน (เลือก 1 วิชา)","Finance (choose 1)",["TU201","TU202","TU301"],"am-ge",1),
 req("am-ge-english","ภาษาอังกฤษศึกษาทั่วไป (เลือก 1 วิชา)","GE English (choose 1)",["EL115","EL295"],"am-ge",1),
 req("am-ge-service","บริการสังคม (เลือก 1 วิชา)","Service (choose 1)",["TU100","TU200"],"am-ge",1)]
data["science-feec2843f5ef"]={"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร 2566: วิชาแกนภาษาอังกฤษเลือก 1 วิชาจาก 7 ตัวเลือก วิชาเลือกในสาขาไม่ใช่วิชาบังคับ ต้องตรวจเงื่อนไขเกรดและผล S ของ AM100/AM361 ตามเอกสารหลักสูตร",
 "sourceNoteEn":"2566 curriculum: choose one core English course from seven options. Major electives are not compulsory courses. Source grade conditions and S grades for AM100/AM361 still require confirmation."}
# Automotive: the two seven-credit routes are mutually exclusive.
d="Engineering/BEng-Automotive-Industrial-Automation-2566.pdf"
ge=["DE102","TU109","EL105","TU106","CN101","SC123","EL295","TU201","TU239","TU100"]
science=["SC135","VTE151","VTE152"]
eng=["VTE100","TSE101","IE121"]
major=codes(d,lambda c:c["category"]=="required" and c["code"] not in ge+science+eng)
electives=codes(d,lambda c:c["category"]=="elective")
project=["VTE480","VTE481"]
industrial=["VTE490","VTE491"]
groups=[
 g("auto-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
 g("auto-specialized","วิชาเฉพาะ","Specialized courses",104),
 g("auto-foundation","วิชาเฉพาะพื้นฐาน","Specialized foundation",16,"auto-specialized"),
 g("auto-foundation-science","พื้นฐานคณิตศาสตร์และวิทยาศาสตร์","Mathematics and science foundation",9,"auto-foundation",science),
 g("auto-foundation-engineering","พื้นฐานวิศวกรรม","Engineering foundation",7,"auto-foundation",eng),
 g("auto-major","วิชาเฉพาะด้าน","Major-specific courses",88,"auto-specialized"),
 g("auto-compulsory","วิชาบังคับ","Compulsory courses",81,"auto-major",major),
 g("auto-route","วิชาเลือกทางวิศวกรรม (เลือก 1 รูปแบบ)","Engineering elective route (choose 1)",7,"auto-major",project+industrial+electives,
  isSelectablePool=True,exclusiveCourseGroups=[option("project","โครงงานและวิชาเลือก","Project and electives",project+electives),
  option("industrial","ฝึกประสบการณ์วิชาชีพ","Industrial work experience",industrial)]),
 g("auto-free","วิชาเลือกเสรี","Free electives",6)]
focuses=[
 {"id":"auto-project","nameTh":"โครงงานและวิชาเลือก","nameEn":"Project and electives","kind":"route",
 "replaceRequirementGroupIds":["auto-route"],
 "requirementGroups":[g("auto-project-core","โครงงาน","Project",4,"auto-major",project),
 g("auto-project-elective","วิชาเลือก","Elective",3,"auto-major",electives,isSelectablePool=True)],
 "requirements":[req("auto-project-required","โครงงานบังคับ","Required project courses",project,"auto-project-core")]},
 {"id":"auto-industrial","nameTh":"ฝึกประสบการณ์วิชาชีพ","nameEn":"Industrial work experience","kind":"route",
 "replaceRequirementGroupIds":["auto-route"],
 "requirementGroups":[g("auto-industrial-core","ฝึกประสบการณ์วิชาชีพ","Industrial work experience",7,"auto-major",industrial)],
 "requirements":[req("auto-industrial-required","วิชาฝึกประสบการณ์บังคับ","Required industrial experience",industrial,"auto-industrial-core")]}]
data["engineering-e1f457ebfe06"]={"requirementGroups":groups,"focusOptions":focuses,"requirements":[
 req("auto-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge,"auto-ge"),
 req("auto-science-required","พื้นฐานคณิตศาสตร์และวิทยาศาสตร์","Mathematics and science foundation",science,"auto-foundation-science"),
 req("auto-engineering-required","พื้นฐานวิศวกรรม","Engineering foundation",eng,"auto-foundation-engineering"),
 req("auto-major-required","วิชาบังคับในสาขา","Major compulsory courses",major,"auto-compulsory"),
 req("auto-route-required","วิชาบังคับในรูปแบบที่เลือก","Required courses in the selected route",project+industrial,"auto-route",2)],
 "sourceNoteTh":"หลักสูตร 2566: โปรดเลือกรูปแบบโครงงาน (VTE480+VTE481 และวิชาเลือก 3 หน่วยกิต) หรือฝึกประสบการณ์วิชาชีพ (VTE490+VTE491) เพื่อแสดงข้อกำหนดเฉพาะ ห้ามรวมวิชาจากสองรูปแบบเพื่อให้ครบ 7 หน่วยกิต",
 "sourceNoteEn":"2566 curriculum: select the project route (VTE480+VTE481 and 3 elective credits) or industrial work experience (VTE490+VTE491) to show the route's specific requirements. Courses from the two routes cannot be combined to meet 7 credits."}


# Thai and international BBA course tables share the fixed course lists below.
# The official 2566 structure forms establish the Thai fixed lists; the
# international PDF pp.13–22 confirms its common/Finance/Marketing lists.
ge=["TU100","TU102","LAS101","EL105","TU106","EL125","EL295"]
common=["BA201","BA202","BA204","BA401","AC201","AC202","FN201","MK201","IS201","HR201","OM201","EC213","EC214","EL221","EL321"]
accounting_core=[c for c in common if c!="AC202"]
accounting=["AC311","AC312","AC313","AC314","AC315","AC316","AC317","AC318","AC411","AC412","AC413"]
finance=["FN211","FN311","FN312","FN313","FN314","FN411","FN412"]
marketing=["MK211","MK311","MK312","MK313","MK314","MK315","MK316","MK317","MK318","MK319","MK411","MK412"]
mis=["IS311","IS312","IS313","IS314","IS315","IS317","IS318","IS319","IS411","IS415","IS416"]
om=["OM311","OM312","OM313","OM314","OM315","OM316","OM412","OM413","OM414","OM319"]
lists={
 "business-acc03835fb20":ge+accounting_core+accounting,
 "business-a494962702dc":ge+accounting_core+accounting,
 "business-046f33dcb3d5":ge+accounting_core+accounting,
 "business-9525c8bcfc03":ge+common+finance,
 "business-76211b8033ef":ge+common+finance,
 "business-a1b0dc37f6cf":ge+common+marketing,
 "business-66068ae47474":ge+common+marketing,
 "business-e6d641b5ad2e":ge+common+mis,
 "business-ada67408ff9f":ge+common+om,
 # Only these three major courses are common to both MOEH tracks.
 "business-bfd270c289df":ge+common+["ER211","HR212","HR311"],
 # IB312 is common to all three IBLT tracks.
 "business-19fe22c0870a":ge+common+["IB312"],
 # A combined BBA entry has not selected a major.
 "business-06b35a75eea2":ge+common,
 "business-f78c3d202bbe":ge+common,
}
for pid,required in lists.items():
 entry=data.setdefault(pid,{})
 entry["courseCategoryReview"]={"requiredCourseCodes":required,"excludeCourseCodes":["BA291","AC291"]}
 if pid in ["business-06b35a75eea2","business-f78c3d202bbe"]:
  entry["sourceNoteTh"]="รายการ BBA นี้รวมหลายวิชาเอก วิชาบังคับของแต่ละเอกจึงเป็นเงื่อนไขตามเอกที่เลือก ไม่ใช่ต้องเรียนทุกเอก โปรดเลือกหลักสูตร/วิชาเอกเฉพาะก่อนใช้ตรวจสำเร็จการศึกษา การตรวจนี้ยืนยันเฉพาะรายวิชาบังคับร่วม"
  entry["sourceNoteEn"]="This combined BBA entry includes multiple majors. Major compulsory courses are conditional on the selected major. Select a specific major before using the report for graduation checking; this review confirms the fixed common courses only."
 elif pid in ["business-bfd270c289df","business-19fe22c0870a"]:
  entry["sourceNoteTh"]="ใบกระจายโครงสร้าง 2566 กำหนดให้เลือกกลุ่มวิชาเอกหนึ่งกลุ่ม วิชาบังคับเฉพาะกลุ่มเป็นเงื่อนไขตามกลุ่มที่เลือก การตรวจนี้ยืนยันเฉพาะวิชาบังคับร่วม ต้องตรวจชุดวิชาและหน่วยกิตของกลุ่มที่เลือกกับหลักสูตร"
  entry["sourceNoteEn"]="The 2566 form requires one major track. Track compulsory courses are conditional; this review confirms the fixed common courses only. Confirm the selected track's complete course set and credit split with TBS."
# Theatre: the suffix convention does not override the explicit course pools.
d="Fine-Arts/Theatre-2566-Current-Curriculum.pdf"
if d in rows:
 faculty=["FA201","FA202","FA301"]
 fixed=["THE201","THE202","THE203","THE211","THE212","THE402","THE121","THE220","THE221","THE240","THE394","THE140","THE100","THE200","THE300","THE304","THE400","THE500"]
 outside=codes(d,lambda c:c["category"]=="choice" and c.get("groupEn")=="Outside-major English (6 credits)")
 electives=codes(d,lambda c:c["code"].startswith("THE") and c["category"]=="elective")
 data["fine-arts-dcd7ee987ff5"]={"requirementGroups":[
  g("theatre-ge","วิชาศึกษาทั่วไป","General education",30,coursePrefixes=["TU","LAS","EL"],priority=10),
  g("theatre-specialized","วิชาเฉพาะ","Specialized courses",84),
  g("theatre-faculty","วิชาแกนคณะ","Faculty core",6,"theatre-specialized",faculty),
  g("theatre-compulsory","วิชาบังคับในสาขา","Major compulsory courses",48,"theatre-specialized",fixed),
  g("theatre-electives","วิชาเลือกในสาขา","Major electives",9,"theatre-specialized",electives,isSelectablePool=True),
  g("theatre-outside","วิชาภาษาอังกฤษนอกสาขา","Outside-major English",6,"theatre-specialized",outside,coursePrefixes=["EL","EG"],priority=100,isSelectablePool=True),
  g("theatre-minor","วิชาโทหรือวิชาเลือก","Minor or electives",15,"theatre-specialized"),
  g("theatre-free","วิชาเลือกเสรี","Free electives",6)],
 "requirements":[req("theatre-faculty-required","วิชาแกนคณะ","Faculty core",faculty,"theatre-faculty"),
 req("theatre-major-required","วิชาบังคับในสาขา","Major compulsory courses",fixed,"theatre-compulsory")],
 "sourceNoteTh":"หลักสูตร 2566: วิชาบังคับในสาขา 48 หน่วยกิต THE301 เป็นวิชาเลือกตามรายการในหลักสูตร แม้เลขท้ายเป็น 1 วิชาภาษาอังกฤษนอกสาขาเลือกให้ครบ 6 หน่วยกิต ไม่ได้บังคับทุกวิชา และวิชาศึกษาทั่วไปต้องครบ 5 หมวดโดยห้ามนับซ้ำ",
 "sourceNoteEn":"2566 curriculum: 48 major compulsory credits. THE301 is explicitly an elective despite its final digit. Choose 6 outside-major English credits; the options are not all compulsory. GE must cover all five categories without overlap."}
# Physics: the long 2.3 elective heading must not inherit 2.2's required type.
d="Official-Web-Source-Pages/Registrar-Science-Physics-2566.html"
if d in rows:
 foundation=codes(d,lambda c:(c["groupTh"] or "").startswith("2.1 "))
 compulsory=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2 "))
 elective=codes(d,lambda c:(c["groupTh"] or "").startswith("2.3."))
 ge_codes=codes(d,lambda c:(c["groupTh"] or "").startswith("1."))
 data["science-0508b190107b"]={"requirementGroups":[
  g("physics-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge_codes,priority=10),
  g("physics-specialized","วิชาเฉพาะ","Specialized courses",88),
  g("physics-foundation","พื้นฐานวิทยาศาสตร์และคณิตศาสตร์","Science and mathematics foundation",22,"physics-specialized",foundation),
  g("physics-compulsory","วิชาบังคับ","Compulsory courses",44,"physics-specialized",compulsory),
  g("physics-elective","วิชาเลือก","Major electives",22,"physics-specialized",elective,isSelectablePool=True),
  g("physics-free","วิชาเลือกเสรี","Free electives",6)],
 "requirements":[req("physics-foundation-required","พื้นฐานวิทยาศาสตร์และคณิตศาสตร์","Science and mathematics foundation",foundation,"physics-foundation"),
 req("physics-major-required","วิชาบังคับ","Compulsory courses",compulsory,"physics-compulsory"),
 req("physics-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory GE",["TU109","EL105","LAS101","TU155","EL296","TU100"],"physics-ge"),
 req("physics-ge-finance","การเงิน (เลือก 1 วิชา)","Finance (choose 1)",["TU201","TU202","TU301"],"physics-ge",1)],
 "sourceNoteTh":"หลักสูตร 2566: วิชาเลือกทางฟิสิกส์ 22 หน่วยกิตไม่ได้บังคับเรียนทุกวิชา และยังเลือกวิชานอกสาขาระดับ 200 ขึ้นไปในสาขาที่หลักสูตรกำหนดได้ รายการตัวเลือกนอกสาขาในรายงานยังไม่ครบทั้งหมด",
 "sourceNoteEn":"2566 curriculum: the 22-credit Physics elective pool is not a list of compulsory courses. Specified outside fields at 200 level and above are also eligible; the report's outside-field option list is not exhaustive."}

# Translation and Interpreting: explicit fixed lists and designated alternatives.
d="Liberal-Arts/BA-Translation-Interpretation-Digital-Age-2021-Current.pdf"
core=["TH291","EG211","EG214","EG221"]
major=["TI111","TI112","TI213","TI214","TI315","TI316","TI121","TI122","TI223","TI224","TI225","TI231","TI326","TI332","TI333","TI461","TI462"]
choice=["TI317","TI327","TI334","TI341","TI342","TI343","TI344","TI345"]
special=codes(d,lambda c:c["category"]=="elective")
ge=codes(d,lambda c:c["page"]<=14 and c["code"] not in core)
data["liberal-arts-526ab5c3c137"]={"courseCategoryReview":{"requiredCourseCodes":core+major+["EL105","TU100"]},
 "requirementGroups":[g("ti-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
 g("ti-specialized","วิชาเฉพาะ","Specialized courses",93),
 g("ti-core","วิชาแกน","Core courses",12,"ti-specialized",core),
 g("ti-major","วิชาบังคับแกนในสาขา","Major compulsory core",54,"ti-specialized",major),
 g("ti-choice","วิชาบังคับเลือก","Designated electives",12,"ti-specialized",choice,isSelectablePool=True),
 g("ti-content","วิชาเนื้อหาเฉพาะทาง","Specialized content",15,"ti-specialized",special,isSelectablePool=True),
 g("ti-free","วิชาเลือกเสรี","Free electives",6)],
 "requirements":[req("ti-core-required","วิชาแกน","Core courses",core,"ti-core"),
 req("ti-major-required","วิชาบังคับแกนในสาขา","Major compulsory core",major,"ti-major"),
 req("ti-ge-required","วิชาศึกษาทั่วไปบังคับ","Fixed GE courses",["EL105","TU100"],"ti-ge")],
 "sourceNoteTh":"หลักสูตร 2566: เลือกวิชาบังคับเลือก 4 วิชา (12 หน่วยกิต) วิชาเนื้อหาเฉพาะทาง 5 วิชา (15 หน่วยกิต) ต้องมีอย่างน้อย 3 วิชาจากสายเดียวกัน; ประกาศนียบัตรสายการแพทย์ต้องครบ 5 วิชาสายการแพทย์ ตรวจศึกษาทั่วไปให้ครบ 5 หมวด และไม่นับวิชาศึกษาทั่วไประดับ 100 เป็นเลือกเสรี",
 "sourceNoteEn":"2566 curriculum: choose four designated electives (12 credits) and five specialized-content courses (15 credits), including at least three from one field. The medical certificate requires all five medical courses. Verify all five GE categories and exclude 100-level GE from free electives."}
# Community Health: free-elective options are not part of the compulsory 108 credits.
d="Public-Health/BSc-Community-Health-2566-Full.pdf"
foundation=["SC111","SC112","SC131","SC161","SC162","SC173","SC181","MA207","BT281","BT284","PB120","PB211","PB220"]
public=["PB171","PB261","PB262","PB271","PB301","PB302","PB331","PB341","PB391"]
major=codes(d,lambda c:c["code"].startswith("CMH"))
data["public-health-797fe519c265"]={"courseCategoryReview":{"requiredCourseCodes":foundation+public+major+["SC123"]},
 "requirementGroups":[g("cmh-ge","วิชาศึกษาทั่วไป","General education",30,cs=["SC123"],coursePrefixes=["TU","LAS","EL"],priority=10),
 g("cmh-specialized","วิชาเฉพาะ","Specialized courses",108),
 g("cmh-foundation","วิชาพื้นฐานวิชาชีพ","Professional foundation",26,"cmh-specialized",foundation),
 g("cmh-public","วิชาชีพสาธารณสุข","Public health profession",25,"cmh-specialized",public),
 g("cmh-major","วิชาชีพเฉพาะสาขา","Major profession",57,"cmh-specialized",major),
 g("cmh-free","วิชาเลือกเสรี","Free electives",6)],
 "requirements":[req("cmh-foundation-required","วิชาพื้นฐานวิชาชีพ","Professional foundation",foundation,"cmh-foundation"),
 req("cmh-public-required","วิชาชีพสาธารณสุข","Public health profession",public,"cmh-public"),
 req("cmh-major-required","วิชาชีพเฉพาะสาขา","Major profession",major,"cmh-major"),
 req("cmh-ge-required","เคมีพื้นฐาน","Fundamental Chemistry",["SC123"],"cmh-ge")],
 "sourceNoteTh":"หลักสูตร 2566: วิชาเฉพาะ 108 หน่วยกิต (26+25+57) รายวิชา PB ที่ระบุเป็นเลือกเสรีไม่ใช่วิชาบังคับ ต้องตรวจศึกษาทั่วไปครบ 5 หมวด 30 หน่วยกิต และไม่นับพื้นฐานวิทยาศาสตร์/คณิตศาสตร์หรือศึกษาทั่วไประดับ 100 เป็นเลือกเสรี",
 "sourceNoteEn":"2566 curriculum: 108 specialized credits (26+25+57). PB free-elective options are not compulsory. Verify 30 GE credits across all five categories; science/mathematics foundation courses and 100-level GE cannot count as free electives."}
# Rangsit Interdisciplinary Studies: choose one complete major and one language pair.
d="Interdisciplinary-Studies/BA-Interdisciplinary-Studies-Rangsit-2567.pdf"
core=["CI200","CI202","CI204","TU240","TU243","TU242","CI208","CI209"]
tracks=[
 ("gms","นวัตกรรมและผู้ประกอบการในอนุภูมิภาคลุ่มน้ำโขง","Innovation and Entrepreneurship in GMS",
 ["SI211","SI212","SI221","SI321","SI322","SI323","SI314","SI324","SI325","SI326"],
 ["SI411","SI421","SI422","SI423","SI424","SI425","SI426"]),
 ("tourism","การจัดการการท่องเที่ยว","Tourism Management",
 ["SI231","SI232","SI233","SI331","SI332","SI333","SI334","SI335","SI336","SI337"],
 ["SI431","SI432","SI433","SI434","SI435","SI436","SI437","SI438"]),
 ("culture","การจัดการทรัพยากรทางสังคมวัฒนธรรม","Socio-Cultural Resources Management",
 ["SI241","SI242","SI243","SI341","SI342","SI343","SI344","SI345","SI346","SI347"],
 ["SI441","SI443","SI444","SI445","SI446","SI447","SI448","SI449"])]
all_fixed=sum([t[3] for t in tracks],[])
all_major=sum([t[3]+t[4] for t in tracks],[])
languages=["CIS112","CIS113","CIS114","CIS115"]
world=["CIS101","CIS102","CIS103","CIS105","CIS106"]
communication=["TU106","TU116","CIS109"]
science=["TU103","TU143","TU153","CIS104","CIS107"]
wellbeing=["TU201","TU209","CIS108"]
service=["TU100","TU200"]
practice=["SI500","SI501","SI502","SI503"]
study=["SI504","SI505"]
minor_gms=["SI211","SI322","SI323","SI324","SI411","SI421","SI422","SI423","SI424","SI425"]
minor_tourism=["SI231","SI232","SI233","SI332","SI333","SI334","SI431","SI433","SI435","SI437"]
minor_culture=["SI241","SI242","SI243","SI341","SI342","SI343","SI344","SI346","SI441","SI443"]
groups=[g("cis-ge","วิชาศึกษาทั่วไป","General education",30),
 g("cis-world","ความเท่าทันโลกและสังคม","Global awareness",12,"cis-ge",["TU101","CIS110","CIS111"]+world),
 g("cis-language","ภาษา (เลือกหนึ่งภาษา)","Language (choose one)",6,"cis-ge",languages,isSelectablePool=True,
 exclusiveCourseGroups=[option("en","ภาษาอังกฤษ","English",languages[:2]),option("zh","ภาษาจีน","Chinese",languages[2:])]),
 g("cis-communication","สุนทรียะและทักษะการสื่อสาร","Aesthetics and communication",3,"cis-ge",communication,isSelectablePool=True),
 g("cis-science","คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี","Mathematics, science and technology",3,"cis-ge",science,isSelectablePool=True),
 g("cis-wellbeing","สุขภาวะและทักษะแห่งอนาคต","Wellbeing and future skills",3,"cis-ge",wellbeing,isSelectablePool=True),
 g("cis-service","การบริการสังคม","Social service",3,"cis-ge",service,isSelectablePool=True),
 g("cis-specialized","วิชาเฉพาะ","Specialized courses",69),
 g("cis-core","วิชาแกน","Core courses",24,"cis-specialized",core),
 g("cis-major-route","วิชาเอก (เลือกหนึ่งเอก)","Major (choose one)",45,"cis-specialized",all_major,isSelectablePool=True,
 exclusiveCourseGroups=[option(t[0],t[1],t[2],t[3]+t[4]) for t in tracks]),
 g("cis-minor-route","วิชาโท/ภาคปฏิบัติ/ศึกษาค้นคว้าด้วยตนเอง","Minor/practice/individual study",15,
 cs=minor_gms+minor_tourism+minor_culture+practice+study,isSelectablePool=True,
 exclusiveCourseGroups=[option("gms-minor","โทอนุภูมิภาคลุ่มน้ำโขง","GMS minor",minor_gms),
 option("tourism-minor","โทการท่องเที่ยว","Tourism minor",minor_tourism),
 option("culture-minor","โททรัพยากรทางสังคมวัฒนธรรม","Socio-cultural resources minor",minor_culture),
 option("practice","ภาคปฏิบัติ","Practice",practice),option("study","ศึกษาค้นคว้าด้วยตนเอง","Individual study",study)]),
 g("cis-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("cis-ge-fixed","ศึกษาทั่วไปบังคับ","Fixed GE courses",["TU101","CIS110","CIS111"],"cis-world"),
 req("cis-ge-world-choice","ความเท่าทันโลก (เลือก 1)","Global awareness (choose 1)",world,"cis-world",1),
 req("cis-core-required","วิชาแกน","Core courses",core,"cis-core"),
 req("cis-major-fixed","วิชาเอกบังคับในเอกที่เลือก","Compulsory courses in the selected major",all_fixed,"cis-major-route",10)]
focuses=[]
for id,th,en,fixed,elective in tracks:
 focuses.append({"id":"cis-"+id,"nameTh":th,"nameEn":en,"kind":"major",
 "replaceRequirementGroupIds":["cis-major-route"],
 "requirementGroups":[g("cis-"+id+"-fixed","วิชาเอกบังคับ","Compulsory major",30,"cis-specialized",fixed),
 g("cis-"+id+"-elective","วิชาเอกเลือก","Major electives",15,"cis-specialized",elective,isSelectablePool=True)],
 "requirements":[req("cis-"+id+"-required","วิชาเอกบังคับ","Compulsory major",fixed,"cis-"+id+"-fixed")]})
data["interdisciplinary-93b27a548160"]={"courseCategoryReview":{"requiredCourseCodes":core+["TU101","CIS110","CIS111"]},
 "requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "sourceNoteTh":"หลักสูตร 2567: เลือกวิชาเอกหนึ่งเอก (บังคับ 30 + เลือก 15 หน่วยกิต) และเรียนภาษาอังกฤษ CIS112+CIS113 หรือภาษาจีน CIS114+CIS115 ให้ครบคู่ เลือกวิชาโท/ภาคปฏิบัติ/ศึกษาค้นคว้า 15 หน่วยกิตหนึ่งรูปแบบ ห้ามผสมรูปแบบ รายวิชาโทนอกคณะและโทเสรียังแสดงไม่ครบ ต้องยืนยันเพิ่มเติม และไม่นับวิชาศึกษาทั่วไป มธ./วสห. เป็นเลือกเสรี",
 "sourceNoteEn":"2567 curriculum: select one major (30 compulsory + 15 elective credits) and complete CIS112+CIS113 or CIS114+CIS115. Complete one 15-credit minor/practice/individual-study route without mixing routes. Outside-faculty minors and free minors are not exhaustively listed and need separate confirmation. TU/CIS GE cannot count as free electives."}

# Networks and Cybersecurity 2568 has 24 GE credits, not the old 30.
d="Science-and-Technology/BSc-Computer-Networks-and-Cybersecurity-2568.pdf"
fixed=["CNC101","CNC102","CNC103","CNC104","CNC105","CNC111","CNC211","CNC222","CNC223","CNC224","CNC231","CNC232","CNC233","CNC235","CNC261","CNC262","CNC271","CNC301","CNC324","CNC331","CNC332","CNC333","CNC334","CNC345","CNC362","CNC371","CNC384"]
ge_fixed=["TU109","EL105","LAS101","EL295","TU100"]
science=["TU103","SC207"]
finance=["TU201","TU202","TU301"]
digital=["TU"+str(n) for n in list(range(250,262))+list(range(270,277))]
calculus=["MA211","AM101"]
project=["CNC303","CNC403"]
cooperative=["CNC304","CNC404"]
data["science-01a5598d73b8"]={"courseCategoryReview":{"requiredCourseCodes":fixed+ge_fixed+["ST216","CNC201"]},
 "requirementGroups":[g("cnc-ge","วิชาศึกษาทั่วไป","General education",24),
 g("cnc-ge-fixed","ศึกษาทั่วไปบังคับ","Fixed GE courses",15,"cnc-ge",ge_fixed),
 g("cnc-ge-science","วิทยาศาสตร์ (เลือก 1)","Science (choose 1)",3,"cnc-ge",science,isSelectablePool=True),
 g("cnc-ge-finance","การเงิน (เลือก 1)","Finance (choose 1)",3,"cnc-ge",finance,isSelectablePool=True),
 g("cnc-ge-digital","ทักษะดิจิทัล","Digital skills",3,"cnc-ge",digital,isSelectablePool=True),
 g("cnc-specialized","วิชาเฉพาะ","Specialized courses",96),
 g("cnc-math","พื้นฐานด้านคณิตศาสตร์","Mathematics foundation",9,"cnc-specialized",calculus+["ST216","CNC201"],
 courseCreditLimits=[{"courseCodes":calculus,"maximumCredits":3}]),
 g("cnc-compulsory","วิชาบังคับ","Compulsory courses",81,"cnc-specialized",fixed),
 g("cnc-route","โครงงาน/สหกิจศึกษา (เลือกหนึ่งแผน)","Project/cooperative education (choose one)",6,"cnc-specialized",project+cooperative,isSelectablePool=True,
 exclusiveCourseGroups=[option("project","โครงงาน","Project",project),option("coop","สหกิจศึกษา","Cooperative education",cooperative)]),
 g("cnc-free","วิชาเลือกเสรี","Free electives",6,cs=["CNC336","CNC338"],isSelectablePool=True,
 allowManualOutsideCourses=True,excludeCourseCodes=ge_100)],
 "requirements":[req("cnc-ge-required","ศึกษาทั่วไปบังคับ","Fixed GE courses",ge_fixed,"cnc-ge-fixed"),
 req("cnc-math-required","พื้นฐานคณิตศาสตร์บังคับ","Fixed mathematics foundation",["ST216","CNC201"],"cnc-math"),
 req("cnc-calculus-choice","แคลคูลัส (เลือก 1)","Calculus (choose 1)",calculus,"cnc-math",1),
 req("cnc-major-required","วิชาบังคับ","Compulsory courses",fixed,"cnc-compulsory")],
 "sourceNoteTh":"หลักสูตร 2568 กำหนด 126 หน่วยกิต (ศึกษาทั่วไป 24 + เฉพาะ 96 + เลือกเสรี 6) เลือกแผนโครงงาน CNC303+CNC403 หรือสหกิจศึกษา CNC304+CNC404 ห้ามข้ามแผน ต้องตรวจเกรดขั้นต่ำ C และค่าเฉลี่ยของ 7 รายวิชาตามหลักสูตรเพิ่มเติม",
 "sourceNoteEn":"The 2568 curriculum requires 126 credits (24 GE + 96 specialized + 6 free). Complete CNC303+CNC403 or CNC304+CNC404 without mixing routes. Minimum C grades and the seven-course GPA condition require separate verification."}

# International Accounting has a complete course table, not prerequisite notes.
d="Thammasat-Business-School/BAcc-International-Accounting-2023.pdf"
ge=["TU100","TU102","LAS101","EL105","TU106","EL125","EL295"]
core=["BA201","BA202","BA204","BA401","AC201","FN201","MK201","IS201","HR201","OM201","EC213","EC214","EL221","EL321"]
major=["AC311","AC312","AC313","AC314","AC315","AC316","AC317","AC318","AC411","AC412","AC413"]
seminars=["AC421","AC431","AC441","AC442","AC451","AC461"]
minor=codes(d,lambda c:c["page"]>=4 and c["code"] not in seminars)
data["business-a494962702dc"].update({"requirementGroups":[
 g("bacc-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge+["TU101","TU109","TU103","TU107"],coursePrefixes=["TU","LAS","EL"],priority=10),
 g("bacc-core","วิชาแกนธุรกิจ","Business core",42,cs=core),
 g("bacc-major","วิชาเอกบังคับบัญชี","Compulsory accounting",33,cs=major),
 g("bacc-seminar","วิชาเอกเลือก","Major elective",3,cs=seminars,isSelectablePool=True),
 g("bacc-minor","วิชาโทหรือวิชาเลือก","Minor or related electives",21,cs=minor,isSelectablePool=True),
 g("bacc-free","วิชาเลือกเสรี","Free electives",6)],
 "requirements":[req("bacc-ge-fixed","ศึกษาทั่วไปบังคับ","Fixed GE courses",ge,"bacc-ge"),
 req("bacc-ge-world","ความเท่าทันโลก (เลือก 1)","Global awareness (choose 1)",["TU101","TU109"],"bacc-ge",1),
 req("bacc-ge-science","วิทยาศาสตร์ (เลือก 1)","Science (choose 1)",["TU103","TU107"],"bacc-ge",1),
 req("bacc-core-required","วิชาแกนธุรกิจ","Business core",core,"bacc-core"),
 req("bacc-major-required","วิชาเอกบังคับบัญชี","Compulsory accounting",major,"bacc-major")],
 "sourceNoteTh":"ตารางหลักสูตร 2023: ศึกษาทั่วไป 30 แกนธุรกิจ 42 เอกบังคับ 33 เอกเลือก 3 โท/เลือก 21 และเลือกเสรี 6 รวม 135 หน่วยกิต วิชาบังคับในวิชาโทเป็นเงื่อนไขของวิชาโทที่เลือก ไม่ได้บังคับทุกวิชาโทพร้อมกัน FN281 มีเงื่อนไขห้ามนับซ้ำกับรายวิชาที่เนื้อหาซ้อนกัน ต้องยืนยันศึกษาทั่วไปเพิ่มเติมและเงื่อนไขวิชาโทตามกลุ่มที่เลือก",
 "sourceNoteEn":"2023 course table: GE 30, business core 42, compulsory accounting 33, major elective 3, minor/related electives 21 and free electives 6 = 135 credits. Minor compulsory lists apply to the selected minor. FN281 has overlapping-course credit exclusions. Confirm the extra GE course and the selected minor's full conditions."})

# English and Thai catalog entries refer to the same International B.Acc.
data["business-acc03835fb20"] = json.loads(json.dumps(data["business-a494962702dc"]))

data["interdisciplinary-e58d85673e0a"]={
 "sourceNoteTh":"SI212, SI221 และ SI321 เป็นวิชาบังคับหรือวิชาเลือกตามวิชาเอกที่เลือก ต้องตรวจเงื่อนไขวิชาเอก วิชาโท ภาษา และเกรดตามหลักสูตร ไม่ได้บังคับทั้งสามวิชาสำหรับทุกวิชาเอก",
 "sourceNoteEn":"SI212, SI221 and SI321 are compulsory or elective depending on the selected major. Confirm that major's complete requirements, minor, language and grade conditions. These three courses are not compulsory for every major."}

# Registrar tables replace brochures that omitted individual course credits.
d="Official-Web-Source-Pages/Registrar-Audit-10021373.html"
fixed=codes(d,lambda c:(c["groupTh"] or "").startswith("2.1 "))
business=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.1 "))
other=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.2 "))
ge=codes(d,lambda c:(c["groupTh"] or "").startswith("1."))+["LAS101"]
groups=[g("business-law-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
 g("business-law-specialized","วิชาเฉพาะ","Specialized courses",89),
 g("business-law-fixed","วิชาบังคับ","Compulsory courses",41,"business-law-specialized",fixed),
 g("business-law-business-options","วิชาเฉพาะด้าน","Designated business-law electives",36,"business-law-specialized",business,isSelectablePool=True),
 g("business-law-other-options","วิชากฎหมายอื่น","Other designated law electives",12,"business-law-specialized",other,isSelectablePool=True),
 g("business-law-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("business-law-fixed-courses","วิชาบังคับ","Compulsory courses",fixed,"business-law-fixed")]
for i in range(1,6):
 cs=codes(d,lambda c:(c["groupTh"] or "").startswith(f"1.{i} "))
 if i==2:cs.append("LAS101")
 requirements.append(req(f"business-law-ge-{i}",f"ศึกษาทั่วไปหมวด {i} (อย่างน้อย 1 วิชา)",f"GE category {i} (at least 1 course)",cs,"business-law-ge",1))
data["law-18befcfbddba"]={"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร 2566: ศึกษาทั่วไป 30 วิชาบังคับ 41 กฎหมายธุรกิจบังคับเลือก 36 กฎหมายอื่นบังคับเลือก 12 และเลือกเสรี 6 รวม 125 หน่วยกิต ต้องเรียนศึกษาทั่วไปอย่างน้อย 1 วิชาจากแต่ละหมวดทั้ง 5 และวิชาเฉพาะมีเกณฑ์ C ตารางทะเบียนมีรายวิชาที่คู่มือ 2024 ไม่ได้แสดง และคู่มือมี LAS101 เพิ่มเติม",
 "sourceNoteEn":"2566 curriculum: GE 30, compulsory law 41, designated business law 36, other designated law 12 and free electives 6 = 125 credits. Complete at least one GE course in each of five categories. Specialized courses require grade C. The Registrar includes additional courses; the 2024 handbook additionally lists LAS101."}

d="Official-Web-Source-Pages/Registrar-Audit-10021626.html"
foundation=codes(d,lambda c:(c["groupTh"] or "").startswith("2.1."))
core=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2 "))
electives=codes(d,lambda c:(c["groupTh"] or "").startswith("2.3 "))
practice=codes(d,lambda c:(c["groupTh"] or "").startswith("2.4 "))
minor=codes(d,lambda c:(c["groupTh"] or "").startswith("3 "))
ge=codes(d,lambda c:(c["groupTh"] or "").startswith("1."))
data["development-studies-fcda324e1137"]={"requirementGroups":[
 g("pcd-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge,isSelectablePool=True),
 g("pcd-specialized","วิชาเฉพาะ","Specialized courses",75),
 g("pcd-foundation","วิชาพื้นฐาน","Foundation courses",30,"pcd-specialized",foundation),
 g("pcd-core","วิชาแกน","Core courses",18,"pcd-specialized",core),
 g("pcd-electives","วิชาบังคับเลือก","Designated electives",15,"pcd-specialized",electives,isSelectablePool=True),
 g("pcd-practice","ภาคนิพนธ์ ฝึกภาคปฏิบัติ หรือสหกิจศึกษา","Thesis, field practice or co-operative education",12,"pcd-specialized",practice,isSelectablePool=True),
 g("pcd-minor","วิชาโทหรือวิชาเลือก","Minor or elective courses",15,cs=minor,isSelectablePool=True),
 g("pcd-free","วิชาเลือกเสรี","Free electives",6)],
 "requirements":[req("pcd-foundation-required","วิชาพื้นฐานบังคับ","Compulsory foundation courses",foundation,"pcd-foundation"),
 req("pcd-core-required","วิชาแกนบังคับ","Compulsory core courses",core,"pcd-core")],
 "sourceNoteTh":"หลักสูตร 2566 รวม 126 หน่วยกิต: ศึกษาทั่วไป 30 เฉพาะ 75 โท/เลือก 15 และเลือกเสรี 6 ตารางทะเบียนยืนยันเครดิต PCD491=3 PCD492=9 PCD493=6 PCD494=3 ต้องยืนยันชุดวิชาภาคปฏิบัติ 12 หน่วยกิต เงื่อนไขวิชาโท และศึกษาทั่วไปตามรุ่น ห้ามใช้ศึกษาทั่วไปและวิทยาศาสตร์/คณิตศาสตร์รหัส 100 เป็นเลือกเสรี",
 "sourceNoteEn":"2566 curriculum: 126 credits (GE 30, specialized 75, minor/electives 15, free 6). Registrar credits: PCD491=3, PCD492=9, PCD493=6, PCD494=3. Confirm the permitted 12-credit practice combination, minor conditions and cohort GE rules. GE and level-100 science/math courses cannot count as free electives."}

d="Official-Web-Source-Pages/Registrar-Audit-10021508.html"
ge_fixed=["PD101","PD102","PD103","PD104","TU100","TU101","TU103"]
core=["PD201","PD202","PD203","PD204"]
major=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2 "))
electives=codes(d,lambda c:(c["groupTh"] or "").startswith("2.3."))
practice=["CHI491","CHI492"]
minor=codes(d,lambda c:(c["groupTh"] or "").startswith("2.5"))
data["pbic-b25255f368ff"]={"requirementGroups":[
 g("chi-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge_fixed+["EL105","TU106","LAS101","TU108","EL295"]),
 g("chi-specialized","วิชาเฉพาะ (เอกเดี่ยว)","Specialized courses (single major)",75),
 g("chi-core","วิชาแกน","Core courses",12,"chi-specialized",core),
 g("chi-major","วิชาเอกบังคับ","Compulsory Chinese Studies",30,"chi-specialized",major),
 g("chi-electives","วิชาเอกบังคับเลือก","Designated major electives",27,"chi-specialized",electives,isSelectablePool=True),
 g("chi-practice","ฝึกงานหรือภาคนิพนธ์ (เลือก 1)","Internship or research project (choose 1)",6,"chi-specialized",practice,isSelectablePool=True),
 g("chi-minor","วิชาเลือกหรือวิชาโท","Elective or minor courses",18,cs=minor,isSelectablePool=True),
 g("chi-free","วิชาเลือกเสรี","Free electives",6)],
 "requirements":[req("chi-ge-fixed","ศึกษาทั่วไปบังคับ","Compulsory GE",ge_fixed,"chi-ge"),
 req("chi-ge-communication","การสื่อสาร (เลือก 2)","Communication (choose 2)",["EL105","TU106","LAS101"],"chi-ge",2),
 req("chi-ge-wellbeing","สุขภาวะ (เลือก 1)","Well-being (choose 1)",["TU108","EL295"],"chi-ge",1),
 req("chi-core-required","วิชาแกนบังคับ","Compulsory core",core,"chi-core"),
 req("chi-major-required","วิชาเอกบังคับ","Compulsory major",major,"chi-major"),
 req("chi-practice-choice","ฝึกงานหรือภาคนิพนธ์ (เลือก 1)","Internship or research project (choose 1)",practice,"chi-practice",1)],
 "sourceNoteTh":"หลักสูตร 2566 เอกเดี่ยวรวม 129 หน่วยกิต (30+75+18+6) เครดิตและชื่อวิชาใช้ตารางทะเบียน; CHI365 คือนโยบายต่างประเทศจีน ส่วน CHI366 คือความสัมพันธ์ไทยจีน ศึกษาทั่วไปเลือก 2 จาก EL105/TU106/LAS101 ตามเว็บไซต์วิทยาลัย ตารางทะเบียนไม่ได้แสดง LAS101 เส้นทางโทภาษาไทย 24 หน่วยกิต เอกคู่ และเส้นทางอื่นมีโครงสร้างต่างกัน ต้องยืนยัน HSK และเงื่อนไขวิชาโท",
 "sourceNoteEn":"2566 single-major route: 129 credits (30+75+18+6). Registrar titles and credits distinguish CHI365 Foreign Policy of China from CHI366 Thailand-China Relations. Choose two of EL105/TU106/LAS101 per the college website; the Registrar omits LAS101. The 24-credit Thai minor, double-major and other routes have different structures. Confirm HSK restrictions and minor eligibility."}

# Allied Health: use the actual course tables, including the three science
# alternatives in Radiological Technology and non-credit TU050.
d="Allied-Health/BSc-Medical-Technology-Current.pdf"
foundation=["SC111","SC123","SC125","SC136","SC144","SC161","SC173","SC175","SC186","MA208","CM228"]
medical=["MD011","MT150","MT160","MT237","MT200","MT210","MT211","MT230","MT231"]
professional=codes(d,lambda c:c["code"].startswith("MT") and c["code"] not in medical)
ge_world=["TU101","TU109"];ge_science=["TU103","TU107","TU153"];ge_well=["TU108","EL115"]
groups=[g("mt-ge","วิชาศึกษาทั่วไป","General education",24),
 g("mt-ge-world","ความเท่าทันโลกและสังคม","Global and social awareness",3,"mt-ge",ge_world,isSelectablePool=True),
 g("mt-ge-communication","สุนทรียะและทักษะการสื่อสาร","Aesthetics and communication",9,"mt-ge",["TU106","LAS101","EL105"]),
 g("mt-ge-science","คณิตศาสตร์ วิทยาศาสตร์และเทคโนโลยี","Mathematics, science and technology",6,"mt-ge",ge_science),
 g("mt-ge-wellbeing","สุขภาวะและทักษะแห่งอนาคต","Well-being and future skills",3,"mt-ge",ge_well,isSelectablePool=True),
 g("mt-ge-service","บริการสังคมและเรียนรู้จากการปฏิบัติ","Service and experiential learning",3,"mt-ge",["TU100"]),
 g("mt-specialized","วิชาเฉพาะ","Specialized courses",111),
 g("mt-science-foundation","พื้นฐานทางวิทยาศาสตร์และคณิตศาสตร์","Science and mathematics foundation",25,"mt-specialized",foundation),
 g("mt-medical-foundation","พื้นฐานทางการแพทย์","Medical foundation",15,"mt-specialized",medical),
 g("mt-professional","วิชาชีพ","Professional courses",71,"mt-specialized",professional),
 g("mt-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("mt-ge-world-choice","ความเท่าทันโลก (เลือก 1)","Global awareness (choose 1)",ge_world,"mt-ge-world",1),
 req("mt-ge-communication-fixed","สุนทรียะและการสื่อสารบังคับ","Compulsory aesthetics and communication",["TU106","LAS101","EL105"],"mt-ge-communication"),
 req("mt-ge-science-fixed","คอมพิวเตอร์เบื้องต้นบังคับ","Compulsory introductory computing",["TU153"],"mt-ge-science"),
 req("mt-ge-science-choice","วิทยาศาสตร์ (เลือก 1)","Science (choose 1)",["TU103","TU107"],"mt-ge-science",1),
 req("mt-ge-wellbeing-choice","สุขภาวะ (เลือก 1)","Well-being (choose 1)",ge_well,"mt-ge-wellbeing",1),
 req("mt-ge-service-fixed","พลเมืองกับการลงมือแก้ปัญหา","Civic engagement",["TU100"],"mt-ge-service"),
 req("mt-science-fixed","พื้นฐานวิทยาศาสตร์บังคับ","Compulsory science foundation",foundation,"mt-science-foundation"),
 req("mt-medical-fixed","พื้นฐานทางการแพทย์บังคับ","Compulsory medical foundation",medical,"mt-medical-foundation"),
 req("mt-professional-fixed","วิชาชีพบังคับ","Compulsory professional courses",professional,"mt-professional")]
data["allied-health-195fd90acd83"]={"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"PDF ที่ระบุหลักสูตร 2566 แสดงโครงสร้างปัจจุบัน 141 หน่วยกิต: ศึกษาทั่วไป 24 วิชาเฉพาะ 111 และเลือกเสรี 6 ต้องยืนยันการใช้โครงสร้างศึกษาทั่วไปที่ปรับแล้วกับรุ่นนักศึกษา รายวิชาบริการคณะอื่นไม่ได้เป็นวิชาชีพบังคับ และห้ามนับศึกษาทั่วไปรหัส 100 เป็นเลือกเสรี",
 "sourceNoteEn":"The PDF labelled curriculum 2566 publishes 141 credits: GE 24, specialized 111 and free electives 6. Confirm cohort applicability of its amended GE structure. Courses offered to other faculties are not compulsory professional courses. Level-100 GE courses cannot count as free electives."}

d="Allied-Health/BSc-Radiological-Technology-2565.pdf"
foundation_fixed=["SC123","SC125","SC173","SC136","SC186","MA218"]
foundation_choices=[["SC111","AH101"],["SC161","AH102"],["SC144","AH202"]]
foundation=foundation_fixed+sum(foundation_choices,[])
medical=["AH210","AH211","AH212","MT233","MT234"]
professional=codes(d,lambda c:c["code"].startswith("RTM") and c["code"] not in ["RTM382","RTM383"])
ge_specs_rad=[("humanities","มนุษยศาสตร์","Humanities",3,["TU102","TU108"]),
 ("world","สังคมศาสตร์ (เลือก 1)","Social sciences (choose 1)",3,["TU101","TU109"]),
 ("service","พลเมืองกับการลงมือแก้ปัญหา","Civic engagement",3,["TU100"]),
 ("science","วิทยาศาสตร์และคณิตศาสตร์","Science and mathematics",3,["TU103","TU107"]),
 ("language","ภาษาและการสื่อสาร","Language and communication",9,["TU104","TU105","TU106"]),
 ("faculty","ศึกษาทั่วไปที่คณะกำหนด","Faculty-designated GE",9,["PY200","TU156","EL212"])]
groups=[g("rad-ge","วิชาศึกษาทั่วไป","General education",30)]
requirements=[]
for suffix,th,en,n,cs in ge_specs_rad:
 gid="rad-ge-"+suffix
 groups.append(g(gid,th,en,n,"rad-ge",cs,isSelectablePool=(len(cs)*3>n)))
 requirements.append(req(gid+"-courses",th,en,cs,gid,1 if len(cs)*3>n else None))
groups += [g("rad-specialized","วิชาเฉพาะ","Specialized courses",105),
 g("rad-science-foundation","พื้นฐานวิทยาศาสตร์และคณิตศาสตร์","Science and mathematics foundation",21,"rad-specialized",foundation),
 g("rad-medical-foundation","พื้นฐานทางการแพทย์","Medical foundation",11,"rad-specialized",medical),
 g("rad-professional","วิชาชีพบังคับ","Compulsory professional courses",71,"rad-specialized",professional),
 g("rad-professional-choice","วิชาชีพบังคับเลือก","Professional elective",2,"rad-specialized",["RTM382","RTM383"],isSelectablePool=True),
 g("rad-free","วิชาเลือกเสรี","Free electives",6)]
requirements += [req("rad-science-fixed","พื้นฐานวิทยาศาสตร์บังคับ","Compulsory science foundation",foundation_fixed,"rad-science-foundation"),
 req("rad-medical-fixed","พื้นฐานทางการแพทย์บังคับ","Compulsory medical foundation",medical,"rad-medical-foundation"),
 req("rad-professional-fixed","วิชาชีพบังคับ","Compulsory professional courses",professional,"rad-professional"),
 req("rad-professional-option","วิชาชีพบังคับเลือก (เลือก 1)","Professional elective (choose 1)",["RTM382","RTM383"],"rad-professional-choice",1)]
for suffix,cs in zip(["biology","biology-lab","statistics"],foundation_choices):
 requirements.append(req("rad-"+suffix,"พื้นฐานวิทยาศาสตร์ (เลือก 1)","Science foundation (choose 1)",cs,"rad-science-foundation",1))
data["allied-health-aa7c52098076"]={"requirementGroups":groups,"requirements":requirements,"nonCreditCourseCodes":["TU050"],
 "sourceNoteTh":"หลักสูตร 2565 รวม 141 หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ 105 และเลือกเสรี 6 เลือกชีววิทยา ปฏิบัติการชีววิทยา และสถิติอย่างละ 1 วิชา และ RTM382/RTM383 อีก 1 วิชา TU050 ไม่นับหน่วยกิตและมีเงื่อนไขยกเว้น ห้ามนับศึกษาทั่วไป พื้นฐานวิทยาศาสตร์/คณิตศาสตร์ และ TH162/TH163 เป็นเลือกเสรี",
 "sourceNoteEn":"2565 curriculum: 141 credits (GE 30, specialized 105, free electives 6). Choose one biology, biology laboratory and statistics alternative, and one of RTM382/RTM383. TU050 carries no degree credit and has exemption conditions. Free electives exclude GE, science/math foundation courses and TH162/TH163."}

# IGC: the full 2570 curriculum replaces the creditless promotional brochure.
d="Liberal-Arts/IGC-Curriculum-SIP-2026-10.pdf"
ge_fixed="TU110 TU123 LAS101 IGC111 TU140".split()
ge_choice="JM102 EL200 SA240 TU107 LAS104 LAS105 LAS106 AS125".split()
foundation="IGC131 IGC160 IGC220 IGC231 IGC261".split()
communication="IGC112 IGC113 IGC210 IGC370".split()
practice="IGC391 IGC392 IGC393 IGC394".split()
pools=[
 ("global","ความเชื่อมโยงระดับโลก","Global connections",12,"IGC242 IGC243 IGC244 IGC332 IGC333 IGC334 IGC335 IGC336 IGC442 IGC443".split()),
 ("challenges","ประเด็นท้าทายระดับโลก","Global challenges",12,"IGC252 IGC253 IGC254 IGC342 IGC343 IGC344 IGC345 IGC346 IGC347 IGC445".split()),
 ("arts","ศิลปะและวัฒนธรรมของโลก","Global arts and culture",12,"IGC262 IGC263 IGC264 IGC362 IGC363 IGC364 IGC365 IGC366 IGC463 IGC464 IGC465 IGC466".split()),
 ("digital","สมรรถนะด้านดิจิทัล","Digital competencies",6,"IGC272 IGC372 IGC375 IGC472".split()),
 ("intercultural","การสื่อสารข้ามวัฒนธรรม","Intercultural communication",6,"IGC317 IGC318 IGC319 IGC414".split()),
 ("problem-solving","ทักษะการแก้ปัญหา","Problem solving",3,"IGC353 IGC377".split()),
 ("employment","การเตรียมความพร้อมสู่การจ้างงาน","Employment preparation",3,"IGC492 IGC493".split()),
]
groups=[g("igc-ge","วิชาศึกษาทั่วไป","General education",24),
 g("igc-ge-fixed","วิชาศึกษาทั่วไปส่วนที่ 1","General education part 1",15,"igc-ge",ge_fixed),
 g("igc-ge-choice","วิชาศึกษาทั่วไปส่วนที่ 2 (เลือก 3 วิชา)","General education part 2 (choose 3)",9,"igc-ge",ge_choice,isSelectablePool=True),
 g("igc-specialized","วิชาเฉพาะ","Specialized courses",89),
 g("igc-compulsory","วิชาบังคับ","Compulsory courses",27,"igc-specialized"),
 g("igc-foundation","พื้นฐานสู่การศึกษาแบบสหวิทยาการ","Foundation to interdisciplinary studies",15,"igc-compulsory",foundation),
 g("igc-communication","พื้นฐานด้านทักษะการสื่อสารและการทำงาน","Communication and workplace foundation",12,"igc-compulsory",communication),
 g("igc-designated","วิชาบังคับเลือก","Designated electives",54,"igc-specialized"),
 g("igc-practice","สหกิจศึกษา/ฝึกงาน","Co-operative education/internship",8,"igc-specialized",practice),
 g("igc-free","วิชาเลือกเสรี","Free electives",12,cs=codes(d,lambda c:c["category"]=="elective"),isSelectablePool=True)]
requirements=[req("igc-ge-required","วิชาศึกษาทั่วไปส่วนที่ 1","General education part 1",ge_fixed,"igc-ge-fixed"),
 req("igc-ge-select-three","วิชาศึกษาทั่วไปส่วนที่ 2 (เลือก 3 วิชา)","General education part 2 (choose 3)",ge_choice,"igc-ge-choice",3),
 req("igc-foundation-required","พื้นฐานสู่การศึกษาแบบสหวิทยาการ","Foundation to interdisciplinary studies",foundation,"igc-foundation"),
 req("igc-communication-required","พื้นฐานด้านทักษะการสื่อสารและการทำงาน","Communication and workplace foundation",communication,"igc-communication"),
 req("igc-practice-required","สหกิจศึกษา/ฝึกงาน (4 วิชา)","Co-operative education/internship (4 courses)",practice,"igc-practice")]
for suffix,th,en,n,cs in pools:
 gid="igc-"+suffix
 groups.append(g(gid,th,en,n,"igc-designated",cs,isSelectablePool=True))
 requirements.append(req(gid+"-choice",th,en,cs,gid,n//3))
data["liberal-arts-80265ea2e15a"]={"courseCategoryReview":{"requiredCourseCodes":ge_fixed+foundation+communication+practice},"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร 2570 สำหรับนักศึกษาเข้าใหม่ปี 2570: รวม 125 หน่วยกิต (ศึกษาทั่วไป 24 วิชาเฉพาะ 89 และเลือกเสรี 12) IGC391/IGC392 วิชาละ 1 หน่วยกิต IGC393/IGC394 วิชาละ 3 หน่วยกิต ใช้รหัส IGC210 และ IGC370 ตามตารางรายวิชา วิชาเลือกเสรีนอกหลักสูตรต้องจัดการศึกษาเป็นภาษาอังกฤษ ต้องตรวจเงื่อนไขเกรด วิชาบังคับก่อน และการยกเว้นเพิ่มเติม",
 "sourceNoteEn":"2570 curriculum for the 2570 intake: 125 credits (GE 24, specialized 89, free electives 12). IGC391/IGC392 carry 1 credit each; IGC393/IGC394 carry 3 each. Use IGC210 and IGC370 from the definitive course tables. External free electives must be English-medium courses. Grade, prerequisite and exemption conditions still apply."}

# Social Work: 72 fixed specialized credits plus 9 designated-choice credits.
d="Official-Web-Source-Pages/Registrar-Social-Work-2568.html"
foundation=codes(d,lambda c:(c["groupTh"] or "").startswith("2.1 "))
theory=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.1 "))
human=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.2 "))
practice=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.3 "))
context=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.4.1 "))
supplement=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.4.2 "))
applied=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2.4.3 "))
minor=codes(d,lambda c:(c["groupTh"] or "").startswith("3 "))+list(set(supplement+applied)&{"SW245","SW379","SW395","SW465"})
ge=codes(d,lambda c:(c["groupTh"] or "").startswith("1."))
fixed=foundation+theory+human+practice+context
groups=[g("sw-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge,isSelectablePool=True),
 g("sw-specialized","วิชาเฉพาะ","Specialized courses",81),
 g("sw-foundation","วิชาพื้นฐาน","Foundation courses",9,"sw-specialized",foundation),
 g("sw-professional","วิชาเฉพาะด้าน","Professional courses",72,"sw-specialized"),
 g("sw-theory","ทฤษฎีพื้นฐานที่เกี่ยวข้องกับวิชาชีพ","Professional theory",6,"sw-professional",theory),
 g("sw-human","พฤติกรรมมนุษย์และสังคม","Human behavior and society",9,"sw-professional",human),
 g("sw-practice","ฝึกทักษะและฝึกภาคปฏิบัติวิชาชีพ","Professional skills and field practice",45,"sw-professional",practice),
 g("sw-designated","บริบทปัญหาและวิชาเสริม","Context and supplementary courses",12,"sw-professional"),
 g("sw-context","บริบทปัญหาของกลุ่มเป้าหมาย","Target-population context",3,"sw-designated",context),
 g("sw-supplement","วิชาเสริมวิชาชีพสังคมสงเคราะห์ (เลือก 2 วิชา)","Professional supplements (choose 2)",6,"sw-designated",supplement,isSelectablePool=True),
 g("sw-applied","สหศาสตร์และสังคมสงเคราะห์ประยุกต์ (เลือก 1 วิชา)","Interdisciplinary/applied social work (choose 1)",3,"sw-designated",applied,isSelectablePool=True),
 g("sw-minor","วิชาโทหรือวิชาเลือก","Minor or electives",15,cs=sorted(set(minor)),isSelectablePool=True),
 g("sw-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("sw-"+name+"-required",th,en,cs,"sw-"+name) for name,th,en,cs in [
 ("foundation","วิชาพื้นฐานบังคับ","Compulsory foundation",foundation),
 ("theory","ทฤษฎีพื้นฐานบังคับ","Compulsory professional theory",theory),
 ("human","พฤติกรรมมนุษย์และสังคมบังคับ","Compulsory human behavior and society",human),
 ("practice","ฝึกทักษะและภาคปฏิบัติบังคับ","Compulsory skills and field practice",practice),
 ("context","บริบทปัญหาของกลุ่มเป้าหมายบังคับ","Compulsory target-population context",context)]]
requirements += [req("sw-supplement-choice","วิชาเสริมวิชาชีพ (เลือก 2 วิชา)","Professional supplements (choose 2)",supplement,"sw-supplement",2),
 req("sw-applied-choice","สหศาสตร์และสังคมสงเคราะห์ประยุกต์ (เลือก 1 วิชา)","Interdisciplinary/applied social work (choose 1)",applied,"sw-applied",1)]
for pid in ["social-administration-f2787d8571f4","social-administration-fd182dd059a3"]:
 data[pid]={"courseCategoryReview":{"requiredCourseCodes":fixed},"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร 2568 รวม 132 หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ 81 วิชาโท/เลือก 15 และเลือกเสรี 6 วิชาเฉพาะบังคับ 72 หน่วยกิต เลือกวิชาเสริมวิชาชีพ 6 และสหศาสตร์/สังคมสงเคราะห์ประยุกต์ 3 หน่วยกิต SW301/SW401 วิชาละ 9 หน่วยกิต วิชาโทมีหลายรูปแบบ ต้องตรวจการอนุมัติวิชาโทและเงื่อนไขศึกษาทั่วไปตามรุ่นเข้าเพิ่มเติม",
 "sourceNoteEn":"2568 curriculum: 132 credits (GE 30, specialized 81, minor/electives 15, free electives 6). The specialized block has 72 fixed credits, 6 professional-supplement credits and 3 interdisciplinary/applied credits. SW301/SW401 carry 9 credits each. Minor routes, approvals and cohort-specific GE conditions still require confirmation."}

# Environmental Health: 31 foundation credits include one complete anatomy/physiology pair.
d="Public-Health/BSc-Environmental-Health-2566-Full.pdf"
foundation=codes(d,lambda c:c["groupEn"]=="Professional foundation")
medical=["MD012","MD022","PB120","PB220"]
professional=codes(d,lambda c:c["groupEn"]=="Public health professional courses")
major=codes(d,lambda c:c["groupEn"]=="Environmental health professional courses")
shared_ge="Official-Web-Source-Pages/Registrar-Science-Environmental-Science-2566.html"
ge_codes=codes(shared_ge,lambda c:(c["groupTh"] or "").startswith("1."))
groups=[g("env-ge","วิชาศึกษาทั่วไป","General education",30,cs=sorted(set(ge_codes+["SC123"])),priority=1,isSelectablePool=True),
 g("env-specialized","วิชาเฉพาะ","Specialized courses",108),
 g("env-foundation","วิชาพื้นฐานวิชาชีพ","Professional foundation",31,"env-specialized"),
 g("env-science","วิทยาศาสตร์และคณิตศาสตร์พื้นฐาน","Basic science and mathematics",27,"env-foundation",foundation),
 g("env-medical","กายวิภาคศาสตร์และสรีรวิทยา (เลือกหนึ่งชุดวิชา)","Anatomy/physiology (one complete pair)",4,"env-foundation",medical,isSelectablePool=True,
   exclusiveCourseGroups=[option("medical","MD012 และ MD022","MD012 and MD022",["MD012","MD022"]),option("public-health","PB120 และ PB220","PB120 and PB220",["PB120","PB220"])]),
 g("env-professional","วิชาชีพสาธารณสุข","Public health professional courses",31,"env-specialized",professional),
 g("env-major","วิชาชีพเฉพาะสาขา","Environmental health professional courses",46,"env-specialized",major),
 g("env-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("env-ge-required","เคมีพื้นฐานบังคับในศึกษาทั่วไป","Compulsory fundamental chemistry in GE",["SC123"],"env-ge"),
 req("env-science-required","วิทยาศาสตร์และคณิตศาสตร์พื้นฐานบังคับ","Compulsory basic science and mathematics",foundation,"env-science"),
 req("env-medical-required","กายวิภาคศาสตร์และสรีรวิทยา (เลือกหนึ่งชุดวิชา)","Anatomy/physiology (one complete pair)",medical,"env-medical",2),
 req("env-professional-required","วิชาชีพสาธารณสุขบังคับ","Compulsory public health courses",professional,"env-professional"),
 req("env-major-required","วิชาชีพอนามัยสิ่งแวดล้อมบังคับ","Compulsory environmental health courses",major,"env-major")]
for pid in ["public-health-16585c3bb6f1","public-health-2ccb3c7f459e"]:
 data[pid]={"courseCategoryReview":{"requiredCourseCodes":foundation+professional+major+["SC123"]},
  "requirementGroups":groups,"requirements":requirements,
  "sourceNoteTh":"หลักสูตร 2566 รวม 144 หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ 108 และเลือกเสรี 6 วิชาเฉพาะแบ่งเป็นพื้นฐาน 31 สาธารณสุข 31 และอนามัยสิ่งแวดล้อม 46 เลือก MD012+MD022 หรือ PB120+PB220 ทั้งชุด EN493 เท่ากับ 3 หน่วยกิต ต้องตรวจศึกษาทั่วไปครบ 5 หมวด และห้ามนับวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์หรือศึกษาทั่วไประดับ 100 เป็นเลือกเสรี",
  "sourceNoteEn":"2566 curriculum: 144 credits (GE 30, specialized 108, free electives 6). Specialized credits comprise foundation 31, public health 31 and environmental health 46. Complete MD012+MD022 or PB120+PB220 as a pair. EN493 carries 3 credits. All five GE areas are required; basic science/mathematics and 100-level GE courses are barred from free electives. Complete GE eligibility and these exclusions still require rule-level review."}

# Public Health: complete tables, including the first foundation page and field training.
for prefix,filename,ids,foundation_credits,public_credits,major_credits in [
 ("hp","BSc-Innovative-Health-Promotion-2566-Full.pdf",["public-health-acde7991b9d4"],20,30,46),
 ("oc","BSc-Occupational-Health-Safety-2566-Full.pdf",["public-health-4357bb635fb4","public-health-9ee435e88909"],31,31,46)]:
 d="Public-Health/"+filename
 foundation=codes(d,lambda c:c["groupEn"]=="Professional foundation" and c["category"]=="required")
 professional=codes(d,lambda c:c["groupEn"]=="Public health professional courses")
 major=codes(d,lambda c:c["groupEn"]=="Major professional courses")
 medical=["MD012","MD022","PB120","PB220"] if prefix=="oc" else []
 specialized=foundation_credits+public_credits+major_credits
 groups=[g(f"{prefix}-ge","วิชาศึกษาทั่วไป","General education",30,cs=sorted(set(ge_codes+["SC123"])),priority=1,isSelectablePool=True),
  g(f"{prefix}-specialized","วิชาเฉพาะ","Specialized courses",specialized),
  g(f"{prefix}-foundation","วิชาพื้นฐานวิชาชีพ","Professional foundation",foundation_credits,f"{prefix}-specialized",None if medical else foundation),
  g(f"{prefix}-professional","วิชาชีพสาธารณสุข","Public health professional courses",public_credits,f"{prefix}-specialized",professional),
  g(f"{prefix}-major","วิชาชีพเฉพาะสาขา","Major professional courses",major_credits,f"{prefix}-specialized",major),
  g(f"{prefix}-free","วิชาเลือกเสรี","Free electives",6,
    **({"cs":codes(d,lambda c:c["category"]=="elective"),"isSelectablePool":True,
        "allowManualOutsideCourses":True,"excludeCourseCodes":sorted(set(ge_100+foundation+medical+["SC123"]))} if medical else {}))]
 requirements=[req(f"{prefix}-ge-required","เคมีพื้นฐานบังคับในศึกษาทั่วไป","Compulsory fundamental chemistry in GE",["SC123"],f"{prefix}-ge"),
  req(f"{prefix}-foundation-required","วิชาพื้นฐานวิชาชีพบังคับ","Compulsory professional foundation",foundation,f"{prefix}-science" if medical else f"{prefix}-foundation"),
  req(f"{prefix}-professional-required","วิชาชีพสาธารณสุขบังคับ","Compulsory public health courses",professional,f"{prefix}-professional"),
  req(f"{prefix}-major-required","วิชาชีพเฉพาะสาขาบังคับ","Compulsory major professional courses",major,f"{prefix}-major")]
 if medical:
  groups += [g(f"{prefix}-science","วิทยาศาสตร์และคณิตศาสตร์พื้นฐาน","Basic science and mathematics",27,f"{prefix}-foundation",foundation),
   g(f"{prefix}-medical","กายวิภาคศาสตร์และสรีรวิทยา (เลือกหนึ่งชุดวิชา)","Anatomy/physiology (one complete pair)",4,f"{prefix}-foundation",medical,isSelectablePool=True,
    exclusiveCourseGroups=[option("medical","MD012 และ MD022","MD012 and MD022",["MD012","MD022"]),option("public-health","PB120 และ PB220","PB120 and PB220",["PB120","PB220"])])]
  requirements.append(req(f"{prefix}-medical-required","กายวิภาคศาสตร์และสรีรวิทยา (เลือกหนึ่งชุดวิชา)","Anatomy/physiology (one complete pair)",medical,f"{prefix}-medical",2))
 for pid in ids:
  data[pid]={"courseCategoryReview":{"requiredCourseCodes":foundation+professional+major+["SC123"]},"requirementGroups":groups,"requirements":requirements,
   "sourceNoteTh":f"หลักสูตร 2566 รวม {specialized+36} หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ {specialized} ({foundation_credits}+{public_credits}+{major_credits}) และเลือกเสรี 6 ต้องตรวจศึกษาทั่วไปครบ 5 หมวด และห้ามนับวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์หรือศึกษาทั่วไประดับ 100 เป็นเลือกเสรี"+(" เลือก MD012+MD022 หรือ PB120+PB220 ทั้งชุด" if medical else ""),
   "sourceNoteEn":f"2566 curriculum: {specialized+36} credits (GE 30, specialized {specialized} comprising {foundation_credits}+{public_credits}+{major_credits}, free electives 6). All five GE areas are required. Basic science/mathematics and 100-level GE courses are barred from free electives; complete GE eligibility and exclusion rules still require review."+(" Complete MD012+MD022 or PB120+PB220 as a pair." if medical else "")}

# Thai Political Science: common requirements and each major's own table remain separate.
d="Political-Science/BPolSci-Thai-2566.pdf"
ge_fixed=["TU122","TU124","LAS101","EL105","TU107","TU242"]
ge_service=["TU100","TU200"]
ge_electives=codes(d,lambda c:c["groupEn"]=="General education electives (9 credits)")
core=["PO210","PO211","PO241","PO271","PO300","PO321","PO380"]
outside=["EC210","EG221","EL217","EL231","EL331"]
for pid,heading in [("political-science-5de206cd398f","การเมืองการปกครอง"),("political-science-0e6dd93aec31","บริหารรัฐกิจ"),("political-science-c59123a7db69","การระหว่างประเทศ")]:
 fixed=codes(d,lambda c:c["majorHeading"]==heading and c["category"]=="required")
 electives=codes(d,lambda c:c["majorHeading"]==heading and c["category"]=="choice")
 groups=[g("pol-ge","วิชาศึกษาทั่วไป","General education",30),
  g("pol-ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",18,"pol-ge",ge_fixed),
  g("pol-ge-service","หมวดการบริการสังคม (เลือก 1 วิชา)","Social service category (choose 1)",3,"pol-ge",ge_service,isSelectablePool=True),
  g("pol-ge-electives","วิชาศึกษาทั่วไปเลือก","General education electives",9,"pol-ge",ge_electives,isSelectablePool=True),
  g("pol-specialized","วิชาเฉพาะ","Specialized courses",78),
  g("pol-core","วิชาแกน","Core courses",21,"pol-specialized",core),
  g("pol-major","วิชาเฉพาะสาขา","Major-specific courses",42,"pol-specialized"),
  g("pol-major-fixed","วิชาบังคับสาขา","Compulsory major courses",18,"pol-major",fixed),
  g("pol-outside","วิชาบังคับนอกคณะ","Compulsory outside-faculty courses",15,"pol-specialized",outside),
  g("pol-minor","วิชาโทหรือวิชาเลือก","Minor or electives",15),
  g("pol-free","วิชาเลือกเสรี","Free electives",6)]
 requirements=[req("pol-"+key+"-required",th,en,cs,"pol-"+key) for key,th,en,cs in [
  ("ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge_fixed),
  ("core","วิชาแกนบังคับ","Compulsory core",core),
  ("major-fixed","วิชาบังคับสาขา","Compulsory major courses",fixed),
  ("outside","วิชาบังคับนอกคณะ","Compulsory outside-faculty courses",outside)]]
 requirements.append(req("pol-ge-service-required","หมวดการบริการสังคม (เลือก 1 วิชา)","Social service category (choose 1)",ge_service,"pol-ge-service",1))
 if heading!="การระหว่างประเทศ":
  groups.append(g("pol-major-electives","วิชาเลือกในสาขา (8 วิชา)","Major electives (8 courses)",24,"pol-major",electives,isSelectablePool=True))
 else:
  groups.append(g("pol-major-electives","วิชาเลือกในสาขา","Major electives",24,"pol-major"))
  for key,label,en,credits in [("issues","กลุ่มวิชาประเด็นศึกษา","Issue studies",6),("areas","กลุ่มวิชาอาณาบริเวณศึกษา","Area studies",6),("seminar","กลุ่มวิชาสัมมนา","Seminar",3)]:
   text={"issues":"Issue studies (choose 2)","areas":"Area studies (choose 2)","seminar":"Seminar (choose 1)"}[key]
   cs=codes(d,lambda c:c["majorHeading"]==heading and c["groupEn"]==text)
   groups.append(g("pol-ir-"+key,label,en,credits,"pol-major-electives",cs,isSelectablePool=True))
   requirements.append(req("pol-ir-"+key+"-required",label,en,cs,"pol-ir-"+key,credits//3))
  groups.append(g("pol-ir-other","วิชาเลือกในสาขาระดับ 200 ขึ้นไป","Additional major elective at 200 level or above",3,"pol-major-electives",fixed+electives,priority=1,isSelectablePool=True))
  groups.append(g("pol-ir-language","ภาษาต่างประเทศที่ 2 (2 วิชาในภาษาเดียวกัน)","Second foreign language (2 courses in the same language)",6,"pol-major-electives"))
 data[pid]={"courseCategoryReview":{"requiredCourseCodes":ge_fixed+core+outside+fixed},"requirementGroups":groups,"requirements":requirements,
  "sourceNoteTh":"หลักสูตร 2566 รวม 129 หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ 78 วิชาโท/เลือก 15 และเลือกเสรี 6 วิชาเฉพาะมีแกน 21 สาขา 42 และบังคับนอกคณะ 15 แต่ละสาขามีวิชาบังคับเฉพาะ 6 วิชา สาขาการระหว่างประเทศต้องตรวจภาษาที่ 2 ในภาษาเดียวกันและข้อยกเว้นเมื่อเลือกเป็นวิชาโทเพิ่มเติม วิชาโท/เลือกและเลือกเสรีมีเงื่อนไขระดับวิชาและวิชาที่ห้ามนับ ต้องตรวจตามเอกสาร",
  "sourceNoteEn":"2566 curriculum: 129 credits (GE 30, specialized 78, minor/electives 15, free electives 6). Specialized credits comprise core 21, major 42 and compulsory outside-faculty courses 15. Each major has six fixed courses. International Relations requires a second-language sequence and has a replacement exception for language minors. Minor/free-elective level restrictions, excluded courses, approvals and cohort exceptions still require review."}

# GSSE: keep the official-source discrepancies visible; never infer GS412's credits.
d="School-of-Global-Studies/BA-Global-Studies-Social-Entrepreneurship-2023.pdf"
ge=codes(d,lambda c:c["groupEn"]=="Compulsory general education")
core=codes(d,lambda c:c["groupEn"]=="Required courses")
practice=codes(d,lambda c:c["groupEn"]=="Practicum courses")
si=["GS320","GS321","GS322","GS323","GS324"]
se=["GS330","GS331","GS332","GS333","GS334"]
groups=[g("gsse-ge","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",30,cs=ge),
 g("gsse-specialized","วิชาเฉพาะ","Specialized courses",93),
 g("gsse-core","วิชาบังคับ","Required courses",60,"gsse-specialized",core),
 g("gsse-practice","วิชาภาคปฏิบัติ","Practicum courses",18,"gsse-specialized",practice),
 g("gsse-minor","วิชาโท (เลือกหนึ่งกลุ่มครบ 5 วิชา)","Minor (one complete five-course group)",15,"gsse-specialized",si+se,
   isSelectablePool=True,exclusiveCourseGroups=[option("si","นวัตกรรมสังคม","Social innovation",si),option("se","การประกอบการสังคม","Social entrepreneurship",se)]),
 g("gsse-free","วิชาเลือกเสรี","Free electives",6,cs=codes(d,lambda c:c["category"]=="elective"),isSelectablePool=True)]
requirements=[req("gsse-"+name+"-required",th,en,cs,"gsse-"+name) for name,th,en,cs in [
 ("ge","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge),
 ("core","วิชาบังคับ","Required courses",core),
 ("practice","วิชาภาคปฏิบัติบังคับ","Compulsory practicum",practice)]]
focuses=[]
for key,th,en,cs in [("si","นวัตกรรมสังคม","Social innovation",si),("se","การประกอบการสังคม","Social entrepreneurship",se)]:
 gid="gsse-minor-"+key
 focuses.append({"id":gid,"nameTh":th,"nameEn":en,"kind":"minor","replaceRequirementGroupIds":["gsse-minor"],
  "requirementGroups":[g(gid,th,en,15,"gsse-specialized",cs)],
  "requirements":[req(gid+"-required","วิชาโทบังคับ",en+" compulsory courses",cs,gid)]})
data["global-studies-995257f431b9"]={"courseCategoryReview":{"requiredCourseCodes":ge+core+practice},
 "requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "sourceNoteTh":"เอกสารทางการระบุโครงสร้างรวม 129 หน่วยกิต (ศึกษาทั่วไป 30 วิชาเฉพาะ 93 และเลือกเสรี 6) แต่แผนการศึกษาใน booklet รวมได้ 126 โดย GS412 ระบุ 3 หน่วยกิต ขณะที่ทะเบียนระบุ 6 จึงยังไม่ยืนยันหน่วยกิต GS412 นอกจากนี้ทะเบียนไม่มี GS101 ซึ่ง booklet ระบุเป็นวิชาบังคับ ต้องยืนยันความขัดแย้งนี้ก่อนใช้ตรวจจบหลักสูตร",
 "sourceNoteEn":"Official structure and the faculty FAQ specify 129 credits (GE 30, specialized 93, free electives 6), but the booklet study plan totals 126. GS412 is 3 credits in the booklet and 6 in the Registrar table; its credits remain unconfirmed. The Registrar table also omits GS101, explicitly required by the booklet. These source conflicts must be resolved before certifying graduation."}

# International Economics: the detailed 2023 catalog, not the sample study plan.
d="Official-Web-Source-Pages/Economics-International-Curriculum-2023-Full.html"
fixed=["EE211","EE212","EE215","EE311","EE312","EL241","EL341"]
ge_fixed=["TU100","TU101","TU106"]
ge=codes(d,lambda c:"General Education" in (c["groupEn"] or ""))
pairs=[["MA216","MA211"],["ST216","ST211"],["EE320","EE421"],["EE325","EE425"]]
designated=["EE404","EE406","EE460"]
capstone=codes(d,lambda c:c["code"] in ["EE470","EE490","EE500"] or re.fullmatch(r"EE4\d9",c["code"]))
field=codes(d,lambda c:c["code"].startswith("EE") and int(c["code"][2:])>=300
            and c["code"] not in fixed+designated+capstone+["EE320","EE325"])
field_400=[c for c in field if int(c[2:])>=400]
minor=codes(d,lambda c:"Minor" in (c["groupEn"] or "") or "minor" in (c["groupEn"] or ""))
groups=[g("be-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge,isSelectablePool=True),
 g("be-major","วิชาเฉพาะ","Major area study",71),
 g("be-core","วิชาบังคับ","Compulsory courses",35,"be-major"),
 g("be-fixed","วิชาบังคับร่วม","Common compulsory courses",23,"be-core",fixed,priority=100),
 g("be-designated","วิชาบังคับเลือก (เลือก 1 วิชา)","Designated elective (choose 1)",3,"be-major",designated,isSelectablePool=True),
 g("be-field","วิชาเลือกเฉพาะด้าน","Cluster-elective economics",30,"be-major"),
 g("be-field-400","วิชาเลือกเศรษฐศาสตร์ระดับ 400 ขึ้นไป","Economics electives at 400 level or above",21,"be-field",field_400,priority=70,isSelectablePool=True),
 g("be-field-300","วิชาเลือกเศรษฐศาสตร์ระดับ 300 ขึ้นไป","Economics electives at 300 level or above",9,"be-field",field,priority=50,isSelectablePool=True),
 g("be-capstone","โครงงานหรือสัมมนา (เลือก 1 วิชา)","Capstone or seminar (choose 1)",3,"be-major",capstone,priority=80,isSelectablePool=True),
 g("be-minor","วิชาโทหรือวิชาเลือกที่ไม่ใช่เศรษฐศาสตร์","Minor or non-economics electives",24,cs=minor,isSelectablePool=True),
 g("be-free","วิชาเลือกเสรีที่เปิดสอนโดยโครงการ B.E. (ไม่รวมศึกษาทั่วไป)","B.E.-offered free electives (excluding GE)",6,
   cs=codes(d,lambda c:c["code"] not in ge),priority=1,isSelectablePool=True)]
requirements=[req("be-fixed-required","วิชาบังคับร่วม","Common compulsory courses",fixed,"be-fixed"),
 req("be-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge_fixed,"be-ge"),
 req("be-ge-science","หมวดวิทยาศาสตร์ (เลือก 1 วิชา)","Science category (choose 1)",["TU103","TU107"],"be-ge",1),
 req("be-ge-wellbeing","หมวดสุขภาวะ (เลือก 1 วิชา)","Wellbeing category (choose 1)",["EL295","TU108"],"be-ge",1),
 req("be-designated-required","วิชาบังคับเลือก (เลือก 1 วิชา)","Designated elective (choose 1)",designated,"be-designated",1),
 req("be-capstone-required","โครงงานหรือสัมมนา (เลือก 1 วิชา)","Capstone or seminar (choose 1)",capstone,"be-capstone",1)]
for i,pair in enumerate(pairs):
 gid=f"be-core-alternative-{i}"
 groups.append(g(gid,"วิชาบังคับทางเลือก (เลือก 1 วิชา)","Compulsory alternative (choose 1)",3,"be-core",pair,
                 priority=100,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in pair]))
 requirements.append(req(gid+"-required","วิชาบังคับทางเลือก (เลือก 1 วิชา)","Compulsory alternative (choose 1)",pair,gid,1))
focuses=[]
for kind,th,fixed_minor,electives,choice_credits in [
 ("finance","การเงิน",["FN211","FN311","FN312","AC201","BA291","FN201"],["FN313","FN424","FN456"],3),
 ("marketing","การตลาด",["MK211","MK312","BA291","MK201"],
  ["MK314","MK316","MK317","MK319","MK322","MK326","MK395"],9)]:
 gid="be-minor-"+kind
 focuses.append({"id":gid,"nameTh":"วิชาโท"+th,"nameEn":kind.title()+" minor","kind":"minor",
  "replaceRequirementGroupIds":["be-minor"],
  "descriptionTh":"วิชาโท 24 หน่วยกิต มีเงื่อนไขเกรดและ GPA ตามหลักสูตร",
  "descriptionEn":"24 minor credits; source grade and GPA conditions apply.",
  "requirementGroups":[g(gid,"วิชาโท"+th,kind.title()+" minor",24),
   g(gid+"-fixed","วิชาโทบังคับ","Compulsory minor courses",len(fixed_minor)*3,gid,fixed_minor,priority=100),
   g(gid+"-choice","วิชาโทเลือก","Minor electives",choice_credits,gid,electives,priority=70,isSelectablePool=True),
   g(gid+"-other","วิชาเลือกในหมวดวิชาโท","Additional minor-area elective",3,gid,minor,priority=50,isSelectablePool=True)],
  "requirements":[req(gid+"-required","วิชาโทบังคับ","Compulsory minor courses",fixed_minor,gid+"-fixed")]})
data["economics-2d0c081b86cc"]={"courseCategoryReview":{"requiredCourseCodes":fixed+ge_fixed},
 "requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "nonCreditCourseCodes":["EE210","EE213","EE214"],
 "sourceNoteTh":"หลักสูตรนานาชาติ 2023 รวม 131 หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ 71 วิชาโท/เลือกที่ไม่ใช่เศรษฐศาสตร์ 24 และเลือกเสรี 6 วิชาบังคับมีทางเลือก 4 คู่ EE362/EE365 วิชาละ 6 หน่วยกิต วิชาโทการเงิน/การตลาดมีเงื่อนไขเกรดและ GPA แบบ free-cluster เลือกได้ไม่เกิน 2 สาขา ต้องตรวจเงื่อนไขวิชาซ้ำซ้อน วิชาที่เปิดโดยโครงการ และรุ่นเข้าเพิ่มเติม",
 "sourceNoteEn":"International 2023 curriculum: 131 credits (GE 30, major 71, minor/non-economics electives 24, free electives 6). The core contains four alternative pairs. EE362/EE365 carry 6 credits each. Finance/Marketing minors have grade and GPA conditions; a free-cluster minor permits no more than two fields. Overlapping-course credit restrictions, B.E.-offered eligibility and cohort conditions still need confirmation."}

# Learning Sciences: the approved 2025/2026 amendments supersede parts of the base PDF.
d="Official-Web-Source-Pages/Registrar-LSED-Learning-Sciences-2567.html"
core=codes(d,lambda c:(c["groupTh"] or "").startswith("2.1"))
interest=codes(d,lambda c:(c["groupTh"] or "").startswith("2.2"))
ge_fixed=["LSE101","LSE102","LSE103","EL105","LAS101"]
english=["EL200","EL300"]
groups=[g("lse-ge","วิชาศึกษาทั่วไป","General education",30),
 g("lse-ge-fixed","ศึกษาทั่วไปบังคับ","Compulsory general education",15,"lse-ge",ge_fixed),
 g("lse-ge-history","ประเทศไทยหรือโลกสมัยใหม่ (เลือก 1 วิชา)","Thailand or modern world (choose 1)",3,"lse-ge",["LAS102","LAS104"],isSelectablePool=True),
 g("lse-ge-global","ความเท่าทันโลกและสังคมเพิ่มเติม","Additional global awareness course",3,"lse-ge"),
 g("lse-ge-science","คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี","Mathematics, science and technology",3,"lse-ge"),
 g("lse-ge-wellbeing","สุขภาวะและทักษะแห่งอนาคต","Wellbeing and future skills",3,"lse-ge"),
 g("lse-ge-service","การบริการสังคมและการเรียนรู้จากการปฏิบัติ","Social service and practical learning",3,"lse-ge"),
 g("lse-specialized","วิชาเฉพาะ","Specialized courses",90),
 g("lse-core","วิชาพื้นฐานคณะ","Faculty foundation",69,"lse-specialized",core),
 g("lse-interest","วิชาเลือกตามความสนใจ","Interest electives",15,"lse-specialized",interest,isSelectablePool=True),
 g("lse-english","วิชาภาษาอังกฤษ","English courses",6,"lse-specialized",english),
 g("lse-free","วิชาเลือกเสรี","Free electives",9)]
requirements=[req("lse-ge-fixed-required","ศึกษาทั่วไปบังคับ","Compulsory general education",ge_fixed,"lse-ge-fixed"),
 req("lse-ge-history-choose-one","ประเทศไทยหรือโลกสมัยใหม่ (เลือก 1 วิชา)","Thailand or modern world (choose 1)",["LAS102","LAS104"],"lse-ge-history",1),
 req("lse-core-required","วิชาพื้นฐานคณะ","Faculty foundation",core,"lse-core"),
 req("lse-english-required","ภาษาอังกฤษเพื่อการสื่อสารระหว่างวัฒนธรรม 1 และ 2","English for Intercultural Communication 1 and 2",english,"lse-english")]
data["learning-sciences-82b338010b3f"]={"courseCategoryReview":{"requiredCourseCodes":core+ge_fixed+english},"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร 2567 รวม 129 หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ 90 (พื้นฐาน 69 เลือกตามความสนใจ 15 ภาษาอังกฤษ 6) และเลือกเสรี 9 ฉบับแก้ไขอนุมัติ 25 ส.ค.2568 ยกเลิกบังคับ TU155 และเพิ่ม LSE338 ฉบับแก้ไขอนุมัติ 6 ส.ค.2569 อนุญาตศึกษาทั่วไประดับ 100 เป็นเลือกเสรี และเปลี่ยนชื่อ EL200/EL300 ต้องเลือกและจัดวิชาศึกษาทั่วไปเพิ่มเติมให้ตรงหมวดโดยยืนยันกับหลักสูตร",
 "sourceNoteEn":"2567 curriculum: 129 credits (GE 30, specialized 90 comprising foundation 69, interest electives 15 and English 6, free electives 9). The approved 25 August 2025 amendment removed compulsory TU155 and added LSE338. The approved 6 August 2026 amendment permits 100-level GE as free electives and renames EL200/EL300. Open GE choices need approved area eligibility and explicit group assignment; prerequisites, grades and cohort conditions require separate checks."}

# Human Potential and Wellbeing: the 18-credit Psychology minor is a distinct fixed block.
d="Official-Web-Source-Pages/Registrar-LSED-Human-Potential-Wellbeing-2569.html"
core=codes(d,lambda c:(c["groupTh"] or "").startswith("2.1"))
english=["EL200","EL300"]
designated=["HPW310","HPW311","HPW312"]
electives=codes(d,lambda c:(c["groupTh"] or "").startswith("2.4"))
minor=["PY200","PY211","PY250","PY360","PY375","PY380"]
groups=[g("hpw-ge","วิชาศึกษาทั่วไป","General education",24),
 g("hpw-ge-english","ภาษาอังกฤษศึกษาทั่วไป","General education English",3,"hpw-ge",["EL105"]),
 g("hpw-specialized","วิชาเฉพาะ","Specialized courses",96),
 g("hpw-core","วิชาบังคับด้านศักยภาพมนุษย์และสุขภาวะ","Compulsory Human Potential and Wellbeing courses",57,"hpw-specialized",core),
 g("hpw-english","วิชาภาษาอังกฤษ","English courses",6,"hpw-specialized",english),
 g("hpw-designated","วิชาบังคับเลือก","Designated electives",3,"hpw-specialized",designated,isSelectablePool=True),
 g("hpw-electives","วิชาเลือก","Major electives",12,"hpw-specialized",electives,isSelectablePool=True),
 g("hpw-minor","วิชาโทจิตวิทยา","Psychology minor",18,"hpw-specialized",minor),
 g("hpw-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("hpw-ge-english-required","ภาษาอังกฤษศึกษาทั่วไป","General education English",["EL105"],"hpw-ge-english"),
 req("hpw-core-required","วิชาบังคับด้านศักยภาพมนุษย์และสุขภาวะ","Compulsory Human Potential and Wellbeing courses",core,"hpw-core"),
 req("hpw-english-required","วิชาภาษาอังกฤษ","English courses",english,"hpw-english"),
 req("hpw-designated-choose-one","วิชาบังคับเลือก (เลือก 1 วิชา)","Designated elective (choose 1)",designated,"hpw-designated",1),
 req("hpw-minor-required","วิชาโทจิตวิทยาบังคับ","Compulsory Psychology minor",minor,"hpw-minor")]
for key,th,en,credit,cs,count in [
 ("global","ความเท่าทันโลกและสังคม","Global awareness",3,["LSE102","CIS101"],1),
 ("aesthetics","สุนทรียะและทักษะการสื่อสารเพิ่มเติม","Additional aesthetics and communication",6,["LSE101","TU116","LAS105"],2),
 ("science","คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี","Mathematics, science and technology",3,["TU107","TU156"],1),
 ("wellbeing","สุขภาวะและทักษะแห่งอนาคต","Wellbeing and future skills",6,["TU201","AH208","BT186"],2),
 ("service","การบริการสังคมและการเรียนรู้จากการปฏิบัติ","Social service and practical learning",3,["TU100","TU200"],1)]:
 groups.append(g("hpw-ge-"+key,th,en,credit,"hpw-ge",cs,isSelectablePool=True))
 requirements.append(req("hpw-ge-"+key+"-choice",th,en,cs,"hpw-ge-"+key,count))
data["learning-sciences-199651d1bbd2"]={"courseCategoryReview":{"requiredCourseCodes":core+english+minor+["EL105"]},"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตรใหม่ 2569 รวม 126 หน่วยกิต: ศึกษาทั่วไป 24 วิชาเฉพาะ 96 (57+6+3+12+18) และเลือกเสรี 6 วิชาโทจิตวิทยาบังคับ 6 วิชา PY200/PY211/PY250 ต้องได้ C ขึ้นไป ส่วน PY360/PY375/PY380 และ AH207 อาจมีรายวิชาทดแทนตามหลักสูตรเจ้าของวิชา ต้องตรวจชั่วโมงฝึกงาน เงื่อนไขเกรดและข้อกำหนดอื่นเพิ่มเติม",
 "sourceNoteEn":"New 2569 curriculum: 126 credits (GE 24, specialized 96 comprising 57+6+3+12+18, free electives 6). The Psychology minor requires six courses; PY200/PY211/PY250 require C or better. PY360/PY375/PY380 and AH207 may have approved replacements under the owning faculty curriculum. Internship hours, grades and other conditions require separate checks."}

# Cardiothoracic Technology: full faculty course table, with Registrar exam evidence.
d="CICM/BSc-Cardiothoracic-Technology-Curriculum-2566-Full.pdf"
ge=codes(d,lambda c:c["groupEn"]=="General education")
science=codes(d,lambda c:c["groupEn"]=="Basic sciences")
medical=codes(d,lambda c:c["groupEn"]=="Basic medical sciences")
professional=codes(d,lambda c:c["groupEn"]=="Professional courses")
free=codes(d,lambda c:c["groupEn"]=="Free elective options")
data["cicm-8fc1000ee7a2"]={"courseCategoryReview":{"requiredCourseCodes":ge+science+medical+professional+["CMC000"]},
 "requirementGroups":[g("cvs-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
  g("cvs-specialized","วิชาเฉพาะ","Specialized courses",97),
  g("cvs-science","วิชาพื้นฐานทางวิทยาศาสตร์","Basic sciences",12,"cvs-specialized",science),
  g("cvs-medical","วิชาพื้นฐานทางการแพทย์","Basic medical sciences",16,"cvs-specialized",medical),
  g("cvs-professional","วิชาชีพ","Professional courses",69,"cvs-specialized",professional),
  g("cvs-free","วิชาเลือกเสรี","Free electives",8,cs=free,isSelectablePool=True),
  g("cvs-exam","การสอบประมวลความรู้","Comprehensive examination",0,cs=["CMC000"],requiredCourses=1)],
 "requirements":[req("cvs-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge,"cvs-ge"),
  req("cvs-science-required","วิชาพื้นฐานทางวิทยาศาสตร์","Basic sciences",science,"cvs-science"),
  req("cvs-medical-required","วิชาพื้นฐานทางการแพทย์","Basic medical sciences",medical,"cvs-medical"),
  req("cvs-professional-required","วิชาชีพ","Professional courses",professional,"cvs-professional"),
  req("cvs-exam-required","การสอบประมวลความรู้","Comprehensive examination",["CMC000"],"cvs-exam")],
 "sourceNoteTh":"หลักสูตร 2566 รวม 135 หน่วยกิต: ศึกษาทั่วไป 30 วิชาเฉพาะ 97 (12+16+69) และเลือกเสรี 8 CMC491/492/493/494 วิชาละ 4 หน่วยกิต CMC192 เป็นเลือกเสรี 3 หน่วยกิต CMC000 เป็นสอบประมวลความรู้ 0 หน่วยกิต CMC366 ใช้ 2 หน่วยกิตตามตารางรายวิชาหน้า 9 และคำอธิบายรายวิชาหน้า 34 ซึ่งตรงกับสำนักทะเบียน แผนการศึกษาหน้า 13 และโบรชัวร์ระบุ 3 จึงบันทึกข้อขัดแย้งไว้ ต้องตรวจข้อกำหนดการสอบ ชั่วโมงฝึกงาน และเกรดเพิ่มเติม",
 "sourceNoteEn":"2566 curriculum: 135 credits (GE 30, specialized 97 comprising 12+16+69, free electives 8). CMC491/492/493/494 carry 4 credits each; CMC192 is a 3-credit free elective. CMC000 is a zero-credit comprehensive examination. CMC366 is 2 credits in the full curriculum course table p9 and course description p34, corroborated by Registrar. The study-plan p13 and brochure print 3; this discrepancy is retained in the audit. Exam outcomes, internship hours and grades require separate checks. The complete outside-course free-elective policy also needs confirmation."}

# dXI international: TU Council-approved new 2570 curriculum, distinct from Thai dX.
d="College-of-Innovation/BSc-Digital-Transformation-Innovation-International-2570.pdf"
core=codes(d,lambda c:c["groupEn"]=="Compulsory courses")
electives=codes(d,lambda c:c["groupEn"]=="Major electives")
ge_fixed=["EL105","TU140","CIS111","TU207","TU283"]
ge_pools=[("science","วิทยาศาสตร์เทคโนโลยีสารสนเทศ","Science and information technology",["TU110","TU111","TU112"]),
 ("self","การพัฒนาตนเอง","Self development",["TU120","TU123"]),
 ("thinking","การคิดวิเคราะห์ การคิดเชิงสร้างสรรค์ และการสื่อสาร","Critical thinking, creativity and communication",["LAS101","TU130","TU132","TU133"])]
groups=[g("dxi-ge","วิชาศึกษาทั่วไป","General education",24),
 g("dxi-ge-fixed","ศึกษาทั่วไปบังคับ","Compulsory general education",15,"dxi-ge",ge_fixed),
 g("dxi-specialized","วิชาเฉพาะ","Specialized courses",90),
 g("dxi-core","วิชาบังคับ","Compulsory courses",69,"dxi-specialized",core),
 g("dxi-electives","วิชาเลือก","Major electives",15,"dxi-specialized",electives,isSelectablePool=True),
 g("dxi-internship","ฝึกงาน","Internship",6,"dxi-specialized",["DX300"]),
 g("dxi-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("dxi-ge-fixed-required","ศึกษาทั่วไปบังคับ","Compulsory general education",ge_fixed,"dxi-ge-fixed"),
 req("dxi-core-required","วิชาบังคับ","Compulsory courses",core,"dxi-core"),
 req("dxi-internship-required","ฝึกงาน","Internship",["DX300"],"dxi-internship")]
for key,th,en,cs in ge_pools:
 groups.append(g("dxi-ge-"+key,th,en,3,"dxi-ge",cs,isSelectablePool=True))
 requirements.append(req("dxi-ge-"+key+"-choose-one",th+" (เลือก 1 วิชา)",en+" (choose 1)",cs,"dxi-ge-"+key,1))
data["innovation-cc07fde39ebb"]={"courseCategoryReview":{"requiredCourseCodes":core+ge_fixed+["DX300"]},
 "requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตรนานาชาติฉบับใหม่ 2570 ที่สภามหาวิทยาลัยอนุมัติ รวม 120 หน่วยกิต: ศึกษาทั่วไป 24 วิชาเฉพาะ 90 (บังคับ 69 เลือก 15 ฝึกงาน 6) และเลือกเสรี 6 วิชา DX300 ต้องได้ S และ GPA รวมไม่น้อยกว่า 2.00 เงื่อนไขเกรด ผลลัพธ์การเรียนรู้ และข้อกำหนดอื่นของมหาวิทยาลัยยังต้องตรวจเพิ่มเติม",
 "sourceNoteEn":"TU Council-approved new international curriculum 2570: 120 credits (GE 24, specialized 90 comprising compulsory 69, electives 15 and internship 6, free electives 6). DX300 requires grade S and graduation GPA must be at least 2.00. Grade, learning-outcome and other university conditions require separate confirmation."}

# SUMA 2569 uses the revised GE framework; its structure page and own course
# totals establish specialized 96, despite a later heading printing 93.
d="Interdisciplinary-Studies/SUMA-Curriculum-2569.pdf"
core=codes(d,lambda c:c["groupEn"]=="Compulsory major courses")
electives=codes(d,lambda c:c["groupEn"]=="Major electives")
ge=codes(d,lambda c:c["groupEn"]=="General education")
english=["EG214","EG221"]
groups=[g("suma-ge","วิชาศึกษาทั่วไป","General education",24),
 g("suma-ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",6,"suma-ge",["EL105","TU140"],priority=100),
 g("suma-ge-additional","ศึกษาทั่วไปส่วนที่ 2","General education part 2",9,"suma-ge",ge,priority=10,isSelectablePool=True),
 g("suma-specialized","วิชาเฉพาะ","Specialized courses",96),
 g("suma-core","วิชาเฉพาะด้าน","Major compulsory courses",72,"suma-specialized",core),
 g("suma-english","วิชาบังคับภาษา","Compulsory English",6,"suma-specialized",english),
 g("suma-electives","วิชาเลือก","Major electives",18,"suma-specialized",electives,isSelectablePool=True),
 g("suma-free","วิชาเลือกเสรี","Free electives",6,excludeCourseLevels=[100])]
requirements=[req("suma-core-required","วิชาเฉพาะด้านบังคับ","Compulsory major courses",core,"suma-core"),
 req("suma-english-required","วิชาบังคับภาษา","Compulsory English",english,"suma-english"),
 req("suma-ge-fixed-required","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",["EL105","TU140"],"suma-ge-fixed")]
for key,th,en,cs in [("science","วิทยาศาสตร์เทคโนโลยีสารสนเทศ","Science and information technology",["TU110","TU111"]),
 ("self","การพัฒนาตนเอง","Self development",["TU120","TU121","TU123"]),
 ("thinking","การคิดและการสื่อสาร","Thinking and communication",["TU130","TU132","TU133","LAS101"])]:
 groups.append(g("suma-ge-"+key,th,en,3,"suma-ge",cs,priority=90,isSelectablePool=True))
 requirements.append(req("suma-ge-"+key+"-choose-one",th+" (เลือก 1)",en+" (choose 1)",cs,"suma-ge-"+key,1))
data["interdisciplinary-382f2e30f231"]={"courseCategoryReview":{"requiredCourseCodes":core+english+["EL105","TU140"]},
 "requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตรใหม่ 2569 รวม 126 หน่วยกิต: ศึกษาทั่วไป 24 วิชาเฉพาะ 96 (72+6+18) และเลือกเสรี 6 วิชา SDG402/SDG403 บังคับ 3/12 หน่วยกิต SDG316/317/318 เป็นวิชาเลือก 1/2/3 หน่วยกิต หน้า 8 ระบุวิชาเฉพาะ 96 แต่หัวข้อหน้า 10 พิมพ์ 93 จึงใช้โครงสร้างหน้า 8 ซึ่งตรงกับผลรวมรายวิชา เลือกเสรีห้ามวิชาระดับ 1XX ทุกสาขา ต้องตรวจชั่วโมงฝึกงาน เกรด และเงื่อนไขสำเร็จการศึกษาเพิ่มเติม",
 "sourceNoteEn":"New 2569 curriculum: 126 credits (GE 24, specialized 96 comprising 72+6+18, free electives 6). Compulsory SDG402/SDG403 carry 3/12 credits; elective SDG316/SDG317/SDG318 carry 1/2/3. Structure p8 and course sums establish 96 specialized credits; the p10 heading prints 93. The discrepancy is recorded. Free electives exclude all 1XX courses. GE part 2 uses different courses from those already counted in part 1; assign additional choices to that block. Internship hours, grades and other graduation conditions require separate checks."}

# Nursing 2566: approved scanned curriculum pp10–15 and paired faculty HTML rows.
d="Official-Web-Source-Pages/Nursing-Bachelor-Current.html"
ge=codes(d,lambda c:c["groupEn"]=="General education")
foundation=codes(d,lambda c:c["groupEn"]=="Professional foundation")
theory=codes(d,lambda c:c["groupEn"]=="Professional theory")
practicum=codes(d,lambda c:c["groupEn"]=="Professional practicum")
free=codes(d,lambda c:c["groupEn"]=="Free elective options")
groups=[g("ns-ge","วิชาศึกษาทั่วไป","General education",30),
 g("ns-ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",24,"ns-ge",ge,priority=100),
 g("ns-ge-additional","วิชาศึกษาทั่วไปเพิ่มเติม","Additional general education",6,"ns-ge",ge_pool,priority=20,isSelectablePool=True),
 g("ns-specialized","วิชาเฉพาะ","Specialized courses",95),
 g("ns-foundation","วิชาพื้นฐานวิชาชีพ","Professional foundation",17,"ns-specialized",foundation),
 g("ns-professional","วิชาชีพ","Professional courses",78,"ns-specialized"),
 g("ns-theory","วิชาชีพภาคทฤษฎี","Professional theory",42,"ns-professional",theory),
 g("ns-practicum","วิชาชีพภาคปฏิบัติ","Professional practicum",36,"ns-professional",practicum),
 g("ns-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=ge_100)]
requirements=[req("ns-"+key+"-required",th,en,cs,"ns-"+key) for key,th,en,cs in [
 ("ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge),
 ("foundation","วิชาพื้นฐานวิชาชีพ","Professional foundation",foundation),
 ("theory","วิชาชีพภาคทฤษฎี","Professional theory",theory),
 ("practicum","วิชาชีพภาคปฏิบัติ","Professional practicum",practicum)]]
data["nursing-d825e66320cf"]={"courseCategoryReview":{"requiredCourseCodes":ge+foundation+theory+practicum},
 "requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตรปรับปรุง 2566 ที่สภาการพยาบาลรับรอง รวม 131 หน่วยกิต: ศึกษาทั่วไป 30 (บังคับ 24 และเลือกเพิ่มเติม 6) วิชาเฉพาะ 95 (พื้นฐานวิชาชีพ 17 ทฤษฎี 42 ปฏิบัติ 36) และเลือกเสรี 6 TU107 และ TU155 บังคับทั้งสองวิชา วิชาชีพทั้งทฤษฎีและปฏิบัติต้องได้ C ขึ้นไป วิชาศึกษาทั่วไประดับ 100 นับเป็นเลือกเสรีไม่ได้ แต่ NS131/132/133 เป็นเลือกเสรีได้ ต้องตรวจเกรด ชั่วโมงฝึกปฏิบัติ และข้อกำหนดสำเร็จการศึกษาอื่นเพิ่มเติม",
 "sourceNoteEn":"Nursing Council-approved revised curriculum 2566: 131 credits (GE 30 comprising fixed24 plus additional6; specialized95 comprising foundation17, theory42, practicum36; free electives6). Both TU107 and TU155 are compulsory. Every professional theory and practicum course requires C or better. GE100 courses cannot count as free electives; NS131/132/133 can. Other TU-offered courses may be assigned to free electives. Additional GE choices use the university GE catalog; unlisted choices require manual confirmation. Grades, practicum hours and other graduation conditions require separate checks."}

# English 2566: the current file includes a GE amendment for entrants2568 onward.
d="Liberal-Arts/BA-English-2021-Current.pdf"
core=codes(d,lambda c:c["groupEn"]=="Common core courses")
major=codes(d,lambda c:c["groupEn"]=="Compulsory major courses")
electives=codes(d,lambda c:c["groupEn"]=="Major electives")
groups=[g("eg-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge_pool,isSelectablePool=True),
 g("eg-specialized","วิชาเฉพาะ","Specialized courses",78),
 g("eg-core","วิชาแกน","Common core courses",15,"eg-specialized",core),
 g("eg-major","วิชาเฉพาะด้านบังคับ","Compulsory major courses",48,"eg-specialized",major),
 g("eg-electives","วิชาเลือก","Major electives",15,"eg-specialized",electives,isSelectablePool=True),
 g("eg-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=ge_100),
 g("eg-outside","วิชาโทหรือวิชาเลือก","Minor or outside electives",18,excludeCourseCodes=ge_100)]
requirements=[req("eg-core-required","วิชาแกนบังคับ","Compulsory core courses",core,"eg-core"),
 req("eg-major-required","วิชาเฉพาะด้านบังคับ","Compulsory major courses",major,"eg-major")]
focuses=[{"id":"eg-cohort-2566-2567","nameTh":"เข้าเรียนปี 2566–2567","nameEn":"Entrants 2566–2567","kind":"route",
 "descriptionTh":"ศึกษาทั่วไปครบ 5 หมวด 30 หน่วยกิต ก่อนข้อแก้ไข EL105","descriptionEn":"30 GE credits covering all five areas before the EL105 amendment.",
 "replaceRequirementGroupIds":["eg-ge"],"requirementGroups":[g("eg-ge-earlier","วิชาศึกษาทั่วไป","General education",30,cs=ge_pool,isSelectablePool=True)]},
 {"id":"eg-cohort-2568-onward","nameTh":"เข้าเรียนปี 2568 เป็นต้นไป","nameEn":"Entrants 2568 onward","kind":"route",
 "descriptionTh":"ตามข้อแก้ไขหน้า 13 บังคับ EL105 ในวิชาศึกษาทั่วไป","descriptionEn":"The amendment on p13 makes EL105 compulsory within GE.",
 "replaceRequirementGroupIds":["eg-ge"],"requirementGroups":[g("eg-ge-current","วิชาศึกษาทั่วไป","General education",30),
 g("eg-ge-el105","ทักษะการสื่อสารทางภาษาอังกฤษ","English communication",3,"eg-ge-current",["EL105"],priority=100),
 g("eg-ge-other","วิชาศึกษาทั่วไปอื่น","Other general education",27,"eg-ge-current",[c for c in ge_pool if c!="EL105"],isSelectablePool=True)],
 "requirements":[req("eg-ge-el105-required","ทักษะการสื่อสารทางภาษาอังกฤษ","English communication",["EL105"],"eg-ge-el105")]}]
data["liberal-arts-cb8d0ea97cfd"]={"courseCategoryReview":{"requiredCourseCodes":core+major},"requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "sourceNoteTh":"หลักสูตรปรับปรุง 2566 รวม 132 หน่วยกิต: ศึกษาทั่วไป30 วิชาเฉพาะ78 (แกน15 บังคับ48 เลือก15) วิชาโท/เลือกนอกสาขา18 และเลือกเสรี6 EG386=3 หน่วยกิต ฝึกงาน200ชั่วโมง ข้อแก้ไขหน้า13 บังคับ EL105 สำหรับผู้เข้าปี2568 เป็นต้นไป โปรดเลือกกลุ่มรุ่นให้ตรง วิชา GE100 ห้ามนับเป็นเลือกเสรีหรือเลือกนอกสาขา ต้องตรวจครบ5หมวด GE เกณฑ์ไม่เกิน4คณะสำหรับเลือกนอกสาขา การยกเว้นวิชา และ GPA2.00 เพิ่มเติม",
 "sourceNoteEn":"Revised 2566 curriculum: 132 credits (GE30, specialized78 comprising core15/compulsory48/elective15, minor or outside electives18, free6). EG386=3 with 200 internship hours. The p13 amendment makes EL105 compulsory for entrants2568 onward; select the matching entrant cohort. GE100 is excluded from free and outside electives. GE must cover all five areas; outside electives span no more than four faculties. Approved exemptions, GPA2.00 and other conditions need separate checks."}

# Software Engineering 2566: fixed69 with three alternative pairs and one 9-credit route.
d="Engineering/BEng-Software-Engineering-2566.pdf"
ge=codes(d,lambda c:c["groupEn"]=="General education")
core=["MA111","TSE100","SC135","SF230","CN200"]
core_pair=["CN204","SF250"]
major_pairs=[["CN240","SF251"],["CN340","SF355"]]
major=codes(d,lambda c:c["groupEn"]=="Major compulsory courses" and c["category"]=="required")
outside=["DE321","DE322"]
project=["SF404","SF405"]
project_electives=["SF414","CN341","CN351","CN418","CN478"]
exchange=["SF411","SF412","SF413"]
intern=["SF407"]
route=project+project_electives+exchange+intern
groups=[g("se-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
 g("se-specialized","วิชาเฉพาะ","Specialized courses",93),
 g("se-core","วิชาแกน","Common core courses",15,"se-specialized"),
 g("se-core-fixed","วิชาแกนบังคับ","Compulsory core courses",12,"se-core",core),
 g("se-core-pair","ทฤษฎีความน่าจะเป็น (เลือก1)","Probability (choose1)",3,"se-core",core_pair,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in core_pair]),
 g("se-specific","วิชาเฉพาะด้าน","Major-specific courses",78,"se-specialized"),
 g("se-required","วิชาบังคับทางวิศวกรรม","Compulsory engineering courses",69,"se-specific"),
 g("se-major-fixed","วิชาบังคับในสาขาร่วม","Common compulsory major courses",57,"se-required",major),
 g("se-outside","วิชาบังคับนอกสาขา","Compulsory courses outside the major",6,"se-required",outside),
 g("se-route","วิชาเลือกทางวิศวกรรม (เลือก1รูปแบบ)","Engineering elective route (choose1)",9,"se-specific",route,isSelectablePool=True,
 exclusiveCourseGroups=[option("project","โครงงานและวิชาเลือก","Project and electives",project+project_electives),option("exchange","แลกเปลี่ยนต่างประเทศ","Overseas exchange",exchange),option("intern","ฝึกงานระยะยาว","Long-term internship",intern)]),
 g("se-free","วิชาเลือกเสรี","Free electives",6,excludeCourseLevels=[0,100])]
requirements=[req("se-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory GE",ge,"se-ge"),
 req("se-core-required","วิชาแกนบังคับ","Compulsory core",core,"se-core-fixed"),
 req("se-core-pair-required","ทฤษฎีความน่าจะเป็น (เลือก1)","Probability (choose1)",core_pair,"se-core-pair",1),
 req("se-major-required","วิชาบังคับในสาขา","Compulsory major courses",major,"se-major-fixed"),
 req("se-outside-required","วิชาบังคับนอกสาขา","Compulsory outside courses",outside,"se-outside"),
 {"id":"se-route-required","nameTh":"วิชาบังคับในรูปแบบที่เลือก","nameEn":"Required courses within the selected route","type":"credits","courseCodes":project+exchange+intern,"groupId":"se-route","requiredCredits":3}]
for i,pair in enumerate(major_pairs):
 gid=f"se-major-pair-{i}"
 groups.append(g(gid,"วิชาบังคับทางเลือก (เลือก1)","Compulsory alternative (choose1)",3,"se-required",pair,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in pair]))
 requirements.append(req(gid+"-required","วิชาบังคับทางเลือก (เลือก1)","Compulsory alternative (choose1)",pair,gid,1))
focuses=[]
for key,th,en,cs in [("project","โครงงานและวิชาเลือก","Project and electives",project),("exchange","แลกเปลี่ยนต่างประเทศ","Overseas exchange",exchange),("intern","ฝึกงานระยะยาว","Long-term internship",intern)]:
 gid="se-route-"+key
 fg=[g(gid,th,en,9,"se-specific")]
 if key=="project":fg += [g(gid+"-core","โครงงานบังคับ","Compulsory projects",3,gid,cs),g(gid+"-electives","วิชาเลือก (เลือก2)","Electives (choose2)",6,gid,project_electives,isSelectablePool=True)]
 else:fg[0].update(courseCodes=cs,matchPriority=100)
 focuses.append({"id":gid,"nameTh":th,"nameEn":en,"kind":"route","replaceRequirementGroupIds":["se-route"],"requirementGroups":fg,
 "requirements":[req(gid+"-required",th,en,cs,gid+"-core" if key=="project" else gid)]})
data["engineering-5030cd7083f0"]={"courseCategoryReview":{"requiredCourseCodes":ge+core+major+outside},"requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "sourceNoteTh":"หลักสูตร2566 รวม129: ศึกษาทั่วไป30 เฉพาะ93 (แกน15 บังคับวิศวกรรม69 เลือก9) และเสรี6 คู่ทางเลือก CN204/SF250, CN240/SF251, CN340/SF355 เลือกคู่ละ1 วิชา SF403=1 ฝึก240ชั่วโมง เลือก1รูปแบบ: SF404+SF405 และวิชาเลือก2วิชา, SF411+SF412+SF413, หรือ SF407=9 ฝึก480ชั่วโมง เสรีต้องรหัส200ขึ้นไป ต้องตรวจเกรด ชั่วโมงฝึกงาน และเงื่อนไขอื่นเพิ่มเติม",
 "sourceNoteEn":"2566 curriculum: 129 credits (GE30, specialized93 comprising core15/compulsory engineering69/elective9, free6). Choose one course in each pair CN204/SF250, CN240/SF251, CN340/SF355. SF403=1 with240hours. Choose one route: SF404+SF405 plus two electives, all SF411/SF412/SF413, or SF407=9 with480hours. Free electives require codes200 or above. Grades, internship hours and other conditions need separate checks."}

# Physical Therapy 2569: professional12+70+20, with two GE alternatives.
d="Allied-Health/BSc-Physical-Therapy-2569.pdf"
foundation=codes(d,lambda c:c["groupEn"]=="Professional foundation")
major=codes(d,lambda c:c["groupEn"]=="Professional compulsory courses")
practice=codes(d,lambda c:c["groupEn"]=="Clinical practice")
ge=codes(d,lambda c:c["groupEn"]=="General education" and c["category"]=="required")
groups=[g("pt-ge","วิชาศึกษาทั่วไป","General education",24),
 g("pt-ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",18,"pt-ge",ge),
 g("pt-specialized","วิชาเฉพาะ","Specialized courses",102),
 g("pt-foundation","วิชาพื้นฐานด้านวิชาชีพ","Professional foundation",12,"pt-specialized",foundation),
 g("pt-major","วิชาบังคับ","Compulsory professional courses",70,"pt-specialized",major),
 g("pt-practice","วิชาฝึกปฏิบัติงาน","Clinical practice",20,"pt-specialized",practice),
 g("pt-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("pt-"+key+"-required",th,en,cs,"pt-"+key) for key,th,en,cs in [
 ("ge-fixed","วิชาศึกษาทั่วไปบังคับ","Compulsory GE",ge),("foundation","วิชาพื้นฐานวิชาชีพ","Professional foundation",foundation),
 ("major","วิชาบังคับ","Compulsory professional courses",major),("practice","วิชาฝึกปฏิบัติงาน","Clinical practice",practice)]]
for key,th,en,cs in [("global","หมวดความเท่าทันโลกและสังคม","Global awareness and social literacy",["TU109","CIS105"]),
 ("wellbeing","หมวดสุขภาวะและทักษะแห่งอนาคต","Wellbeing and future skills",["TU108","TU242"])]:
 gid="pt-ge-"+key
 groups.append(g(gid,th,en,3,"pt-ge",cs,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in cs]))
 requirements.append(req(gid+"-required",th+" (เลือก1)",en+" (choose1)",cs,gid,1))
data["allied-health-d2c692308b76"]={"courseCategoryReview":{"requiredCourseCodes":ge+foundation+major+practice},"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร2569 รวม132หน่วยกิต: ศึกษาทั่วไป24 เฉพาะ102 (พื้นฐาน12 บังคับ70 ฝึกปฏิบัติ20) และเสรี6 วิชาPPทั้ง40วิชาบังคับ TU109/CIS105 และ TU108/TU242 เลือกคู่ละ1 รายวิชา AH203/204/206 เป็นรายวิชาบริการหลักสูตรอื่น ต้องตรวจเกรด ชั่วโมงปฏิบัติ และเงื่อนไขวิชาชีพเพิ่มเติม",
 "sourceNoteEn":"2569 curriculum: 132 credits (GE24, specialized102 comprising foundation12/compulsory70/clinical practice20, free6). All40 PP courses are compulsory. Choose one of TU109/CIS105 and one of TU108/TU242. AH203/204/206 are service courses for other programs and are not professional requirements. Grades, clinical hours, professional eligibility and other conditions need separate checks."}

# Journalism 2566: five GE area minima, one domain fixed pair and one major.
d="Journalism-and-Mass-Communication/BA-Journalism-2566.pdf"
core=["JC200","JC201","JC202","JC203","JC300","JC302","JC304"]
capstone=["JC490","JC491"]
domain=["JC205","JC206","JC207","JC208","JC209","JC210","JC220","JC230","JC250","JC260","JC270"]
fixed_pairs=[["JC205","JC207"],["JC208","JC209"]]
major_all=codes(d,lambda c:c["groupEn"]=="Major courses (choose one major)")
languages=["EL202","EL271","TH241","CH171","CH172","AS171","AS172"]
social=["PH201","PH211","PH221","PH271","PY200","TH203","HR201","SO201","SO350","PO211","EC210"]
major_specs=[("journalism","วารสารศาสตร์","Journalism",["JC21","JC31","JC41"],["JC211","JC212","JC311","JC312","JC410"],15,"JC210"),
 ("administration","บริหารการสื่อสาร","Communication administration",["JC22","JC32","JC42"],["JC221","JC224","JC321","JC322","JC421","JC422"],18,"JC220"),
 ("broadcasting","วิทยุโทรทัศน์และสื่อดิจิทัล","Broadcasting and digital media",["JC23","JC33","JC43"],["JC231","JC232","JC233","JC234","JC235"],15,"JC230"),
 ("corporate","สื่อสารองค์กร","Corporate communication",["JC25","JC35","JC45"],["JC251","JC351","JC352","JC353","JC453","JC456"],18,"JC250"),
 ("advertising","โฆษณา","Advertising",["JC26","JC36","JC46"],["JC262","JC361","JC364","JC461","JC463"],15,"JC260"),
 ("film","ภาพยนตร์และภาพถ่าย","Film and photography",["JC27","JC28","JC37","JC38","JC47","JC48"],["JC370","JC489"],4,"JC270")]
major_pools={key:[c for c in major_all if any(c.startswith(prefix) for prefix in prefixes)] for key,th,en,prefixes,fixed,credits,entry in major_specs}
assert sum(len(cs) for cs in major_pools.values())==110

groups=[g("jc-ge","วิชาศึกษาทั่วไป","General education",30),
 g("jc-specialized","วิชาเฉพาะ","Specialized courses",93),
 g("jc-required","วิชาบังคับ","Required courses",78,"jc-specialized"),
 g("jc-core","วิชาแกนคณะ","Faculty core",24,"jc-required"),
 g("jc-core-fixed","วิชาแกนคณะบังคับร่วม","Common compulsory faculty core",21,"jc-core",core),
 g("jc-capstone","ฝึกงานหรือศึกษาเฉพาะเรื่อง (เลือก1)","Internship or individual studies (choose1)",3,"jc-core",capstone,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in capstone]),
 g("jc-choice","วิชาบังคับเลือก","Required choices",42,"jc-required"),
 g("jc-domain","วิชาบังคับหมวด","Domain requirements",15,"jc-choice"),
 g("jc-domain-fixed","วิชาบังคับหมวด (เลือกครบ1คู่)","Compulsory domain courses (one complete pair)",6,"jc-domain",[c for pair in fixed_pairs for c in pair],priority=100,
 exclusiveCourseGroups=[option("production","วารสารศาสตร์และการผลิตสื่อ","Journalism and media production",fixed_pairs[0]),option("strategic","การสื่อสารเชิงกลยุทธ์","Strategic communication",fixed_pairs[1])],isSelectablePool=True),
 g("jc-domain-electives","วิชาเลือกหมวด","Domain electives",9,"jc-domain",domain,priority=10,isSelectablePool=True),
 g("jc-major","วิชาบังคับกลุ่มวิชา (เลือก1กลุ่ม)","Major requirements (choose1 major)",27,"jc-choice",major_all,isSelectablePool=True,
 exclusiveCourseGroups=[option(key,th,en,major_pools[key]) for key,th,en,prefixes,fixed,credits,entry in major_specs]),
 g("jc-outside","วิชาบังคับนอกคณะ","Required outside courses",12,"jc-required"),
 g("jc-outside-language","หมวดภาษา","Language courses",6,"jc-outside",languages,isSelectablePool=True),
 g("jc-outside-social","หมวดสังคมศาสตร์","Social science courses",6,"jc-outside",social,isSelectablePool=True),
 g("jc-minor","วิชาโทหรือวิชาเลือก","Minor or electives",15,"jc-specialized"),
 g("jc-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=ge_100)]
requirements=[req("jc-core-required","วิชาแกนคณะบังคับร่วม","Common compulsory faculty core",core,"jc-core-fixed"),
 req("jc-capstone-required","ฝึกงานหรือศึกษาเฉพาะเรื่อง (เลือก1)","Internship or individual studies (choose1)",capstone,"jc-capstone",1)]
for key,th,en,total in [("global","ความเท่าทันโลกและสังคม","Global awareness and social literacy",9),
 ("aesthetics","สุนทรียะและทักษะการสื่อสาร","Aesthetics and communication skills",9),
 ("science","คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี","Mathematics, science and technology",3),
 ("wellbeing","สุขภาวะและทักษะแห่งอนาคต","Well-being and future skills",6),
 ("service","การบริการสังคมและการเรียนรู้จากการปฏิบัติ","Social services and experiential learning",3)]:
 groups.append(g("jc-ge-"+key,th,en,total,"jc-ge",codes(d,lambda c:c["groupEn"]==en),isSelectablePool=True))
focuses=[]
for key,th,en,prefixes,fixed,total,entry in major_specs:
 gid="jc-major-"+key
 pool=[c for c in major_pools[key] if c not in fixed]
 focuses.append({"id":gid,"nameTh":th,"nameEn":en,"kind":"focus","replaceRequirementGroupIds":["jc-major"],
 "requirementGroups":[g(gid,th,en,27,"jc-choice"),g(gid+"-fixed","วิชาบังคับกลุ่มวิชา","Compulsory major courses",total,gid,fixed),
 g(gid+"-electives","วิชาบังคับเลือกกลุ่มวิชา","Major required electives",27-total,gid,pool,isSelectablePool=True)],
 "requirements":[req(gid+"-required","วิชาบังคับกลุ่มวิชา","Compulsory major courses",fixed,gid+"-fixed"),
 req(gid+"-entry-required","วิชาพื้นฐานกลุ่มวิชา (เกรดCขึ้นไป)","Major foundation (C or better)",[entry],"jc-domain-electives")],
 "descriptionTh":"วิชาพื้นฐานกลุ่มวิชาต้องได้ C ขึ้นไปตามข้อกำหนด","descriptionEn":"The major foundation course requires C or better under the published rules."})
data["journalism-808032ba4732"]={"courseCategoryReview":{"requiredCourseCodes":core},"requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "sourceNoteTh":"หลักสูตร2566 รวม129: ศึกษาทั่วไป30 (9/9/3/6/3) เฉพาะ93 (แกน24 บังคับหมวด15 กลุ่มวิชา27 นอกคณะ12 โท/เลือก15) และเสรี6 JC490/491 เลือก1วิชา3หน่วยกิต บังคับหมวดเลือกคู่ JC205+JC207 หรือ JC208+JC209 ให้ครบ6 และวิชาอื่นในหมวด9 โปรดเลือกกลุ่มวิชาเอกเพื่อใช้ข้อกำหนดเฉพาะ วิชาคู่อื่นที่ไม่ใช้บังคับหมวดสามารถจัดเข้าวิชาเลือกหมวดได้ ภาพยนตร์/ภาพถ่ายบังคับ4+เลือกอย่างน้อย23ตามเอกสาร เสรีห้าม GE100 ต้องตรวจเกรดC วิชาโท เกณฑ์เลือกไม่เกิน4สาขา และความเชื่อมโยงหมวด/กลุ่มวิชาเพิ่มเติม หน้า18ระบุJC301ในเงื่อนไขเกรดแต่ไม่มีในตารางปัจจุบันและหน้าเว็บคณะระบุJC201 จึงยังต้องยืนยัน",
 "sourceNoteEn":"2566 curriculum: 129 credits (GE30 split9/9/3/6/3, specialized93 comprising core24/domain15/major27/outside12/minor-or-electives15, free6). Choose JC490 or JC491, each3. Complete the JC205+JC207 or JC208+JC209 domain pair6, then other domain courses9; unused pair courses may be assigned to domain electives. Select a major to check its specific compulsory set. Film/Photography retains the printed fixed4 plus minimum23 elective credits. GE100 cannot count as free electives. Grade C, minor rules, the four-subject-area limit and domain/major correspondence need separate checks. The PDFp18 grade list prints JC301 absent from the current table; the faculty website lists JC201 instead, so this remains a recorded source discrepancy."}

# Data Science and Innovation 2566: the internship and all three project /
# cooperative courses are compulsory, rather than alternative routes.
d="Interdisciplinary-Studies/DSI-Data-Science-Innovation-2566.pdf"
common=codes(d,lambda c:c["groupEn"]=="Common faculty core")
foundation=codes(d,lambda c:c["groupEn"]=="Data science foundation")
major=codes(d,lambda c:c["groupEn"]=="Major compulsory courses")
electives=codes(d,lambda c:c["groupEn"]=="Major electives")
internship=["DSI380"]
projects=["DSI381","DSI480","DSI490"]
groups=[g("dsi-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge_pool,isSelectablePool=True),
 g("dsi-specialized","วิชาเฉพาะ","Specialized courses",81),
 g("dsi-common","วิชาแกนคณะ","Common faculty core",12,"dsi-specialized",common),
 g("dsi-foundation","วิชาพื้นฐานทางวิทยาศาสตร์ข้อมูล","Data science foundation",21,"dsi-specialized",foundation),
 g("dsi-major","วิชาเอกบังคับ","Compulsory major courses",36,"dsi-specialized",major),
 g("dsi-electives","วิชาเอกเลือก","Major electives",12,"dsi-specialized",electives,isSelectablePool=True),
 g("dsi-internship","ฝึกงาน","Internship",1,cs=internship),
 g("dsi-projects","โครงงานและสหกิจศึกษา","Projects and cooperative education",12,cs=projects),
 g("dsi-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("dsi-"+key+"-required",th,en,cs,"dsi-"+key) for key,th,en,cs in [
 ("common","วิชาแกนคณะ","Common faculty core",common),
 ("foundation","วิชาพื้นฐานทางวิทยาศาสตร์ข้อมูล","Data science foundation",foundation),
 ("major","วิชาเอกบังคับ","Compulsory major courses",major),
 ("internship","ฝึกงาน","Internship",internship),
 ("projects","โครงงานและสหกิจศึกษาบังคับ","Compulsory projects and cooperative education",projects)]]
data["interdisciplinary-65ac672f82c5"]={"courseCategoryReview":{"requiredCourseCodes":common+foundation+major+internship+projects},
 "requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"หลักสูตร2566 รวม130หน่วยกิต: ศึกษาทั่วไป30 วิชาเฉพาะ81 (แกนคณะ12 พื้นฐาน21 เอกบังคับ36 เอกเลือก12) ฝึกงานDSI380=1 โครงงาน/สหกิจDSI381+DSI480+DSI490=12 และเสรี6 ต้องเรียนทั้งสามวิชาโครงงาน/สหกิจ วิชาเอกเลือกอย่างน้อย4วิชา เอกสารกล่าวถึง5กลุ่มแต่แสดง6หัวข้อ จึงเก็บครบ23ตัวเลือกตามตาราง ศึกษาทั่วไปต้องครอบคลุม5หมวด ต้องตรวจชั่วโมงฝึกงาน240ชั่วโมง เกรด และเงื่อนไขอื่นเพิ่มเติม",
 "sourceNoteEn":"2566 curriculum: 130 credits (GE30, specialized81 comprising common12/foundation21/compulsory major36/major electives12, internship DSI380=1, projects and cooperative education DSI381+DSI480+DSI490=12, free6). All three project/cooperative courses are compulsory. Major electives require at least four courses. The source says five elective areas but prints six headings; all23 table options are retained. GE must cover all five areas. The240-hour internship, grades and other conditions need separate checks."}

# Textile and Fashion Design 2566: shared faculty/program core, separate
# compulsory major sets, and two of the four textile emphasis courses.
d="Fine-Arts/Textile-and-Fashion-Design-Curriculum.pdf"
faculty=codes(d,lambda c:c["groupEn"]=="Faculty core")
common=codes(d,lambda c:c["groupEn"]=="Common program core")
electives=codes(d,lambda c:c["groupEn"]=="Major electives")
english=codes(d,lambda c:c["groupEn"]=="Outside-major English options")
emphasis=codes(d,lambda c:c["groupEn"]=="Textile design emphasis (choose2)")
for pid,key,th,en,major_group,credits in [
 ("fine-arts-7384647700c1","textile","ออกแบบสิ่งทอ","Textile design","Textile design compulsory courses",48),
 ("fine-arts-ebf62fa28284","fashion","ออกแบบแฟชั่น","Fashion design","Fashion design compulsory courses",54)]:
 major=codes(d,lambda c:c["groupEn"]==major_group)
 prefix="tfd-"+key
 groups=[g(prefix+"-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge_pool,isSelectablePool=True),
  g(prefix+"-specialized","วิชาเฉพาะ","Specialized courses",91),
  g(prefix+"-faculty","วิชาแกนคณะ","Faculty core",6,prefix+"-specialized",faculty),
  g(prefix+"-common","วิชาพื้นฐานเอก","Common program core",25,prefix+"-specialized",common),
  g(prefix+"-major","วิชาเอกบังคับ"+th,"Compulsory "+en.lower()+" courses",credits,prefix+"-specialized",major),
  g(prefix+"-electives","วิชาเอกเลือก","Major electives",3,prefix+"-specialized",electives,isSelectablePool=True),
  g(prefix+"-english","วิชานอกสาขาภาษาอังกฤษ","Outside-major English",3,prefix+"-specialized",english,coursePrefixes=["EL","EG"],isSelectablePool=True),
  g(prefix+"-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=ge_100)]
 requirements=[req(prefix+"-"+kind+"-required",label_th,label_en,cs,prefix+"-"+kind) for kind,label_th,label_en,cs in [
  ("faculty","วิชาแกนคณะ","Faculty core",faculty),("common","วิชาพื้นฐานเอก","Common program core",common),
  ("major","วิชาเอกบังคับ"+th,"Compulsory "+en.lower()+" courses",major)]]
 if key=="textile":
  groups.append(g(prefix+"-emphasis","วิชาเอกบังคับเลือก (เลือก2)","Textile emphasis (choose2)",6,prefix+"-specialized",emphasis,isSelectablePool=True))
  requirements.append(req(prefix+"-emphasis-required","วิชาเอกบังคับเลือก (เลือก2)","Textile emphasis (choose2)",emphasis,prefix+"-emphasis",2))
 data[pid]={"courseCategoryReview":{"requiredCourseCodes":faculty+common+major},"requirementGroups":groups,"requirements":requirements,
  "sourceNoteTh":"หลักสูตร2566 รวม127หน่วยกิต: ศึกษาทั่วไป30 วิชาเฉพาะ91 และเสรี6 แกนคณะ6 พื้นฐานเอกร่วม25 "+("สิ่งทอบังคับ48และเลือก2จากTTD311/312/313/314รวม6" if key=="textile" else "แฟชั่นบังคับ54 ไม่มีวิชาบังคับกลุ่มTTD311/312/313/314")+" เอกเลือก3 นอกสาขาภาษาอังกฤษ3 เลือกวิชาEL/EGหรือFA216/FA316ตามเอกสาร GE100ไม่นับเป็นเสรี ศึกษาทั่วไปต้องครอบคลุม5หมวด TTD386ใช้รหัสอังกฤษตามตารางแต่รหัสไทยระบุอพภ.386 ต้องยืนยันความต่างนี้ ตลอดจนเกรดและเงื่อนไขอื่น",
  "sourceNoteEn":"2566 curriculum: 127 credits (GE30, specialized91, free6). Faculty core6, common program core25, "+("compulsory textile48 plus two of TTD311/312/313/314 for6" if key=="textile" else "compulsory fashion54; TTD311/312/313/314 are not fashion requirements")+", major electives3 and outside-major English3. The English block permits EL/EG courses or FA216/FA316 under the source policy. GE100 cannot count as free electives. GE must cover all five areas. TTD386 retains the printed English code, whereas its Thai prefix prints อพภ.386; this discrepancy, grades and other conditions require confirmation."}

# Faculty Engineering 2566: shared GE/foundation, with program-specific
# project/cooperative routes and Electrical branch choices.
for pid,stem,key,total,compulsory,route_total in [
 ("engineering-fa99fe0b64e2","Mechanical","me",142,69,12),
 ("engineering-650e4ffbc855","Civil","ce",142,66,15),
 ("engineering-6ae172b33e83","Electrical","le",148,56,31)]:
 d="Engineering/BEng-"+stem+"-Engineering-2566-Faculty.pdf"
 ge=codes(d,lambda c:c["groupEn"]=="General education" and c["category"]=="required")
 science=codes(d,lambda c:c["groupEn"]=="Mathematics and science foundation")
 foundation=codes(d,lambda c:c["groupEn"]=="Engineering foundation")
 major=codes(d,lambda c:c["groupEn"]=="Compulsory major courses")
 outside=codes(d,lambda c:c["groupEn"]=="Compulsory outside courses")
 groups=[g(key+"-ge","วิชาศึกษาทั่วไป","General education",30),
  g(key+"-ge-fixed","วิชาศึกษาทั่วไปบังคับร่วม","Common compulsory general education",21,key+"-ge",ge),
  g(key+"-specialized","วิชาเฉพาะ","Specialized courses",total-36),
  g(key+"-foundation","วิชาเฉพาะพื้นฐาน","Foundation courses",25,key+"-specialized"),
  g(key+"-science","พื้นฐานคณิตศาสตร์และวิทยาศาสตร์","Mathematics and science foundation",18,key+"-foundation",science),
  g(key+"-engineering","พื้นฐานทางวิศวกรรม","Engineering foundation",7,key+"-foundation",foundation),
  g(key+"-specific","วิชาเฉพาะด้าน","Specific courses",total-61,key+"-specialized"),
  g(key+"-compulsory","กลุ่มวิชาบังคับทางวิศวกรรม","Compulsory engineering courses",compulsory,key+"-specific"),
  g(key+"-major","วิชาบังคับในสาขา","Compulsory major courses",compulsory-(14 if key=="me" else 3),key+"-compulsory",major),
  g(key+"-outside","วิชาบังคับนอกสาขา","Compulsory outside courses",14 if key=="me" else 3,key+"-compulsory",outside),
  g(key+"-free","วิชาเลือกเสรี","Free electives",6,excludeCourseLevels=[0,100])]
 requirements=[req(key+"-"+kind+"-required",th,en,cs,key+"-"+kind) for kind,th,en,cs in [
  ("ge-fixed","วิชาศึกษาทั่วไปบังคับร่วม","Common compulsory GE",ge),
  ("science","พื้นฐานคณิตศาสตร์และวิทยาศาสตร์","Mathematics and science foundation",science),
  ("engineering","พื้นฐานทางวิศวกรรม","Engineering foundation",foundation),
  ("major","วิชาบังคับในสาขา","Compulsory major courses",major),
  ("outside","วิชาบังคับนอกสาขา","Compulsory outside courses",outside)]]
 for area,th,en,cs in [("global","ความเท่าทันโลกและสังคม","Global awareness and social literacy",["TU101","TU109"]),
  ("aesthetics","สุนทรียะและทักษะการสื่อสาร","Aesthetics and communication skills",["TU102","TU106"]),
  ("science","คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี","Mathematics, science and technology",["CHE106","CHE107","TU103","TU107"])]:
  gid=key+"-ge-"+area
  groups.append(g(gid,th+" (เลือก1)",en+" (choose1)",3,key+"-ge",cs,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in cs]))
  requirements.append(req(gid+"-required",th+" (เลือก1)",en+" (choose1)",cs,gid,1))
 focuses=[]
 if key in ["me","ce"]:
  electives=codes(d,lambda c:c["groupEn"]=="Engineering electives")
  project=["ME480","ME481"] if key=="me" else ["CE492"]
  internship=["ME482","ME483"] if key=="me" else ["CE592"]
  groups.append(g(key+"-route","วิชาเลือกทางวิศวกรรม (เลือก1รูปแบบ)","Engineering elective route (choose1)",route_total,key+"-specific",project+internship+electives,isSelectablePool=True,
   exclusiveCourseGroups=[option("project","โครงงานและวิชาเลือก","Project and electives",project+electives),option("internship","สหกิจ/ฝึกงานระยะยาวและวิชาเลือก","Cooperative/long-term internship and electives",internship+electives)]))
  requirements.append(req(key+"-route-required","วิชาบังคับในรูปแบบที่เลือก","Compulsory courses in selected route",project+internship,key+"-route",2 if key=="me" else 1))
  for route,th,en,cs,credits in [("project","โครงงานและวิชาเลือก","Project and electives",project,3),
   ("internship","สหกิจ/ฝึกงานระยะยาวและวิชาเลือก","Cooperative/long-term internship and electives",internship,9)]:
   gid=key+"-route-"+route
   focuses.append({"id":gid,"nameTh":th,"nameEn":en,"kind":"route","replaceRequirementGroupIds":[key+"-route"],
    "requirementGroups":[g(gid,th,en,route_total,key+"-specific"),
     g(gid+"-fixed","วิชาบังคับในรูปแบบที่เลือก","Compulsory route courses",credits,gid,cs),
     g(gid+"-electives","วิชาเลือกทางวิศวกรรม","Engineering electives",route_total-credits,gid,electives,isSelectablePool=True)],
    "requirements":[req(gid+"-required","วิชาบังคับในรูปแบบที่เลือก","Compulsory route courses",cs,gid+"-fixed")]})
  if key=="ce":
   gid="ce-route-transfer"
   focuses.append({"id":gid,"nameTh":"เทียบโอน/ฝึกงานต่างประเทศและวิชาเลือก","nameEn":"Approved overseas transfer/internship and electives","kind":"route","replaceRequirementGroupIds":["ce-route"],
    "requirementGroups":[g(gid,"เทียบโอน/ฝึกงานต่างประเทศและวิชาเลือก","Approved overseas transfer/internship and electives",15,"ce-specific"),
     g(gid+"-approved","รายวิชาเทียบโอน/ฝึกงานต่างประเทศที่ได้รับอนุมัติ","Approved overseas transfer/internship",9,gid),
     g(gid+"-electives","วิชาเลือกทางวิศวกรรม","Engineering electives",6,gid,electives,isSelectablePool=True)],
    "descriptionTh":"ต้องได้รับอนุมัติรายวิชาเทียบโอน/ฝึกงานและจัดกลุ่ม9หน่วยกิตด้วยตนเอง เอกสารใช้รหัสแทนXX.xxx",
    "descriptionEn":"Requires approval and manual placement of9 overseas credits. The source uses the placeholder XX.xxx rather than a TU course code."})
 else:
  power=["LE360","LE363","LE364","LE365","LE371","LE372","LE465","LE467","LE468","LE473","LE474"]
  communication=["LE311","LE312","LE314","LE323","LE324","LE333","LE426","LE428","LE434","CN361"]
  communication_choice=["LE435","LE436","CN466"]
  integrated=codes(d,lambda c:c["groupEn"]=="Electrical branch options (choose one branch)")
  groups.append(g("le-branch","วิชาแขนง (เลือก1แขนง)","Electrical branch (choose1)",31,"le-specific",integrated,isSelectablePool=True))
  for branch,th,en,cs,credit in [("power","ไฟฟ้ากำลัง","Power engineering",power,31),("communication","ไฟฟ้าสื่อสาร","Communication engineering",communication,28),("integrated","ไฟฟ้าบูรณาการ","Integrated electrical engineering",[],0)]:
   gid="le-branch-"+branch
   fg=[g(gid,th,en,31,"le-specific")]
   fr=[]
   if cs:
    fg.append(g(gid+"-fixed","วิชาบังคับเฉพาะแขนง","Compulsory branch courses",credit,gid,cs))
    fr.append(req(gid+"-required","วิชาบังคับเฉพาะแขนง","Compulsory branch courses",cs,gid+"-fixed"))
   if branch=="communication":
    fg.append(g(gid+"-choice","วิชาบังคับเลือกเฉพาะแขนง (เลือก1)","Branch compulsory choice (choose1)",3,gid,communication_choice,isSelectablePool=True))
    fr.append(req(gid+"-choice-required","วิชาบังคับเลือกเฉพาะแขนง (เลือก1)","Branch compulsory choice (choose1)",communication_choice,gid+"-choice",1))
   elif branch=="integrated":fg[0].update(courseCodes=integrated,matchPriority=50,isSelectablePool=True)
   focuses.append({"id":gid,"nameTh":th,"nameEn":en,"kind":"focus","replaceRequirementGroupIds":["le-branch"],"requirementGroups":fg,"requirements":fr})
 note={"me":"Choose ME480(0)+ME481(3) plus9 elective credits, or ME482(3)+ME483(6) plus3. The zero-credit seminar remains compulsory in the project route. ME380 requires240 training hours; ME483 requires at least16 weeks.",
  "ce":"Choose CE492(3) plus12 elective credits, CE592(9) plus6, or select the approved overseas transfer/internship route for9 approved credits plus6 electives. The overseas route uses an uncoded XX.xxx placeholder and requires manual approved placement. CE390 requires240 hours; CE592 requires480 hours.",
  "le":"Select one branch to check its exact fixed set: Power31, Communication28 plus one of LE435/LE436/CN466(3), or Integrated31 from the printed pool. Power and Communication courses are conditional on branch, rather than universal requirements. LE300 requires240 hours."}[key]
 data[pid]={"courseCategoryReview":{"requiredCourseCodes":ge+science+foundation+major+outside},"requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
  "sourceNoteTh":"หลักสูตร2566 รวม"+str(total)+"หน่วยกิต: ศึกษาทั่วไป30 พื้นฐาน25 บังคับวิศวกรรม"+str(compulsory)+" เลือกทางวิศวกรรม/แขนง"+str(route_total)+" และเสรี6 เสรีต้องรหัส200ขึ้นไป โปรดเลือกรูปแบบ/แขนงเพื่อตรวจวิชาบังคับเฉพาะตามเอกสาร ต้องตรวจเกรด ชั่วโมงฝึกงาน และเงื่อนไขวิชาชีพเพิ่มเติม",
  "sourceNoteEn":"2566 curriculum: "+str(total)+" credits (GE30, foundation25, compulsory engineering"+str(compulsory)+", engineering route/branch"+str(route_total)+", free6). Free electives require codes200 or above. "+note+" Grades, approval and other professional/graduation conditions need separate checks."}

# DBTM: bachelor definitions only; the following master section is a different
# degree. Each elective area contributes one3-credit course.
d="Thammasat-Design-School/Design-Business-Technology-Management-2023.pdf"
ge=codes(d,lambda c:c["groupEn"] in ["World and society","Aesthetics and communication skills","Mathematics, science and technology","Wellbeing and future skills","Social service"])
core=codes(d,lambda c:(c["groupEn"] or "").startswith("Compulsory"))
groups=[g("dbtm-ge","วิชาพื้นฐานทั่วไป","General basic courses",30,cs=ge),
 g("dbtm-core","วิชาเฉพาะ","Core courses",84),
 g("dbtm-compulsory","วิชาบังคับ","Compulsory courses",75,"dbtm-core"),
 g("dbtm-electives","วิชาเลือก","Electives",9,"dbtm-core"),
 g("dbtm-free","วิชาเลือกเสรี","Free electives",6,
  excludeCourseCodes=sorted({c for c in ge_pool if c.startswith(("TU","SC","MA","ST"))}|{f"{prefix}{n}" for prefix in ["SC","MA"] for n in range(100,200)}))]
requirements=[req("dbtm-ge-required","วิชาพื้นฐานทั่วไปบังคับ","Compulsory general basic courses",ge,"dbtm-ge")]
for key,th,en,credit in [("design","การออกแบบ","Design",15),("business","ธุรกิจ","Business",15),("technology","เทคโนโลยี","Technology",15),("practice","ทักษะและการปฏิบัติ","Skill and practice",30)]:
 cs=codes(d,lambda c:c["groupEn"]=="Compulsory "+("skill and practice" if key=="practice" else key+" courses"))
 gid="dbtm-compulsory-"+key
 groups.append(g(gid,th,en,credit,"dbtm-compulsory",cs))
 requirements.append(req(gid+"-required",th,en,cs,gid))
 if key!="practice":
  cs=codes(d,lambda c:c["groupEn"]==en+" elective options")
  gid="dbtm-electives-"+key
  groups.append(g(gid,th+" (เลือก1)",en+" (choose1)",3,"dbtm-electives",cs,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in cs]))
  requirements.append(req(gid+"-required",th+" (เลือก1)",en+" (choose1)",cs,gid,1))
for pid in ["architecture-a6670f399eed","architecture-7c50f6143a2f"]:
 data[pid]={"curriculumYear":"2566","courseCategoryReview":{"requiredCourseCodes":ge+core},"requirementGroups":groups,"requirements":requirements,
  "sourceNoteTh":"หลักสูตรปรับปรุง2566 สภามหาวิทยาลัยอนุมัติ25เมษายน2566 รายงานประชุม5/2566หน้า23–24 ทะเบียนหลักสูตร10021415ยืนยันปี2566และDBT26รายวิชาพร้อมหน่วยกิตตรงฉบับ2023 ปริญญาตรี120หน่วยกิต: พื้นฐานทั่วไป30 วิชาเฉพาะ84 (บังคับ75 เลือก9โดยเลือกด้านละ3) และเสรี6 ไม่รวมรายวิชาปริญญาโทหน้า12–14 DBT243=0ต้องได้S DBT346=9ฝึกอย่างน้อย16สัปดาห์ เสรีห้ามวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์และวิชาศึกษาทั่วไปรหัสTU ต้องยืนยันขอบเขตรายวิชานอกสาขา รุ่น เกณฑ์ภาษาและเกรดเพิ่มเติม",
  "sourceNoteEn":"Revised2566 curriculum approved25April2566: council meeting5/2566 PDFpp23–24. Exact Registrar10021415 confirms2566 and all26 DBT codes/credits in the2023 outline. Bachelor120 credits: general basic30, core84(compulsory75 plus electives9, one3-credit course in each of Design/Business/Technology), free6. Master definitions pp12–14 are excluded. DBT243=0 requires S; DBT346=9 requires at least16 weeks. Free electives exclude basic science/mathematics and TU general-basic courses. Known GE and100-level MA/SC exclusions are enforced; complete outside-course classification, entrant-specific amendments, language and grade rules still require confirmation."}

# Architecture/Interior/Real Estate/Urban Planning 2566: elective and minor
# pathways. A minor must be completed within one published specialty pool.
for pids,key,doc,total,blocks in [
 (["architecture-de5e58ed3f85","architecture-ee3df146c8fc"],"ar","BSc-Architecture-2566.pdf",146,
  [("foundation","พื้นฐานสาขา","Foundation courses",16),("design","ออกแบบสถาปัตยกรรม","Major design courses",42),("technology","เทคโนโลยี","Technology courses",27),("support","สนับสนุนงานสถาปัตยกรรม","Supporting courses",16)]),
 (["architecture-e1a671b8b1c2"],"ia","BIA-Interior-Architecture-2566.pdf",138,
  [("foundation","พื้นฐานสาขา","Foundation courses",24),("design","ออกแบบสถาปัตยกรรมภายใน","Major design courses",30),("thesis","วิทยานิพนธ์","Thesis",6),("technology","เทคโนโลยี","Technology courses",18),("support","สนับสนุนงานสถาปัตยกรรมภายใน","Supporting courses",15)]),
 (["architecture-b9d0a0ef5077","architecture-1c118e56c2b2"],"rd","BRD-Architecture-Real-Estate-2566.pdf",135,
  [("foundation","พื้นฐานทางสถาปัตยกรรม","Foundation courses",9),("design","ออกแบบสถาปัตยกรรมเพื่อพัฒนาอสังหาริมทรัพย์","Major design courses",36),("technology","เทคโนโลยีงานสถาปัตยกรรม","Technology courses",18),("support","วิชาสนับสนุน","Supporting courses",18)]),
 (["architecture-cf2d024bf290","architecture-95977812ee32"],"up","BUP-Urban-Planning-2566.pdf",136,
  [("foundation","พื้นฐานสาขา","Foundation courses",12),("planning","วิชาหลักการผังเมือง","Major planning courses",36),("technology","เทคนิคและเทคโนโลยี","Technology courses",15),("support","สนับสนุนงานการผังเมือง","Supporting courses",25),("paper","สารนิพนธ์","Thematic paper",3)])]:
 d="Architecture-and-Planning/"+doc
 ge=codes(d,lambda c:c["groupEn"]=="General education")
 fixed=codes(d,lambda c:c["category"]=="required")
 pool_names=[("digital","ประยุกต์ดิจิทัลเทคโนโลยี","Digital design and technology"),
  ("sustainable","ออกแบบยั่งยืนและผู้ประกอบการ","Sustainable design and entrepreneurship"),
  ("urban","สภาพแวดล้อมเมืองและสุขภาวะ","Urban environmental design and well-being")]
 if key=="rd":pool_names.append(("construction","การก่อสร้างและพัฒนาอสังหาริมทรัพย์ (ภาษาอังกฤษ)","Construction and real estate development"))
 if key=="up":pool_names.append(("political","รัฐศาสตร์","Political science minor"))
 minor_pools=[option(k,th,en,codes(d,lambda c:c["groupEn"]==en)) for k,th,en in pool_names]
 electives=codes(d,lambda c:c["category"]=="elective")
 pathways=[]
 for route,credits,optional in [("elective-route",total,9),("minor-route",total+6,15)]:
  groups=[g(key+"-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
   g(key+"-specialized","วิชาเฉพาะ","Specialized courses",credits-36),
   g(key+"-optional","วิชาเลือก" if optional==9 else "วิชาโท (เลือก1กลุ่ม)","Electives" if optional==9 else "Minor (choose1 specialty)",optional,key+"-specialized",electives,isSelectablePool=True,
    **({"exclusiveCourseGroups":minor_pools} if optional==15 else {})),
   g(key+"-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=sorted(set(ge_100+ge)))]
  requirements=[req(key+"-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge,key+"-ge")]
  for kind,th,en,credit in blocks:
   cs=codes(d,lambda c:c["groupEn"]==en)
   gid=key+"-"+kind
   groups.append(g(gid,th,en,credit,key+"-specialized",cs))
   requirements.append(req(gid+"-required",th,en,cs,gid))
  if key=="rd":
   groups.append(g("rd-practice","ปฏิบัติวิชาชีพธุรกิจอสังหาริมทรัพย์ (เลือก1รูปแบบ)","Real estate professional practice (choose1 route)",9,"rd-specialized",["RD391","RD315","RD382","RD392"],isSelectablePool=True,
    exclusiveCourseGroups=[option("fulltime","ฝึกปฏิบัติงานเต็มเวลา","Full-time practice",["RD391"]),option("design","ออกแบบ ผู้ประกอบการ และฝึกปฏิบัติ","Design, entrepreneurship and practicum",["RD315","RD382","RD392"])]))
   # One of these completion markers is mandatory. Together with the9-credit
   # exclusive group this also enforces RD392(0) in the design route.
   requirements.append(req("rd-practice-completion","RD391 หรือครบ RD315+RD382+RD392","RD391 or complete RD315+RD382+RD392",["RD391","RD392"],"rd-practice",1))
  pathways.append({"id":route,"nameTh":"แผนวิชาเลือก" if optional==9 else "แผนวิชาโท","nameEn":"Elective route" if optional==9 else "Minor route","totalCredits":credits,"requirementGroups":groups,"requirements":requirements})
 note="2566 curriculum: elective route"+str(total)+", minor route"+str(total+6)+" credits. GE30 and free6; the optional block is9 mixed elective credits or15 within one published minor specialty. GE100 cannot count as free electives. "
 if key=="rd":note+="Professional practice is RD391(9), or all RD315(6)+RD382(3)+RD392(0). The zero-credit practicum is compulsory in the latter route. The Construction/Real Estate minor must be studied in English. "
 if key=="up":note+="The specialized heading p8 prints112; the structure p6 and component totals establish100/106. Alternative GE courses need department approval. "
 if key=="ar":note+="Starred architecture design/construction courses require at least C. AR355 requires240 internship hours. "
 if key=="ia":note+="IA352 is a compulsory1-credit internship requiring at least240 hours; IA353 is2 credits. The minor pools contain6 Digital,7 Sustainable and8 Urban options. "
 note+="Grades, internship hours, professional eligibility and approved substitutions require separate checks."
 for pid in pids:
  data[pid]={"courseCategoryReview":{"requiredCourseCodes":fixed},"requirementGroups":pathways[0]["requirementGroups"],"requirements":pathways[0]["requirements"],"pathways":pathways,
   "sourceNoteTh":"หลักสูตร2566 แผนวิชาเลือก"+str(total)+" แผนวิชาโท"+str(total+6)+"หน่วยกิต ศึกษาทั่วไป30 เสรี6 วิชาเลือก9เลือกคละกลุ่มได้ วิชาโท15ต้องครบภายในกลุ่มเดียว เสรีห้ามGE100 ต้องตรวจเกรด ชั่วโมงฝึกงาน เงื่อนไขวิชาชีพ และการอนุมัติวิชาทดแทนเพิ่มเติม"+(" รูปแบบวิชาชีพเลือกRD391=9 หรือครบRD315=6+RD382=3+RD392=0" if key=="rd" else ""),
   "sourceNoteEn":note}

# International Social Policy, curriculum2566: the two integration routes
# share SPD309+450 but need different numbers of designated electives.
d="Social-Administration/BA-Social-Policy-Development-International-2566-Full.pdf"
key="spd"
ge=codes(d,lambda c:c["groupEn"]=="General education")
outside=codes(d,lambda c:c["groupEn"]=="Compulsory outside-faculty courses")
social=codes(d,lambda c:c["groupEn"]=="Social science foundation")
admin=codes(d,lambda c:c["groupEn"]=="Social administration foundation")
major=codes(d,lambda c:c["groupEn"]=="Compulsory major courses")
elect=codes(d,lambda c:c["groupEn"]=="Designated electives")
common=["SPD309","SPD450"]
groups=[g("spd-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
 g("spd-specialized","วิชาเฉพาะ","Specialized courses",96),
 g("spd-core","วิชาแกน","Core courses",36,"spd-specialized"),
 g("spd-outside","วิชาบังคับนอกคณะ","Compulsory outside-faculty courses",15,"spd-core",outside),
 g("spd-social","พื้นฐานทางสังคมศาสตร์","Social science foundation",12,"spd-core",social),
 g("spd-admin","พื้นฐานทางสังคมสงเคราะห์ศาสตร์","Social administration foundation",9,"spd-core",admin),
 g("spd-major","วิชาบังคับในสาขา","Compulsory major courses",36,"spd-specialized",major),
 g("spd-route","วิชาประมวลความรู้และวิชาบังคับเลือก (เลือก1รูปแบบ)","Integration and designated electives (choose1 route)",24,"spd-specialized",common+["SPD451","SPD452"]+elect,isSelectablePool=True,
  exclusiveCourseGroups=[option("research","วิจัยและวิชาเลือก5วิชา","Research and five electives",common+["SPD451"]+elect),option("community","โครงการพัฒนาชุมชนและวิชาเลือก4วิชา","Community project and four electives",common+["SPD452"]+elect)]),
 g("spd-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=ge_100)]
requirements=[req("spd-"+k+"-required",th,en,cs,"spd-"+k) for k,th,en,cs in [
 ("ge","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge),
 ("outside","วิชาบังคับนอกคณะ","Compulsory outside-faculty courses",outside),
 ("social","พื้นฐานทางสังคมศาสตร์","Social science foundation",social),
 ("admin","พื้นฐานทางสังคมสงเคราะห์ศาสตร์","Social administration foundation",admin),
 ("major","วิชาบังคับในสาขา","Compulsory major courses",major)]]
requirements += [req("spd-route-common","ฝึกงานและสัมมนาทักษะเพื่อการทำงาน","Internship and work-skills seminar",common,"spd-route"),
 req("spd-route-completion","วิจัยหรือโครงการพัฒนาชุมชน (เลือก1)","Research or community project (choose1)",["SPD451","SPD452"],"spd-route",1)]
focuses=[]
for route,th,en,capstone,credits in [("research","วิจัยและวิชาเลือก5วิชา","Research and five electives","SPD451",9),("community","โครงการพัฒนาชุมชนและวิชาเลือก4วิชา","Community project and four electives","SPD452",12)]:
 gid="spd-route-"+route
 focuses.append({"id":gid,"nameTh":th,"nameEn":en,"kind":"route","replaceRequirementGroupIds":["spd-route"],
  "requirementGroups":[g(gid,th,en,24,"spd-specialized"),
   g(gid+"-integration","วิชาประมวลความรู้","Integration courses",credits,gid,common+[capstone]),
   g(gid+"-electives","วิชาบังคับเลือก","Designated electives",24-credits,gid,elect,isSelectablePool=True)],
  "requirements":[req(gid+"-required","วิชาประมวลความรู้บังคับ","Compulsory integration courses",common+[capstone],gid+"-integration")]})
data["social-administration-0724562a4b23"]={"curriculumYear":2566,"totalCredits":132,"courseCategoryReview":{"requiredCourseCodes":ge+outside+social+admin+major+common},"requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "sourceNoteTh":"หลักสูตร2566 รวม132: ศึกษาทั่วไป30 แกน36 เอกบังคับ36 ประมวลความรู้และเลือก24 เสรี6 รูปแบบ1 SPD309+450+451=9 และเลือก5วิชา=15 รูปแบบ2 SPD309+450+452=12 และเลือก4วิชา=12 เสรีต้องเป็นวิชาหลักสูตรนานาชาติ/ภาษาอังกฤษหรือสถาบันคู่สัญญาที่อนุมัติ ห้ามGE100 แบบตรวจจบปัจจุบันพิมพ์IPI201/SPD201ต่างจากPO211/SPD110ในหลักสูตรฉบับเต็ม ต้องยืนยันการแก้ไขและรุ่นนักศึกษา เงื่อนไขอื่นต้องตรวจเพิ่มเติม",
 "sourceNoteEn":"2566 curriculum,132 credits: GE30, core36, compulsory major36, integration/electives24 and free6. Route1 requires SPD309+450+451(9) and five electives(15); route2 requires SPD309+450+452(12) and four electives(12). The summary p12 repeats9/15 for both routes; detailed pp16-17 and the current verification form establish the different splits. Free electives must be international/English-program or approved partner courses; GE100 is excluded. The current official form prints IPI201/SPD201 instead of PO211/SPD110 in the full curriculum; amendment/cohort applicability remains unconfirmed. Language placement, approved substitutions, internship hours and other non-credit conditions require separate checks."}

# UDDI2562: the Registrar index confirms134; the old135-credit outline is
# a different version. The full Registrar table replaces the offering snapshot.
d="Official-Web-Source-Pages/Registrar-UDDI-2562.html"
ge=codes(d,lambda c:c["groupEn"]=="General education")
gechoice=codes(d,lambda c:c["groupEn"]=="GE science/statistics alternatives")
elect=codes(d,lambda c:c["groupEn"]=="Major electives")
ge_part1=[c for c in ge if c.startswith("TU")]
ge_part2=[c for c in ge if c.startswith("AP")]
groups=[g("uddi-ge","วิชาศึกษาทั่วไป","General education",30,excludeCourseCodes=["TU050"]),
 g("uddi-ge-one","ศึกษาทั่วไปส่วนที่1","General education part1",21,"uddi-ge",ge_part1),
 g("uddi-ge-two","ศึกษาทั่วไปส่วนที่2","General education part2",9,"uddi-ge"),
 g("uddi-ge-two-fixed","ศึกษาทั่วไปส่วนที่2บังคับ","Compulsory general education part2",6,"uddi-ge-two",ge_part2),
 g("uddi-ge-choice","ฟิสิกส์หรือสถิติ (เลือก1)","Physics or statistics (choose1)",3,"uddi-ge-two",gechoice,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in gechoice]),
 g("uddi-specialized","วิชาเฉพาะ","Specialized courses",98,excludeCourseCodes=["TU050"]),
 g("uddi-optional","วิชาเลือก/วิชาโท","Electives or minor",6,"uddi-specialized",elect,isSelectablePool=True),
 g("uddi-free","วิชาเลือกเสรี","Free electives",6,cs=["AR101"],excludeCourseCodes=ge+gechoice+["TU050"]+[f"TU{n}" for n in range(100,157)])]
requirements=[req("uddi-ge-required","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge,"uddi-ge"),
 req("uddi-ge-science-choice","ฟิสิกส์หรือสถิติ (เลือก1)","Physics or statistics (choose1)",gechoice,"uddi-ge-choice",1)]
fixed=list(ge)
for key,th,en,credits in [("foundation","วิชาพื้นฐานสาขา","Major foundation",18),("theory","ทฤษฎีการออกแบบพัฒนาชุมชนเมือง","Design theory",9),("studio","ปฏิบัติการออกแบบและฝึกวิชาชีพ","Design studios and practice",38),("technology","วิชาเทคโนโลยี","Technology",12),("support","วิชาสนับสนุน","Supporting courses",15)]:
 cs=codes(d,lambda c:c["groupEn"]==en)
 groups.append(g("uddi-"+key,th,en,credits,"uddi-specialized",cs))
 requirements.append(req("uddi-"+key+"-required",th,en,cs,"uddi-"+key))
 fixed+=cs
focuses=[{"id":"uddi-outside-options","nameTh":"วิชาเลือกนอกคณะ/สาขาหรือวิชาโทที่อนุมัติ","nameEn":"Approved outside electives or university minor","kind":"minor","replaceRequirementGroupIds":["uddi-optional"],"requirementGroups":[g("uddi-outside-options","วิชาเลือกนอกคณะ/สาขาหรือวิชาโทที่อนุมัติ","Approved outside electives or university minor",6,"uddi-specialized")],"sourceNoteTh":"ต้องตรวจเงื่อนไขของวิชาโทหรือวิชานอกคณะ/สาขาที่เลือกก่อนจัดกลุ่มด้วยตนเอง","sourceNoteEn":"Confirm the selected minor's full requirements or outside-field eligibility before assigning credits manually."}]
data["architecture-cb070477c8b4"]={"curriculumYear":2562,"totalCredits":134,"courseCategoryReview":{"requiredCourseCodes":fixed},"requirementGroups":groups,"requirements":requirements,"focusOptions":focuses,
 "sourceNoteTh":"หลักสูตร2562 ตามสำนักทะเบียน134หน่วยกิต: GE30 เฉพาะ98 เสรี6 ต่างจากหลักสูตร2558/135 วิชาศึกษาทั่วไปเลือกAP162/MTS231/TU155หนึ่งวิชา UD225เป็นวิชาบังคับ0หน่วยกิต UD328=2 วิชาเลือก6เลือก2วิชาในสาขา หรือเลือกแผนวิชานอกคณะ/วิชาโทและตรวจเงื่อนไขทั้งหมด เสรีห้ามวิชาศึกษาทั่วไปส่วน1/2และTU100–156 TU050เป็นรายการปรับพื้นฐานที่ต้องยืนยันการยกเว้น ไม่รวมในหน่วยกิตหลักสูตร ต้องตรวจเกรดS ชั่วโมงฝึกงาน และการแก้ไขหลักสูตรเพิ่มเติม",
 "sourceNoteEn":"Registrar2562 curriculum:134 credits, GE30+specialized98+free6; distinct from2558/135. Choose one AP162/MTS231/TU155. UD225 is compulsory at zero credits; UD328 is2 credits. The optional6-credit block accepts two major electives or approved outside-field electives/a complete university minor; select the outside option and check all minor conditions. Free electives exclude GE parts1/2 and TU100–156. TU050 is a listed remedial course with nominal3credits; placement/exemption applicability remains unconfirmed and it is not included in degree blocks. The linked full PDF is currently unavailable. S grades, internship hours, language/grade conditions and later amendments require separate checks."}

# Thai Social Policy: declared126 is source-backed, while the practice rows
# contradict their12-credit heading. Preserve that conflict and the empty
# elective catalog rather than infer credits or invent eligible course codes.
d="Official-Web-Source-Pages/Registrar-Social-Policy-Development-2568.html"
ge="TU101 LAS101 EL105 TU103 TU107 TU100".split()
wellbeing="EL115 EL125 TU108".split()
outside="EC210 IPI201 LA100 PY200 SO201".split()
social="PSD110 PSD210 PSD211 PSD212".split()
admin="PSD220 PSD221 PSD320".split()
major="PSD230 PSD231 PSD232 PSD330 PSD331 PSD332 PSD333 PSD334 PSD340 PSD341 PSD342 PSD440".split()
common=["PSD300","PSD402"]
groups=[g("psd-ge","วิชาศึกษาทั่วไป","General education",24),
 g("psd-ge-world","ความเท่าทันโลกและสังคม","World and society",3,"psd-ge",["TU101"]),
 g("psd-ge-communication","สุนทรียะและทักษะการสื่อสาร","Aesthetics and communication",6,"psd-ge",["LAS101","EL105"]),
 g("psd-ge-science","คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี","Mathematics, science and technology",6,"psd-ge",["TU103","TU107"]),
 g("psd-ge-wellbeing","สุขภาวะและทักษะแห่งอนาคต","Wellbeing and future skills",6,"psd-ge",wellbeing,isSelectablePool=True),
 g("psd-ge-service","บริการสังคมและเรียนรู้จากการปฏิบัติ","Social service and practice",3,"psd-ge",["TU100"]),
 g("psd-specialized","วิชาเฉพาะ","Specialized courses",96),
 g("psd-core","วิชาแกน","Core courses",36,"psd-specialized"),
 g("psd-outside","วิชาบังคับนอกคณะ","Compulsory outside-faculty courses",15,"psd-core",outside),
 g("psd-social","พื้นฐานทางสังคมศาสตร์","Social science foundation",12,"psd-core",social),
 g("psd-admin","พื้นฐานทางสังคมสงเคราะห์ศาสตร์","Social administration foundation",9,"psd-core",admin),
 g("psd-major","วิชาบังคับในสาขา","Compulsory major courses",36,"psd-specialized",major),
 g("psd-practice","วิชาบังคับเลือก (แหล่งข้อมูลขัดแย้ง12/15)","Practice alternatives (source conflict12/15)",12,"psd-specialized",common+["PSD400","PSD401"],isSelectablePool=True,
  exclusiveCourseGroups=[option("research","ฝึกงาน วิจัย และสัมมนา","Internship, research and seminar",common+["PSD400"]),option("project","ฝึกงาน โครงการ และสัมมนา","Internship, project and seminar",common+["PSD401"])]),
 g("psd-electives","วิชาเลือก (ยังไม่มีบัญชีรหัสวิชายืนยัน)","Electives (coded eligible list unavailable)",12,"psd-specialized"),
 g("psd-free","วิชาเลือกเสรี","Free electives",6)]
requirements=[req("psd-"+key+"-required",th,en,cs,"psd-"+key) for key,th,en,cs in [
 ("ge","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge),
 ("outside","วิชาบังคับนอกคณะ","Compulsory outside-faculty courses",outside),
 ("social","พื้นฐานทางสังคมศาสตร์","Social science foundation",social),
 ("admin","พื้นฐานทางสังคมสงเคราะห์ศาสตร์","Social administration foundation",admin),
 ("major","วิชาบังคับในสาขา","Compulsory major courses",major),
 ("practice","ฝึกงานและสัมมนา (ต้องยืนยันหน่วยกิต)","Internship and seminar (credits require confirmation)",common)]]
requirements.append(req("psd-practice-choice","วิจัยหรือโครงการ (เลือก1)","Research or project (choose1)",["PSD400","PSD401"],"psd-practice",1))
data["social-administration-4ae02477ff20"]={"totalCredits":126,"courseCategoryReview":{"requiredCourseCodes":ge+outside+social+admin+major+common},"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"ยอดประกาศสำนักทะเบียน126หน่วยกิต: GE24 เฉพาะ96 เสรี6 แกน36 เอกบังคับ36 บังคับเลือก12 เลือก12 แหล่งข้อมูลขัดแย้ง: รูปแบบPSD300=3+PSD400/401=6+PSD402=6 รวม15แทนหัวข้อ12 และไม่มีบัญชีรหัสวิชาเลือก12หน่วยกิต จึงยังยืนยันการตรวจจบไม่ได้ ต้องขอหลักสูตรฉบับอนุมัติและการแก้ไข เว็บไซต์ระบุหลักสูตรใหม่2568 แต่คอลัมน์หลักสูตรในดัชนีสำนักทะเบียนระบุ2566/เริ่มเข้า2568 เงื่อนไขGE การยกเว้นภาษา เกรด ชั่วโมงฝึกงาน และเสรีต้องตรวจเพิ่มเติม",
 "sourceNoteEn":"Registrar declared total126: GE24+specialized96+free6, with core36, compulsory major36, practice12 and electives12. Source conflict: each printed practice route is PSD300(3)+PSD400/401(6)+PSD402(6)=15 rather than12; own course credits are retained. The12-credit elective block has no coded course list. These unresolved fields prevent graduation certification and require the approved full curriculum/amendment. The program website identifies the new2568 curriculum, while the Registrar index says curriculum2566/entry2568. GE choices, language exemptions, grades, internship hours and free-elective eligibility remain unconfirmed."}

# Pharmacy2563: common competency and two separate professional tracks.
d="Pharmacy/Doctor-of-Pharmacy-2563.pdf"
ge="TU100 TU109 TU107 TU104 TU105 TU106 TU155 TU311".split()
humanities=["TU102","TU108"]
common_specs=[
 ("science","วิทยาศาสตร์และคณิตศาสตร์พื้นฐาน","Science and mathematics foundation",21,"pharm-foundation","Science and mathematics foundation"),
 ("foundation-pharmacy","พื้นฐานทางเภสัชศาสตร์","Pharmacy foundation",20,"pharm-foundation","Pharmacy foundation"),
 ("common-clerkships","ฝึกปฏิบัติงานสมรรถนะร่วมบังคับ","Common compulsory clerkships",6,"pharm-common","Common compulsory clerkships"),
 ("social","ด้านสังคมและบริหาร","Social and administration",18,"pharm-common-professional","Common professional social and administration"),
 ("patients","ด้านผู้ป่วย","Patients",35,"pharm-common-professional","Common professional patients"),
 ("products","ด้านผลิตภัณฑ์","Products",39,"pharm-common-professional","Common professional products"),
 ("integration","วิชากลาง","Integration",4,"pharm-common-professional","Common professional integration")]
common_fixed=ge+sum([codes(d,lambda c:c["groupEn"]==label) for *_,label in common_specs],[])
common_groups=[g("pharm-ge","วิชาศึกษาทั่วไป","General education",30),
 g("pharm-ge-part1","วิชาศึกษาทั่วไปส่วน1","General education part1",21,"pharm-ge"),
 g("pharm-ge-part1-fixed","วิชาศึกษาทั่วไปส่วน1บังคับ","Compulsory GEpart1",18,"pharm-ge-part1",ge[:6]),
 g("pharm-ge-humanities","มนุษยศาสตร์ (เลือก1วิชา)","Humanities (choose1)",3,"pharm-ge-part1",humanities,isSelectablePool=True,exclusiveCourseGroups=[option(c,c,c,[c]) for c in humanities]),
 g("pharm-ge-part2","วิชาศึกษาทั่วไปส่วน2","General education part2",9,"pharm-ge"),
 g("pharm-ge-part2-fixed","สถิติและบริการวิชาชีพแก่สังคม","Statistics and professional services to society",6,"pharm-ge-part2",ge[6:]),
 g("pharm-ge-part2-options","ศึกษาทั่วไปส่วน2ตามหมวดที่คณะกำหนด","GEpart2 in faculty-approved categories",3,"pharm-ge-part2",excludeCourseCodes=ge+humanities+["TU050"]),
 g("pharm-specialized","วิชาเฉพาะ","Specialized courses",189),
 g("pharm-foundation","วิชาพื้นฐานวิชาชีพ","Professional foundation",41,"pharm-specialized"),
 g("pharm-professional","วิชาชีพเภสัชศาสตร์","Pharmacy professional courses",148,"pharm-specialized"),
 g("pharm-common","วิชาสมรรถนะร่วมวิชาชีพ","Common professional competency",102,"pharm-professional"),
 g("pharm-common-professional","วิชาชีพสมรรถนะร่วม","Common professional courses",96,"pharm-common"),
 g("pharm-track","วิชาเฉพาะสายวิชา","Specific professional track",46,"pharm-professional"),
 g("pharm-free","วิชาเลือกเสรี","Free electives",6,excludeCourseCodes=["TU050"]+[f"TU{n}" for n in range(100,157)])]
common_requirements=[req("pharm-ge-fixed","ศึกษาทั่วไปบังคับส่วน1","Compulsory GEpart1",ge[:6],"pharm-ge-part1-fixed"),
 req("pharm-ge-part2-fixed-required","สถิติและบริการวิชาชีพแก่สังคม","Statistics and professional services to society",ge[6:],"pharm-ge-part2-fixed"),
 req("pharm-ge-humanities-choice","มนุษยศาสตร์ (เลือก1)","Humanities (choose1)",humanities,"pharm-ge-humanities",1)]
for key,th,en,credit,parent,label in common_specs:
 cs=codes(d,lambda c:c["groupEn"]==label)
 common_groups.append(g("pharm-"+key,th,en,credit,parent,cs))
 common_requirements.append(req("pharm-"+key+"-required",th,en,cs,"pharm-"+key))
pathways=[]
for key,th,en,prefix,fixed_clerk,elective_clerk in [
 ("pharmaceutical-care","สายการบริบาลทางเภสัชกรรม","Pharmaceutical care","Pharmaceutical care",16,12),
 ("industrial-pharmacy","สายเภสัชกรรมอุตสาหการ","Industrial pharmacy","Industrial pharmacy",8,20)]:
 groups=list(common_groups);requirements=list(common_requirements)
 for suffix,th_label,en_label,credit,source_label,fixed in [
  ("fixed","บังคับเฉพาะสายวิชา","Track compulsory courses",9,prefix+" compulsory",True),
  ("electives","เลือกเฉพาะสายวิชา","Track electives",6,prefix+" electives",False),
  ("fixed-clerkships","ฝึกวิชาชีพบังคับ","Compulsory clerkships",fixed_clerk,prefix+" compulsory clerkships",True),
  ("elective-clerkships","ฝึกวิชาชีพเลือก","Elective clerkships",elective_clerk,prefix+" elective clerkships",False),
  ("project","โครงงานเฉพาะสายวิชา","Track project",3,prefix+" project",True)]:
  cs=codes(d,lambda c:c["groupEn"]==source_label)
  gid="pharm-"+key+"-"+suffix
  groups.append(g(gid,th_label,en_label,credit,"pharm-track",cs,isSelectablePool=not fixed))
  if fixed:requirements.append(req(gid+"-required",th_label,en_label,cs,gid))
 pathways.append({"id":key,"nameTh":th,"nameEn":en,"totalCredits":225,"requirementGroups":groups,"requirements":requirements})
data["pharmacy-0e098645e572"]={"totalCredits":225,"nonCreditCourseCodes":["TU050"],"courseCategoryReview":{"requiredCourseCodes":common_fixed},"requirementGroups":pathways[0]["requirementGroups"],"requirements":pathways[0]["requirements"],"pathways":pathways,
 "sourceNoteTh":"หลักสูตร2563:225หน่วยกิต GE30 เฉพาะ189 เสรี6 พื้นฐาน41 สมรรถนะร่วม102 และเฉพาะสาย46 ต้องเลือกสายให้ตรงกับการศึกษา (ค่าเริ่มต้นสายการบริบาลทางเภสัชกรรม) แต่ละสายบังคับ9 เลือก6 ฝึกวิชาชีพปี6รวม28 และโครงงาน3 สายบริบาลฝึกบังคับ16+เลือก12 สายอุตสาหการบังคับ8+เลือก20 ห้ามผสมรายวิชาระหว่างสายเพื่อให้ครบกลุ่ม GEเลือกTU102หรือ108หนึ่งวิชา และยังมีส่วน2เลือก3หน่วยกิตที่ต้องยืนยันหมวด/รายวิชากับคณะ TU050ไม่นับหน่วยกิต เสรีห้ามTU100–156 ต้องตรวจเกรด เงื่อนไขก่อนเรียน ชั่วโมงฝึก ภาษา ระยะเวลาศึกษา และการสำเร็จการศึกษาเพิ่มเติม",
 "sourceNoteEn":"2563 curriculum:225 credits, GE30+specialized189+free6; foundation41, common competency102 and specific track46. Select the studied track(the initial view is Pharmaceutical Care). Each track requires compulsory9, electives6, year6clerkships28 and project3. Care clerkships: fixed16+elective12; Industrial: fixed8+elective20. Track courses cannot be mixed to satisfy these blocks. GE chooses TU102 or108 and includes3 GEpart2 option credits whose category/course eligibility requires faculty confirmation. TU050 is explicitly not counted toward degree credits; free electives exclude TU100–156. Grades, prerequisites, hours, language, study duration and graduation conditions require separate checks."}

# Traditional Chinese Medicine: own current-course table pp9-12, not study-plan
# headings or neighboring credits. All72 fixed courses total238; choose3 of5
# two-credit free electives, for244 credits.
d="CICM/Traditional-Chinese-Medicine-2566-Curriculum.pdf"
ge="CMM124 CMM126 CMM123 LAS101 EL105 CMM125 CMM121 CMM122 EL296 CMM120".split()
science="CMM110 CMM111 CMN111 CMN112 CMN411".split()
medical="CMM217 CMM218 CMM222 CMN021 CMN022 CMN023 CMN024 CMN025 CMN026 CMN027 CMN028 CMN029 CMN030 CMN031".split()
language="CMN141 CMN142 CMN241 CMN242 CMN243 CMN244 CMN245 CMN246 CMN247 CMN341 CMN441".split()
professional="CMN251 CMN252 CMN253 CMN351 CMN352 CMN353 CMN354 CMN355 CMN356 CMN357 CMN451 CMN452 CMN453 CMN454 CMN455 CMN456 CMN551 CMN552 CMN553 CMN554 CMN555 CMN556 CMN557 CMN558 CMN559 CMN560 CMN561 CMN562 CMN563 CMN564".split()
clerkships=["CMN671","CMN672"]
free="CMO481 CMN481 CMN482 CMN581 CMN582".split()
groups=[g("tcm-ge","วิชาศึกษาทั่วไป","General education",30,cs=ge),
 g("tcm-specialized","วิชาเฉพาะ","Specialized courses",208),
 g("tcm-foundation","วิชาพื้นฐานวิทยาศาสตร์การแพทย์","Foundational medical sciences",42,"tcm-specialized"),
 g("tcm-science","วิทยาศาสตร์พื้นฐาน","Foundational science",10,"tcm-foundation",science),
 g("tcm-medical","วิทยาศาสตร์การแพทย์พื้นฐาน","Foundational medical science",32,"tcm-foundation",medical),
 g("tcm-language","ภาษาสำหรับการแพทย์แผนจีน","Language for TCM",43,"tcm-specialized",language),
 g("tcm-professional","วิชาชีพเฉพาะการแพทย์แผนจีน","Specific professional TCM courses",93,"tcm-specialized",professional),
 g("tcm-clerkships","ชั้นคลินิก","Clinical clerkships",30,"tcm-specialized",clerkships),
 g("tcm-free","วิชาเลือกเสรี (เลือก3จาก5วิชา)","Free electives (choose3 of5)",6,cs=free,isSelectablePool=True)]
requirements=[req("tcm-"+key+"-required",th,en,cs,"tcm-"+key) for key,th,en,cs in [
 ("ge","วิชาศึกษาทั่วไปบังคับ","Compulsory general education",ge),
 ("science","วิทยาศาสตร์พื้นฐานบังคับ","Compulsory foundational science",science),
 ("medical","วิทยาศาสตร์การแพทย์พื้นฐานบังคับ","Compulsory foundational medical science",medical),
 ("language","ภาษาสำหรับการแพทย์แผนจีนบังคับ","Compulsory TCM language",language),
 ("professional","วิชาชีพเฉพาะบังคับ","Compulsory TCM professional courses",professional),
 ("clerkships","ชั้นคลินิกบังคับ","Compulsory clinical clerkships",clerkships)]]
requirements.append(req("tcm-free-choice","วิชาเลือกเสรี (เลือก3จาก5)","Free electives (choose3 of5)",free,"tcm-free",3))
data["cicm-71b3fcead12b"]={"totalCredits":244,"courseCategoryReview":{"requiredCourseCodes":ge+science+medical+language+professional+clerkships},"requirementGroups":groups,"requirements":requirements,
 "sourceNoteTh":"ตารางรายวิชาปัจจุบันหน้าPDF9–12:244หน่วยกิต GE30 เฉพาะ208 (วิทยาศาสตร์10 วิทยาศาสตร์การแพทย์32 ภาษา43 วิชาชีพ93 คลินิก30) และเสรี6โดยเลือก3จาก5วิชาที่ระบุ CMN247=4 CMN353=4 CMN453=3 CMN555=4 คลินิกCMN671/672วิชาละ15 ต้องผ่านHSK4ก่อนเข้าปี3และHSK5ก่อนเข้าคลินิกปี6ตามหน้า2 เงื่อนไขภาษา เกรด การเทียบโอน และการสำเร็จการศึกษาต้องตรวจแยก เอกสารTCM66ไม่มีปกฉบับอนุมัติ/ประวัติแก้ไขในเนื้อหา จึงยังต้องยืนยันฉบับหลักสูตรเต็มและการใช้กับรุ่นเข้า",
 "sourceNoteEn":"Current course table PDFpp9-12:244 credits, GE30+specialized208(science10, medical science32, language43, professional93, clerkships30)+free6. Choose3 of5 specified free electives. CMN247=4, CMN353=4, CMN453=3, CMN555=4; CMN671/672 are15 each. PDFp2 requires HSK4 before year3 and HSK5 before year6 clerkships; language, grades, transfer and graduation conditions need separate checks. The official TCM66 excerpt has no approval/version cover or amendment history; confirm the full approved version and cohort applicability."}

from reviewed_business_requirements import build_business_requirements
data.update(build_business_requirements(root,rows,g,req,ge_pool,ge_100))

from reviewed_dentistry_requirements import build_dentistry_requirements
data.update(build_dentistry_requirements(root,rows,g,req))

from reviewed_optometry_requirements import build_optometry_requirements
data.update(build_optometry_requirements(root,rows,g,req))

from reviewed_medicine_requirements import build_medicine_requirements
data.update(build_medicine_requirements(root,rows,g,req))

from reviewed_bir_requirements import build_bir_requirements
data.update(build_bir_requirements(rows,g,req))

from reviewed_accounting_requirements import build_accounting_requirements
data.update(build_accounting_requirements(root,rows,g,req,ge_pool,ge_100))

from reviewed_international_business_requirements import build_international_business_requirements
data.update(build_international_business_requirements(root,rows,g,req,ge_pool,ge_100))

from reviewed_sports_management_requirements import build_sports_management_requirements
data.update(build_sports_management_requirements(rows,g,req,ge_100))

from reviewed_mathematics_requirements import build_mathematics_requirements
data.update(build_mathematics_requirements(rows,g,req,ge_100))

from reviewed_ppe_international_requirements import build_ppe_international_requirements
data.update(build_ppe_international_requirements(rows,g,req,ge_100))

from reviewed_cicm_international_medicine_requirements import build_cicm_international_medicine_requirements
data.update(build_cicm_international_medicine_requirements(rows,g,req))

from reviewed_environmental_science_requirements import build_environmental_science_requirements
data.update(build_environmental_science_requirements(rows,g,req,ge_100))

from reviewed_textile_science_requirements import build_textile_science_requirements
data.update(build_textile_science_requirements(rows,g,req,ge_100))

from reviewed_sustainable_development_requirements import build_sustainable_development_requirements
data.update(build_sustainable_development_requirements(rows,g,req,ge_100))

from reviewed_food_innovation_requirements import build_food_innovation_requirements
data.update(build_food_innovation_requirements(rows,g,req,ge_100))

from reviewed_digital_innovation_requirements import build_digital_innovation_requirements
data.update(build_digital_innovation_requirements(rows,g,req))

from reviewed_agricultural_technology_requirements import build_agricultural_technology_requirements
data.update(build_agricultural_technology_requirements(rows,g,req,ge_100))

from reviewed_electronics_physics_requirements import build_electronics_physics_requirements
data.update(build_electronics_physics_requirements(rows,g,req,ge_100))

from reviewed_bioenergy_requirements import build_bioenergy_requirements
data.update(build_bioenergy_requirements(rows,g,req,ge_100))

from reviewed_siit_requirements import build_siit_requirements
data.update(build_siit_requirements(rows,g,req,ge_100))

from reviewed_tep_tepe_requirements import build_tep_tepe_requirements
data.update(build_tep_tepe_requirements(rows,g,req))

from reviewed_media_crafts_requirements import build_media_crafts_requirements
data.update(build_media_crafts_requirements(rows,g,req,ge_100))

from reviewed_liberal_arts_requirements import build_liberal_arts_requirements
data.update(build_liberal_arts_requirements(root,rows,g,req,ge_100))

from reviewed_liberal_arts_standalone_requirements import build_liberal_arts_standalone_requirements
data.update(build_liberal_arts_standalone_requirements(root,rows,g,req,ge_100))

from reviewed_engineering_landscape_requirements import build_engineering_landscape_requirements
data.update(build_engineering_landscape_requirements(root,rows,g,req,ge_pool,ge_100))
# Thai/English catalog entries point to the same own Interior Architecture
# curriculum. Keep identical reviewed138/144 rules under both catalog ids.
data['architecture-e1a671b8b1c2'].update(curriculumYear='2566',sourceDocument='Architecture-and-Planning/BIA-Interior-Architecture-2566.pdf')
data['architecture-d1c46a5172a3']=data['architecture-e1a671b8b1c2']

from reviewed_statistics_actuarial_requirements import build_statistics_actuarial_requirements
data.update(build_statistics_actuarial_requirements(rows,g,req,ge_100))

from reviewed_management_mathematics_requirements import build_management_mathematics_requirements
data.update(build_management_mathematics_requirements(rows,g,req,ge_100))

from reviewed_materials_science_requirements import build_materials_science_requirements
data.update(build_materials_science_requirements(rows,g,req,ge_pool))
from reviewed_biotechnology_requirements import build_biotechnology_requirements
data.update(build_biotechnology_requirements(rows,g,req,ge_100))
from reviewed_chemistry_requirements import build_chemistry_requirements
data.update(build_chemistry_requirements(rows,g,req,ge_pool,ge_100,ge_reference))
from reviewed_computer_science_requirements import build_computer_science_requirements
data.update(build_computer_science_requirements(rows,g,req,ge_100))
from reviewed_integrated_business_requirements import build_integrated_business_requirements
data.update(build_integrated_business_requirements(root,rows,g,req,ge_100))
from reviewed_arts_administration_requirements import build_arts_administration_requirements
data.update(build_arts_administration_requirements(rows,g,req,ge_100))
from reviewed_sports_coaching_requirements import build_sports_coaching_requirements
data.update(build_sports_coaching_requirements(rows,g,req,ge_100))
from reviewed_applied_thai_medicine_requirements import build_applied_thai_medicine_requirements
data.update(build_applied_thai_medicine_requirements(rows,g,req))
from reviewed_business_communication_requirements import build_business_communication_requirements
data.update(build_business_communication_requirements(rows,g,req))
from reviewed_area_studies_requirements import build_area_studies_requirements
data.update(build_area_studies_requirements(rows,g,req,ge_100))
from reviewed_english_medicine_requirements import build_english_medicine_requirements
data.update(build_english_medicine_requirements(rows,g,req))
from reviewed_thai_ppe_requirements import build_thai_ppe_requirements
data.update(build_thai_ppe_requirements(root,rows,g,req,ge_100))
from reviewed_sociology_requirements import build_sociology_requirements
data.update(build_sociology_requirements(root,rows,g,req,ge_100))
from reviewed_law_requirements import build_law_requirements
data.update(build_law_requirements(root,rows,g,req))

from reviewed_political_science_minors import apply_political_science_minor_review
apply_political_science_minor_review(data,rows,g,req)

data['science-01a5598d73b8']['sourceNoteTh'] += ' ตามpp20/24นับMA211หรือAM101ในพื้นฐานคณิตศาสตร์ได้3หน่วยกิตเท่านั้น เพิ่มCNC336/338วิชาละ3หน่วยกิตเป็นตัวเลือกเสรี และห้ามGEระดับ100ในเสรี'
data['science-01a5598d73b8']['sourceNoteEn'] += ' Own pp20/24: MA211 or AM101 supplies only3 mathematics-foundation credits. CNC336/CNC338 are3-credit free options;100-level GE is barred from free credits.'
for program_id in ['public-health-4357bb635fb4','public-health-9ee435e88909']:
 data[program_id]['sourceNoteTh'] += ' PB228สุขภาพหนึ่งเดียว3หน่วยกิตตามตารางp17และทะเบียนหลักสูตร2566เดียวกัน; p46มีคำนิยามPB228อีกชื่อหนึ่ง2หน่วยกิตที่ขัดแย้ง ต้องขอคำชี้แจงเพิ่มเติม ห้ามวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์ที่ระบุและGE100ในเสรี'
 data[program_id]['sourceNoteEn'] += ' PB228 One Health is3credits in the p17 table and the exact2566 Registrar; p46 also has a different PB2282-credit definition, retained as an unresolved source inconsistency. Named own science/mathematics foundations and100-level GE cannot count in free credits.'

from reviewed_fine_arts_options import apply_fine_arts_options
apply_fine_arts_options(root,data,rows,g,req)

# A reviewed one-course alternative must not count both options as degree
# credits. Apply this only to an authored leaf whose entire coded pool is that
# requirement, and whose own rows all equal the leaf's credit target.
credit_values=defaultdict(set)
for source_rows in rows.values():
 for course in source_rows:
  if course.get("code") and course.get("credits") is not None:
   credit_values[course["code"]].add(course["credits"])
for program_definition in data.values():
 for scope in [program_definition,*program_definition.get("pathways",[]),*program_definition.get("focusOptions",[])]:
  by_group={group["id"]:group for group in scope.get("requirementGroups",[])}
  for requirement in scope.get("requirements",[]):
   group=by_group.get(requirement.get("groupId"))
   options=requirement.get("courseCodes",[])
   if (group and requirement.get("requiredCourses")==1 and len(options)>1
       and not group.get("exclusiveCourseGroups")
       and set(group.get("courseCodes",[]))==set(options)
       and all(credit_values[code]=={group.get("requiredCredits")} for code in options)):
    group["exclusiveCourseGroups"]=[{"nameTh":code,"nameEn":code,"courseCodes":[code]} for code in options]

(root/"src/data/curriculum-reviewed-requirements.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
print("Reviewed requirement definitions:",len(data))

"""Optometry groups from the own 203-credit faculty table and Registrar rows."""
import json


def build_optometry_requirements(root, rows, g, req):
    pools = json.loads((root / "scripts/curriculum-optometry-reviewed-structures.json").read_text(encoding="utf-8"))
    catalog = {c["code"]: c for c in rows["CICM/Doctor-of-Optometry-Curriculum.pdf"]}
    for key, credits in [("ge", 30), ("medical", 34), ("vision", 38), ("professional", 95)]:
        assert sum(catalog[c]["credits"] for c in pools[key]) == credits
    groups = [
        g("od-ge", "วิชาศึกษาทั่วไป", "General education", 30),
        g("od-ge-world", "ความเท่าทันโลกและสังคม", "Awareness of the world and society", 6, "od-ge", ["CMM124", "CMM126"]),
        g("od-ge-communication", "สุนทรียะและทักษะการสื่อสาร", "Aesthetics and communication", 9, "od-ge", ["CMM123", "EL105", "LAS101"]),
        g("od-ge-science", "คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี", "Mathematics, science and technology", 3, "od-ge", ["CMM125"]),
        g("od-ge-wellbeing", "สุขภาวะและทักษะแห่งอนาคต", "Wellbeing and future skills", 9, "od-ge", ["CMM121", "CMM122", "EL296"]),
        g("od-ge-service", "บริการสังคมและเรียนรู้จากการปฏิบัติ", "Social service and learning from practice", 3, "od-ge", ["CMM120"]),
        g("od-specialized", "วิชาเฉพาะ", "Specialized subjects", 167),
        g("od-foundations", "พื้นฐานวิชาชีพ", "Professional foundations", 72, "od-specialized"),
        g("od-medical", "พื้นฐานวิทยาศาสตร์การแพทย์", "Basic medical sciences", 34, "od-foundations", pools["medical"]),
        g("od-vision", "พื้นฐานทัศนวิทยาศาสตร์", "Optometric and vision science", 38, "od-foundations", pools["vision"]),
        g("od-professional", "วิชาชีพทัศนมาตรศาสตร์", "Optometry professional subjects", 95, "od-specialized", pools["professional"]),
        g("od-free", "วิชาเลือกเสรี", "Free electives", 6, cs=pools["free"], priority=1,
          isSelectablePool=True, allowManualOutsideCourses=True),
    ]
    requirements = [req("od-" + key + "-required", "รายวิชาบังคับ", "Compulsory courses", pools[key], "od-" + key)
                    for key in ["medical", "vision", "professional"]]
    for group in groups:
        if group.get("parentId") == "od-ge":
            requirements.append(req(group["id"] + "-required", group["nameTh"], group["nameEn"], group["courseCodes"], group["id"]))
    return {"cicm-c6d76b5ca4ac": {
        "curriculumYear": "2566", "totalCredits": 203,
        "courseCategoryReview": {"requiredCourseCodes": pools["ge"] + pools["medical"] + pools["vision"] + pools["professional"]},
        "useExplicitRequirementGroupsOnly": True,
        "requirementGroups": groups, "requirements": requirements,
        "sourceNoteTh": "ตารางหลักสูตร 203 หน่วยกิต หน้า PDF10–13 ตรงกับรายวิชาของทะเบียนฉบับ 2566: ศึกษาทั่วไป 30 พื้นฐาน 72 (วิทยาศาสตร์การแพทย์ 34 และทัศนวิทยาศาสตร์ 38) วิชาชีพ 95 และเลือกเสรี 6. CMO651/652 เป็นวิชาบังคับ วิชาละ 14 หน่วยกิต; CMO000 เป็นผลสอบประมวลความรู้ 0 หน่วยกิตที่ทะเบียนระบุ รายการเลือกเสรี CMO481/581/582 เป็นเพียงตัวอย่าง และเลือกวิชาที่มหาวิทยาลัยเปิดสอนอื่นได้ ต้องตรวจการอนุมัติรุ่นเข้า เกรด ผล S ชั่วโมง/กรณีคลินิก ภาษา และการสอบประมวลความรู้แยกต่างหาก",
        "sourceNoteEn": "The203-credit table PDFpp10–13 matches the2566 Registrar course set: GE30, foundations72(medical34 and vision38), professional95, free6. CMO651/652 are compulsory14-credit clerkships; CMO000 is the Registrar's zero-credit comprehensive examination. CMO481/581/582 are free-elective examples; other approved university courses are allowed. The faculty excerpt lacks the full approval/amendment cover; cohort applicability, grades, S results, clinical hours/cases, language and comprehensive examination conditions require separate checks.",
    }}

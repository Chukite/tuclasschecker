"""Credit groups reviewed against the 2564 dentistry structure and own rows."""
import json


def build_dentistry_requirements(root, rows, g, req):
    definitions = json.loads((root / "scripts/curriculum-dentistry-reviewed-structures.json").read_text(encoding="utf-8"))
    names = {
        "1": "General education", "1.1": "General education, part 1",
        "1.1.1": "Social sciences", "1.1.2": "Humanities",
        "1.1.3": "Science and mathematics", "1.1.4": "Languages",
        "1.2": "General education, part 2", "2": "Specialized courses",
        "2.1": "Professional foundations", "2.1.1": "Foundational science and mathematics",
        "2.1.2": "Foundational medical sciences", "2.2": "Professional courses",
        "2.2.2": "Compulsory professional courses", "2.2.2.1": "Oral biology",
        "2.2.2.2": "Oral diagnosis and surgery", "2.2.2.3": "Oral health promotion",
        "2.2.2.4": "Conservative dentistry", "2.2.2.5": "Restorative dentistry",
        "2.2.2.6": "Clinical dentistry", "2.2.2.7": "Life skills and dental professionalism",
        "2.2.2.8": "Research", "2.2.3": "Professional elective (choose 1)",
        "3": "Free electives",
    }
    output = {}
    for kind, program_id in [("thai", "dentistry-6291fd7042e1"), ("bilingual", "dentistry-42e015886aad")]:
        definition = definitions[kind]
        catalog = {c["code"]: c for c in rows[definition["sourceDocument"]]}
        prefix = "dds-" + kind
        group_id = lambda key: prefix + "-" + key.replace(".", "-")
        groups, requirements = [], []
        for source in definition["groups"]:
            key, codes = source["key"], source["courseCodes"]
            assert all(c in catalog for c in codes), (program_id, key)
            parent = group_id(key.rsplit(".", 1)[0]) if "." in key else None
            extra = {}
            if key == "2.2.3":
                extra["isSelectablePool"] = True
            if key == "3":
                extra.update(excludeCoursePrefixes=["TU"],
                    excludeCourseCodes=["DS101", "SC136", "CMM103", "CMM104", "CMM107"])
            groups.append(g(group_id(key), source["nameTh"], names[key], source["credits"],
                            parent, codes, priority=100, **extra))
            if codes:
                requirements.append(req(group_id(key) + "-required", source["nameTh"], names[key],
                                        codes, group_id(key), 1 if key == "2.2.3" else None))
                if key != "2.2.3":
                    assert sum(catalog[c]["credits"] for c in codes) == source["credits"]
        assert sum(x["requiredCredits"] for x in groups if not x.get("parentId")) == definition["totalCredits"]
        output[program_id] = {
            "totalCredits": definition["totalCredits"], "curriculumYear": "2564",
            "courseCategoryReview": {"requiredCourseCodes": definition["requiredCourseCodes"]},
            "useExplicitRequirementGroupsOnly": True,
            "requirementGroups": groups, "requirements": requirements,
            "sourceNoteTh": (
                "หลักสูตรฉบับปรับปรุง พ.ศ. 2564; วันที่ 25/5/2568 เป็นวันที่ปรับเอกสารรายละเอียด "
                + ("โครงสร้าง 234 หน่วยกิต: ศึกษาทั่วไป 30 พื้นฐานวิชาชีพ 40 วิชาชีพบังคับ 156 วิชาชีพบังคับเลือก 2 และเลือกเสรี 6. " if kind == "thai" else
                   "โครงสร้าง 236 หน่วยกิต: ศึกษาทั่วไป 30 พื้นฐานวิชาชีพ 48 วิชาชีพบังคับ 150 วิชาชีพบังคับเลือก 2 และเลือกเสรี 6. ")
                + "เลือก DS691–DS699 เพียง 1 วิชา (2 หน่วยกิต) วิชาเลือกเสรีห้ามวิชาศึกษาทั่วไปรหัส TU และวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์ "
                "ระบบกันรหัสพื้นฐานที่ยืนยันแล้ว; การจัดประเภทวิชาพื้นฐานจากคณะอื่นต้องตรวจเพิ่ม "
                "ต้องตรวจเกรด ผล S เงื่อนไขคลินิก ภาษา การเทียบโอน และข้อกำหนดสำเร็จการศึกษาแยกต่างหาก"
                + (" เอกสารทวิภาษาปรับล่าสุดเพิ่ม TU107/108/109 และเปลี่ยนชื่อ CMM201/202; ต้องยืนยันการใช้แทนวิชา GE และรุ่นเข้าที่ใช้ กลุ่มบังคับ GE ยังคงตามโครงสร้าง 2564 ของทะเบียน" if kind == "bilingual" else "")
            ),
            "sourceNoteEn": (
                "Revised curriculum2564;25/5/2568 is the specification update date. "
                + ("234 credits: GE30, foundations40, compulsory professional156, professional elective2, free6. " if kind == "thai" else
                   "236 credits: GE30, foundations48, compulsory professional150, professional elective2, free6. ")
                + "Choose one2-credit DS691–DS699 course. Free electives exclude all TU-coded GE and foundational science/mathematics; known basic codes are blocked, but the university-wide basic-course classification still needs confirmation. "
                "Grades, S results, clinical requirements, language placement/substitution, transfer and graduation conditions require separate checks."
                + (" The updated bilingual definitions add TU107/108/109 and rename CMM201/202; the exact GE substitutions and cohort applicability remain unconfirmed. Fixed GE retains the published2564 Registrar structure." if kind == "bilingual" else "")
            ),
        }
    return output

"""Current2568 MD credit blocks from the approved course table, PDFpp25–32."""
import json


def build_medicine_requirements(root, rows, g, req):
    source = json.loads((root / "scripts/curriculum-medicine-reviewed-structures.json").read_text(encoding="utf-8"))
    catalog = {c["code"]: c for c in rows["Medicine/Doctor-of-Medicine-2568.pdf"]}
    for key, credit in [("geFixed", 21), ("foundation", 83), ("professional", 118)]:
        assert sum(catalog[c]["credits"] for c in source[key]) == credit
    world = ["TU122", "CIS110", "TU101"]
    interest = [c for c in source["interest"] if c != "MD402"]
    groups = [
        g("md-ge", "วิชาศึกษาทั่วไป", "General education", 24),
        g("md-ge-world", "ความเท่าทันโลกและสังคม (เลือก 1)", "Awareness of the world and society (choose 1)", 3, "md-ge", world, isSelectablePool=True),
        g("md-ge-communication", "สุนทรียะและทักษะการสื่อสาร", "Aesthetics and communication", 6, "md-ge", ["LAS101", "EL105"]),
        g("md-ge-science", "คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี", "Mathematics, science and technology", 6, "md-ge", ["MD101", "TU107"]),
        g("md-ge-wellbeing", "สุขภาวะและทักษะแห่งอนาคต", "Wellbeing and future skills", 6, "md-ge", ["TU108", "TU280"]),
        g("md-ge-service", "บริการสังคมและเรียนรู้จากการปฏิบัติ", "Social service and learning from practice", 3, "md-ge", ["TU100"]),
        g("md-specialized", "วิชาเฉพาะ", "Specialized courses", 213),
        g("md-foundation", "พื้นฐานเฉพาะแพทย์", "Medical foundations", 83, "md-specialized", source["foundation"]),
        g("md-professional", "วิชาชีพ (วิชาชั้นคลินิก)", "Clinical professional courses", 118, "md-specialized", source["professional"]),
        g("md-interest", "วิชาเลือกตามความสนใจเพื่อส่งเสริมสมรรถนะ", "Competency interest courses", 12, "md-specialized"),
        g("md-interest-year4", "หน่วยย่อยตามความสนใจ ปี 4", "Interest modules, year 4", 4, "md-interest", ["MD402"]),
        g("md-interest-years56", "วิชาเลือกตามความสนใจ ปี 5–6", "Interest courses, years 5–6", 8, "md-interest", interest, isSelectablePool=True),
        g("md-free", "วิชาเลือกเสรี", "Free electives", 7, cs=source["free"], priority=1,
          isSelectablePool=True, allowManualOutsideCourses=True),
    ]
    requirements = [req("md-" + key + "-required", "รายวิชาบังคับ", "Compulsory courses", source[key], "md-" + key)
                    for key in ["foundation", "professional"]]
    for group in groups:
        if group.get("parentId") == "md-ge":
            requirements.append(req(group["id"] + "-required", group["nameTh"], group["nameEn"],
                                    group["courseCodes"], group["id"], 1 if group["id"] == "md-ge-world" else None))
    requirements.append(req("md-interest-year4-required", "วิชาเลือกหน่วยย่อย ปี 4", "Year4 interest modules", ["MD402"], "md-interest-year4"))
    return {"medicine-10e158abdddc": {
        "curriculumYear": "2568", "totalCredits": 244,
        "courseCategoryReview": {"requiredCourseCodes": source["fixed"]},
        "useExplicitRequirementGroupsOnly": True,
        "requirementGroups": groups, "requirements": requirements,
        "sourceNoteTh": "ตารางหลักสูตร 2568 หน้า PDF25–32: ศึกษาทั่วไป 24 วิชาเฉพาะ 213 (พื้นฐานแพทย์ 83 วิชาชีพคลินิก 118 และวิชาตามความสนใจ 12) เลือกเสรี 7 รวม 244 หน่วยกิต เลือก TU122/CIS110/TU101 เพียง 1 วิชา วิชาตามความสนใจปี 4 เลือกหน่วยย่อยภายใน MD402 (4 หน่วยกิต); ปี 5 และ 6 ต้องได้ปีละ 4 หน่วยกิต ซึ่งระบบรวมเป็นกลุ่ม 8 หน่วยกิตและยังต้องตรวจการกระจายตามชั้นปี วิชาเลือกเสรีกำหนดปี 1 จำนวน 3 และปี 3 จำนวน 4 หน่วยกิต รวมถึงวิชาศึกษาทั่วไปภาษาต่างประเทศได้ ต้องตรวจหน่วยย่อย เกรด ผล S สมรรถนะ/ชั่วโมงคลินิก การสอบใบอนุญาต และข้อกำหนดสำเร็จการศึกษาแยกต่างหาก รายวิชาสำหรับคณะอื่นหลังหน้า 32 ไม่ใช่ตารางหลักสูตรแพทย์นี้",
        "sourceNoteEn": "Current2568 table PDFpp25–32: GE24, specialized213(foundation83, clinical professional118, interest12), free7, total244. Choose one of TU122/CIS110/TU101. Year4 selects modules withinMD402(4 credits); years5 and6 each require4 interest credits. The app combines these last two years into an8-credit pool; year distribution still needs a separate check. Free electives require3 credits inyear1 and4 inyear3, and may include foreign-language GE. Module choice, grades, S results, clinical competencies/hours, licensing and other graduation rules need separate checks. Outside-faculty definitions afterPDFp32 are excluded from this MD catalog.",
    }}

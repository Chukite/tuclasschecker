"""TU-only BIR2568 route: one of three21-credit minors, not all three."""


def bir_pools():
    return {
        "governance": {"nameTh": "โลกาภิบาลและประเด็นข้ามชาติ", "nameEn": "Governance and Transnational Studies",
            "fixed": ["PI380", "PI381", "PI382"],
            "electives": ["PI313", "PI373", "PI383", "PI384", "PI385", "PI386", "PI387", "PI388", "PI389", "PI413", "PI414"]},
        "public-policy": {"nameTh": "บริหารรัฐกิจและนโยบายสาธารณะ", "nameEn": "Public Administration and Public Policy",
            "fixed": ["PI340", "PI341", "PI342"],
            "electives": ["PI343", "PI344", "PI345", "PI346", "PI347", "PI348", "PI349", "PI443", "PI444"]},
        "political-economy": {"nameTh": "เศรษฐกิจการเมืองโลก", "nameEn": "Global Political Economy",
            "fixed": ["PI392", "PI480", "PI490"],
            "electives": ["PI293", "PI395", "PI396", "PI397", "PI398", "PI399", "PI494", "PI495", "PI496", "PI497", "PI498"]},
    }


def build_bir_requirements(rows, g, req):
    source = rows["Political-Science/BIR-Politics-International-Relations-2568.pdf"]
    catalog = {c["code"]: c for c in source}
    minors = bir_pools()
    ge_fixed = ["TU100", "TU101", "PI121", "PI122", "TU102", "TU106", "LAS101", "EL105", "TU103"]
    wellbeing = ["AH208", "EL295"]
    core = ["PI210", "PI211", "PI241", "PI271", "PI280", "PI282", "PI300", "PI320", "PI321", "PI390"]
    specific = ["PI270", "PI272", "PI291", "PI292", "PI370", "PI470"]
    area = ["PI364", "PI365", "PI366", "PI367", "PI368", "PI369", "PI374", "PI375", "PI378", "PI474", "PI475", "PI476"]
    issues = ["PI376", "PI377", "PI379", "PI477", "PI478", "PI479", "PI483", "PI484", "PI485", "PI486", "PI487", "PI488", "PI489"]
    common = ge_fixed + core + specific + ["EC210"]
    assert len(catalog) == 94 and all(catalog[c]["credits"] == 3 for c in catalog)

    def route(key):
        selected = minors[key]
        outside = [c for k, m in minors.items() if k != key for c in m["electives"]]
        groups = [
            g("bir-ge", "วิชาศึกษาทั่วไป", "General education", 30),
            g("bir-ge-world", "ความเท่าทันโลกและสังคม", "Awareness of the world and society", 9, "bir-ge", ["TU101", "PI121", "PI122"]),
            g("bir-ge-communication", "สุนทรียะและทักษะการสื่อสาร", "Aesthetics and communication", 12, "bir-ge", ["TU102", "TU106", "LAS101", "EL105"]),
            g("bir-ge-science", "คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี", "Mathematics, science and technology", 3, "bir-ge", ["TU103"]),
            g("bir-ge-wellbeing", "สุขภาวะและทักษะแห่งอนาคต (เลือก 1)", "Wellbeing and future skills (choose 1)", 3, "bir-ge", wellbeing, isSelectablePool=True),
            g("bir-ge-service", "บริการสังคมและเรียนรู้จากการปฏิบัติ", "Social service and learning from practice", 3, "bir-ge", ["TU100"]),
            g("bir-specialized", "วิชาเฉพาะ", "Specialized courses", 90),
            g("bir-core", "วิชาบังคับคณะ", "Faculty compulsory courses", 30, "bir-specialized", core),
            g("bir-specific", "วิชาบังคับเฉพาะ", "Specific compulsory courses", 18, "bir-specialized", specific),
            g("bir-outside", "วิชาบังคับนอกคณะ", "Compulsory outside-faculty course", 3, "bir-specialized", ["EC210"]),
            g("bir-electives", "วิชาเลือก", "Electives", 18, "bir-specialized"),
            g("bir-area", "อาณาบริเวณศึกษา (เลือก 3)", "Area studies (choose 3)", 9, "bir-electives", area, isSelectablePool=True),
            g("bir-issues", "แนวทางการศึกษา (เลือก 3)", "Approaches and issues (choose 3)", 9, "bir-electives", issues, isSelectablePool=True),
            g("bir-minor", "วิชาโท" + selected["nameTh"], selected["nameEn"] + " minor", 21, "bir-specialized"),
            g("bir-minor-fixed", "วิชาโทบังคับ", "Compulsory minor courses", 9, "bir-minor", selected["fixed"]),
            g("bir-minor-inside", "วิชาเลือกในกลุ่มวิชาโท (เลือก 2)", "Electives within the minor (choose 2)", 6, "bir-minor", selected["electives"], isSelectablePool=True),
            g("bir-minor-outside", "วิชาเลือกจากกลุ่มวิชาโทอื่น (เลือก 2)", "Electives from other minors (choose 2)", 6, "bir-minor", outside, isSelectablePool=True),
            g("bir-free", "วิชาเลือกเสรี", "Free electives", 6, cs=["PI574"], priority=1,
              isSelectablePool=True, allowManualOutsideCourses=True,
              excludeCourseCodes=[f"TU{n}" for n in range(100, 157)]),
        ]
        requirements = [req("bir-" + key + "-required", "รายวิชาบังคับ", "Compulsory courses", codes, "bir-" + key)
                        for key, codes in [("core", core), ("specific", specific), ("outside", ["EC210"]), ("minor-fixed", selected["fixed"])]]
        for group in groups:
            if group.get("parentId") == "bir-ge":
                requirements.append(req(group["id"] + "-required", group["nameTh"], group["nameEn"], group["courseCodes"], group["id"], 1 if group["id"] == "bir-ge-wellbeing" else None))
        for key, codes, count in [("area", area, 3), ("issues", issues, 3), ("minor-inside", selected["electives"], 2), ("minor-outside", outside, 2)]:
            requirements.append(req("bir-" + key + "-required", "วิชาเลือกตามกลุ่ม", "Group course choices", codes, "bir-" + key, count))
        return {"totalCredits": 126, "requirementGroups": groups, "requirements": requirements,
                "courseCategoryReview": {"requiredCourseCodes": common + selected["fixed"]},
                "useExplicitRequirementGroupsOnly": True}

    result = route("governance")
    result["pathways"] = [{"id": "bir-minor-" + key, "nameTh": "วิชาโท" + minor["nameTh"],
                           "nameEn": minor["nameEn"] + " minor", **route(key)} for key, minor in minors.items()]
    result["sourceNoteTh"] = "รูปแบบที่ 1 ศึกษาที่ธรรมศาสตร์ตลอดหลักสูตร 2568: 126 หน่วยกิต (ศึกษาทั่วไป 30 วิชาเฉพาะ 90 เลือกเสรี 6) เลือก AH208/EL295 เพียง 1 วิชา และเลือกวิชาโทหนึ่งจาก 3 กลุ่ม แต่ละวิชาโทมีบังคับ 9 เลือกในกลุ่ม 6 และเลือกจากกลุ่มวิชาโทอื่น 6 หน่วยกิต ค่าเริ่มต้นเป็นโลกาภิบาลและประเด็นข้ามชาติ วิชาเลือกเสรีห้าม TU100–TU156 และวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์; การจัดประเภทวิชาพื้นฐานจากคณะอื่นต้องตรวจเพิ่ม การเรียนสองปริญญา/ต่างสถาบัน เกรด ภาษา เทียบโอน และข้อกำหนดสำเร็จการศึกษาต้องตรวจแยก"
    result["sourceNoteEn"] = "TU-only route1, curriculum2568:126 credits(GE30, specialized90, free6). Choose one of AH208/EL295 and one of three minors; each minor requires9 compulsory,6 inside-elective and6 other-minor elective credits. The initial route is Governance and Transnational Studies. Free electives exclude TU100–TU156 and all foundational science/mathematics; outside basic-course classification still requires confirmation. Double-degree/partner routes, grades, language, transfer and graduation conditions need separate checks."
    return {"political-science-10d3efaad4f4": result}

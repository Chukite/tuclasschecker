"""Source-scoped Thai BBA2566 structures, generated from reviewed coded pools.

The source notes retain conditions that need a selected minor, faculty approval,
grades, or a second-major substitution. This module does not certify graduation.
"""
import json
from itertools import product


def build_business_requirements(root, rows, g, req, ge_pool, ge_100):
    source = json.loads((root / "scripts/curriculum-business-reviewed-structures.json").read_text(encoding="utf8"))
    doc = source["sourceDocument"]
    catalog = rows[doc]
    available = {c["code"] for c in catalog}
    pool = {key: value.split() for key, value in source["pools"].items()}
    for key, values in pool.items():
        assert set(values) <= available, (key, set(values) - available)
    common = "BA201 BA202 BA204 BA401 AC201 AC202 FN201 MK201 IS201 HR201 OM201 EC213 EC214 EL221 EL321".split()
    ge = "TU100 TU102 LAS101 EL105 TU106 EL125 EL295".split()
    world = ["TU101", "TU109"]
    science = ["TU103", "TU107"]
    ge_codes = ge + world + science
    faculty_prefixes = ["BA", "AC", "FN", "MK", "IS", "HR", "ER", "OM", "IB", "LO", "IT", "RB"]
    faculty = sorted({c for c in available if any(c.startswith(p) for p in faculty_prefixes)})
    conditional = ["BA291", "AC291", "BA335"]
    majors = source["majors"]
    by_key = {m["key"]: m for m in majors}
    hr_er = sorted({c for c in available if c.startswith(("HR", "ER"))} - set(common))

    def build_route(m):
        key = m["key"]
        prefix = "bba-thai-" + key
        fixed = m["fixed"].split()
        assert set(fixed) <= available
        assert sum(next(c["credits"] for c in catalog if c["code"] == code) for code in fixed) == m["compulsoryCredits"]
        assert 45 + m["compulsoryCredits"] + m["electiveCredits"] + m["minorCredits"] == 99
        ids = {k: prefix + "-" + k for k in ["ge", "world", "aesthetics", "science", "wellbeing", "service", "ge-extra", "specialized", "core", "fixed", "electives", "minor", "free"]}
        groups = [
            g(ids["ge"], "วิชาศึกษาทั่วไป", "General education", 30),
            g(ids["world"], "ความเท่าทันโลกและสังคม (เลือก1)", "World and society (choose1)", 3, ids["ge"], world, isSelectablePool=True,
              exclusiveCourseGroups=[{"nameTh": c, "nameEn": c, "courseCodes": [c]} for c in world]),
            g(ids["aesthetics"], "สุนทรียะและการสื่อสาร", "Aesthetics and communication", 12, ids["ge"], ["TU102", "LAS101", "EL105", "TU106"]),
            g(ids["science"], "คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี (เลือก1)", "Mathematics, science and technology (choose1)", 3, ids["ge"], science, isSelectablePool=True,
              exclusiveCourseGroups=[{"nameTh": c, "nameEn": c, "courseCodes": [c]} for c in science]),
            g(ids["wellbeing"], "สุขภาวะและทักษะแห่งอนาคต", "Wellbeing and future skills", 6, ids["ge"], ["EL125", "EL295"]),
            g(ids["service"], "บริการสังคมและการเรียนรู้จากการปฏิบัติ", "Social service and practice", 3, ids["ge"], ["TU100"]),
            g(ids["ge-extra"], "ศึกษาทั่วไปเลือกเพิ่มตามหลักสูตรGE", "Additional eligible general education", 3, ids["ge"],
              sorted(set(ge_pool + world + science) - set(ge + common + fixed)), priority=10, excludeCourseCodes=ge + common + fixed),
            g(ids["specialized"], "วิชาเฉพาะ", "Specialized courses", 99),
            g(ids["core"], "วิชาแกนร่วมบังคับ", "Compulsory common core", 45, ids["specialized"], common),
            g(ids["fixed"], "วิชาเอกบังคับ", "Compulsory major courses", m["compulsoryCredits"], ids["specialized"], fixed),
            g(ids["free"], "เลือกเสรีนอกสาขาวิชาเอก", "Free electives outside the selected major", 6,
              excludeCourseCodes=sorted(set(ge_100 + ge_codes + conditional)), excludeCoursePrefixes=m["prefixes"]),
        ]
        requirements = [req(prefix + "-core-required", "วิชาแกนร่วมบังคับ", "Compulsory common core", common, ids["core"]),
                        req(prefix + "-major-required", "วิชาเอกบังคับ", "Compulsory major courses", fixed, ids["fixed"])]
        for suffix, values in [("aesthetics", ["TU102", "LAS101", "EL105", "TU106"]), ("wellbeing", ["EL125", "EL295"]), ("service", ["TU100"])]:
            requirements.append(req(prefix + "-" + suffix + "-required", "ศึกษาทั่วไปบังคับ", "Compulsory general education", values, ids[suffix]))
        for suffix, values in [("world", world), ("science", science)]:
            requirements.append(req(prefix + "-" + suffix + "-choice", "ศึกษาทั่วไป (เลือก1)", "General education (choose1)", values, ids[suffix], 1))

        def choice(suffix, th, en, credits, values, parent=None, alternative_pairs=None, **kw):
            if alternative_pairs:
                pairs = [pair for pair in alternative_pairs if set(pair) <= set(values)]
                if pairs:
                    common_options = set(values) - {c for pair in pairs for c in pair}
                    kw["exclusiveCourseGroups"] = [
                        {"nameTh": " / ".join(selection), "nameEn": " / ".join(selection),
                         "courseCodes": sorted(common_options | set(selection))}
                        for selection in product(*pairs)
                    ]
            groups.append(g(prefix + "-" + suffix, th, en, credits, parent or ids["specialized"], sorted(set(values)), isSelectablePool=True, **kw))

        minor_codes = []
        manual_outside = False
        alternative_pairs = []
        if key == "finance":
            groups.append(g(ids["electives"], "วิชาเอกเลือก", "Major electives", 18, ids["specialized"]))
            choice("electives-finance", "เอกเลือกการเงิน", "Finance major electives", 15, pool["finance-options"], ids["electives"], priority=100)
            choice("electives-outside", "เอกเลือกนอกสาขาการเงิน", "Outside-finance major electives", 3, pool["finance-outside"], ids["electives"], priority=100)
            minor_codes = pool["finance-outside"]
        elif key == "marketing":
            minor_codes = pool["marketing-options"] + [c for c in faculty if c.startswith("BA3") and c != "BA335"]
            manual_outside = True
        elif key == "mis":
            choice("electives", "วิชาเอกเลือก", "Major electives", 9, pool["mis-options"], priority=100)
            minor_codes = sorted(set(faculty + pool["mis-options"]) - set(common + fixed + conditional))
        elif key == "operations":
            alternative_pairs = [["OM421", "IS461"], ["OM422", "IS312"], ["OM424", "AC317"]]
            choice("electives", "วิชาเอกเลือก", "Major electives", 6, pool["om-options"], priority=100, alternative_pairs=alternative_pairs)
            minor_codes = pool["om-options"] + pool["om-minor-options"]
        elif key in ["hr", "entrepreneurship"]:
            selected = "hr" if key == "hr" else "er"
            choice("electives", "วิชาเอกเลือกรหัสHR/ER", "HR/ER major electives", m["electiveCredits"], sorted(set(hr_er) - set(fixed)), priority=100)
            minor_codes = pool[selected + "-options"] + pool[selected + "-outside"]
        elif key in ["international-business", "international-transport"]:
            selected = "ib" if key == "international-business" else "it"
            if key == "international-business":
                alternative_pairs = [["IS319", "MK319"], ["LO442", "OM413"]]
            groups.append(g(ids["electives"], "วิชาเอกเลือก", "Major electives", 18, ids["specialized"]))
            choice("electives-a", "เอกเลือกกลุ่มก", "Major electives group A", 9, pool[selected + "-a"], ids["electives"], priority=100)
            choice("electives-b", "เอกเลือกกลุ่มข", "Major electives group B", 9, pool[selected + "-b"], ids["electives"], priority=100, alternative_pairs=alternative_pairs)
            minor_codes = pool[selected + "-a"] + pool[selected + "-b"]
            manual_outside = True
        elif key == "logistics":
            choice("electives", "วิชาเอกเลือก", "Major electives", 6, pool["lo-options"], priority=100)
            minor_codes = pool["lo-minor-options"]
        elif key == "real-estate":
            groups.append(g(ids["minor"], "วิชาเลือกหรือวิชาโท", "Electives or minor", 18, ids["specialized"]))
            choice("minor-real-estate", "วิชาเลือกธุรกิจอสังหาริมทรัพย์", "Real estate electives", 9, pool["real-estate-options"], ids["minor"])
            groups.append(g(prefix + "-minor-outside", "วิชาเลือกเพิ่มเติมตามเกณฑ์มหาวิทยาลัย", "Additional university electives", 9, ids["minor"], excludeCourseCodes=ge_100 + ge_codes + conditional))
        if key != "real-estate":
            choice("minor", "วิชาเลือกตามที่สาขากำหนด", "Electives specified by the major", m["minorCredits"], minor_codes, priority=20,
                   excludeCourseCodes=common + ge_codes + fixed + conditional, allowManualOutsideCourses=manual_outside,
                   alternative_pairs=alternative_pairs)
        # A complete minor is a separate choice. Its own coded structure and
        # grade rules must be checked before assigning credits to this block.
        replaced = [x["id"] for x in groups if x["id"] == ids["minor"] or x.get("parentId") == ids["minor"]]
        minor_focus = {
            "id": prefix + "-approved-minor", "nameTh": "วิชาโทที่เลือก (ตรวจครบโครงสร้างวิชาโท)", "nameEn": "Selected minor (verify its complete structure)", "kind": "minor",
            "replaceRequirementGroupIds": replaced,
            "requirementGroups": [g(ids["minor"], "วิชาโทที่เลือกและวิชาเพิ่มเติมตามที่กำหนด", "Selected minor and required supplementary electives", max(15, m["minorCredits"]), ids["specialized"], excludeCourseCodes=common + ge_codes + fixed + conditional)],
        }
        note = "2566 single-major route135 credits: GE30+common core45+major compulsory" + str(m["compulsoryCredits"]) + "+major electives" + str(m["electiveCredits"]) + "+minor/electives" + str(m["minorCredits"]) + "+free6. Select the specific major/track studied. GE chooses TU101/109 and TU103/107 plus one additional eligible GE course. Free electives exclude the selected TBS major and GE100. The alternative minor choice requires the selected minor's complete structure and grade rules; a MIS minor needs at least15 credits despite the12-credit elective slot. Double-major totals150–159(or156–159) and substitutions need separate rules. Major compulsory grades must be at least C and major GPA at least2.00. BA335 is restricted to incoming foreign exchange students; ACC-course approval, course equivalence, overlapping option pools, language and other graduation conditions require separate confirmation."
        if key == "operations":
            note += " Own table p41 prints OM421/IS461, OM422/IS312 and OM424/AC317 as alternatives: each pair supplies at most one option within a listed elective pool. Cross-block equivalence and outside-course approval still require confirmation."
        elif key == "international-business":
            note += " Own tables pp48–50 print IS319/MK319 and LO442/OM413 as alternatives: each pair supplies at most one option within the listed groupB or unused-option pool. Cross-block equivalence still requires confirmation."
        return {"id": prefix, "nameTh": m["nameTh"], "nameEn": m["nameEn"], "totalCredits": 135,
                "sharedCourseCodes": sorted(set(faculty)-set(conditional)),
                "sourceDocument": doc, "sourceUrl": "https://tbs.tu.ac.th/structure-form/", "majorHeadings": [m["heading"]],
                "courseCategoryReview": {"requiredCourseCodes": common + ge + fixed, "excludeCourseCodes": conditional},
                "useExplicitRequirementGroupsOnly": True, "requirementGroups": groups, "requirements": requirements,
                "focusOptions": [minor_focus], "sourceNoteEn": note,
                "sourceNoteTh": "หลักสูตร2566 แผนวิชาเอกเดี่ยว135หน่วยกิต ศึกษาทั่วไป30 แกนร่วม45 เอกบังคับ" + str(m["compulsoryCredits"]) + " เอกเลือก" + str(m["electiveCredits"]) + " วิชาโท/เลือก" + str(m["minorCredits"]) + " เสรี6 ต้องเลือกเอก/กลุ่มให้ตรง GEเลือกTU101/109และTU103/107และGEเพิ่มเติมอีก1วิชา เสรีห้ามวิชาในเอกตนเองและGE100 วิชาโทต้องครบโครงสร้างและเกรดของวิชาโทนั้น MISเลือกแผนโทต้องอย่างน้อย15แม้ช่องเลือกกำหนด12 เอกคู่150–159หรือ156–159และวิชาทดแทนต้องตรวจแยก เอกบังคับเกรดอย่างน้อยCและGPAวิชาเอกอย่างน้อย2.00 ต้องตรวจการอนุมัติACC วิชาซ้ำซ้อน การแบ่งวิชาระหว่างกลุ่ม และเงื่อนไขสำเร็จการศึกษาเพิ่มเติม"}

    routes = {key: build_route(m) for key, m in by_key.items()}
    selections = {}
    for m in majors:
        for pid in m["programIds"]:
            selections.setdefault(pid, []).append(routes[m["key"]])
    selections["business-06b35a75eea2"] = list(routes.values())
    out = {}
    for pid, choices in selections.items():
        first = choices[0]
        shared_fixed = set(choices[0]["courseCategoryReview"]["requiredCourseCodes"])
        for route in choices[1:]:
            shared_fixed &= set(route["courseCategoryReview"]["requiredCourseCodes"])
        out[pid] = {"totalCredits": 135, "courseCategoryReview": {"requiredCourseCodes": sorted(shared_fixed), "excludeCourseCodes": conditional},
                    "sharedCourseCodes": first["sharedCourseCodes"],
                    "nonCreditCourseCodes": conditional, "useExplicitRequirementGroupsOnly": True,
                    "requirementGroups": first["requirementGroups"], "requirements": first["requirements"], "focusOptions": first["focusOptions"],
                    "sourceNoteEn": first["sourceNoteEn"] + (" Initial view: " + first["nameEn"] + "; choose the studied major/track." if len(choices) > 1 else ""),
                    "sourceNoteTh": first["sourceNoteTh"] + (" ค่าเริ่มต้น" + first["nameTh"] + " โปรดเลือกเอก/กลุ่มที่ศึกษา" if len(choices) > 1 else "")}
        if len(choices) > 1:
            out[pid]["pathways"] = choices
    return out

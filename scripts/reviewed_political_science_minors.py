"""Minor and elective blocks from the Thai Political Science2566 book, pp22–25."""
import copy


def apply_political_science_minor_review(data, rows, g, req):
    doc = 'Political-Science/BPolSci-Thai-2566.pdf'
    catalog = {c['code']: c for c in rows[doc]}
    urban = ['UP243', 'UP252', 'UP358', 'UP463', 'UP466']
    languages = sorted(c for c in catalog if c.startswith('AS1') and c not in ['AS125', 'AS126'])
    assert len(languages) == 18 and all(catalog[c]['credits'] == 3 for c in urban + languages)
    fields = {
        'politics': ('การเมืองการปกครอง', 'Politics and Government',
                     ['PO221', 'PO222', 'PO312', 'PO322'], ['PO320', 'PO412']),
        'public': ('บริหารรัฐกิจ', 'Public Administration',
                   ['PO242', 'PO250', 'PO251', 'PO350'], ['PO360', 'PO361']),
        'international': ('การระหว่างประเทศ', 'International Relations',
                          ['PO272', 'PO280', 'PO282', 'PO370', 'PO480'], []),
    }
    ids = {
        'political-science-5de206cd398f': 'politics',
        'political-science-0e6dd93aec31': 'public',
        'political-science-c59123a7db69': 'international',
    }
    shared = sorted(set(urban + languages + [c for _, _, fixed, choices in fields.values() for c in fixed + choices]))
    upper_levels = list(range(200, 1000, 100))

    def elective_group(group_id, free=False):
        # A listed AS language is the source's explicit exception to level200+.
        # Other outside courses require a deliberate assignment to this block.
        return g(group_id, 'วิชาเลือกเสรี' if free else 'วิชาเลือกตั้งแต่ระดับ200 (ไม่เกิน4สาขา/คณะ)',
                 'Free electives' if free else 'Electives at level200 or above (at most four fields/faculties)',
                 6 if free else 15, cs=languages, priority=10 if free else 30,
                 isSelectablePool=True, allowManualOutsideCourses=True,
                 manualOutsideCourseLevels=upper_levels,
                 excludeCourseCodes=['AS125', 'AS126'],
                 excludeCoursePrefixes=[] if free else ['SN'])

    def focus(key, th, en, groups, requirements=(), kind='minor', **notes):
        return {'id': key, 'nameTh': th, 'nameEn': en, 'kind': kind,
                'replaceRequirementGroupIds': ['pol-minor'],
                'requirementGroups': groups, 'requirements': list(requirements), **notes}

    for pid, own_field in ids.items():
        definition = data[pid]
        definition['sharedCourseCodes'] = shared
        definition['useExplicitRequirementGroupsOnly'] = True
        definition['requirementGroups'] = [
            elective_group('pol-free', True) if group['id'] == 'pol-free' else
            elective_group('pol-minor') if group['id'] == 'pol-minor' else group
            for group in definition['requirementGroups']
        ]
        focuses = [focus('pol-general-electives', 'วิชาเลือก (ไม่เลือกวิชาโท)', 'Electives without a minor',
                         [elective_group('pol-minor')], kind='route',
                         descriptionTh='อย่างน้อย15หน่วยกิต จากไม่เกิน4สาขา/คณะ ห้ามวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์และวิชารหัสวฬ ต้องตรวจคณะและประเภทวิชาด้วย',
                         descriptionEn='At least15 credits from at most four fields/faculties. SN (วฬ) sports courses and basic science/mathematics are excluded; faculty counts and foundation-course status require confirmation.')]
        for key, (th, en, fixed, choices) in fields.items():
            if key == own_field:
                continue
            codes = fixed + choices
            assert set(codes) <= catalog.keys()
            options = [fixed + [choice] for choice in choices] if choices else [fixed]
            group = g('pol-minor', 'วิชาโทสาขา'+th, en+' minor', 15, cs=codes,
                      priority=80, requiredCourses=5, isSelectablePool=True,
                      exclusiveCourseGroups=[{'nameTh':' / '.join(cs), 'nameEn':' / '.join(cs), 'courseCodes':cs}
                                             for cs in options])
            requirements = [req('pol-minor-'+key+'-fixed', 'วิชาโทบังคับครบทุกวิชา',
                                'All fixed minor courses', fixed, 'pol-minor')]
            if choices:
                requirements.append(req('pol-minor-'+key+'-choice', 'วิชาโทเลือกหนึ่งวิชา',
                                        'Minor: choose one course', choices, 'pol-minor', 1))
            focuses.append(focus('pol-minor-'+key, 'วิชาโท'+th, en+' minor', [group], requirements))
        focuses.append(focus('pol-minor-urban-planning', 'วิชาโทการผังเมือง', 'Urban Planning minor',
                             [g('pol-minor', 'วิชาโทการผังเมือง', 'Urban Planning minor', 15, cs=urban,
                                priority=80, requiredCourses=5, isSelectablePool=True)],
                             [req('pol-minor-urban-required', 'วิชาโทการผังเมืองครบ5วิชา',
                                  'All five Urban Planning minor courses', urban, 'pol-minor')]))
        focuses.append(focus('pol-minor-approved-outside', 'วิชาโทนอกคณะอื่นที่ได้รับอนุมัติ', 'Other approved outside-faculty minor',
                             [g('pol-minor', 'วิชาโทนอกคณะตามโครงสร้างที่ได้รับอนุมัติ',
                                'Outside-faculty minor: complete its approved structure', 15,
                                isSelectablePool=True, allowManualOutsideCourses=True,
                                excludeCoursePrefixes=['TU','SN'])],
                             descriptionTh='ต้องครบข้อกำหนดวิชาโทสาขาเดียวอย่างน้อย15หน่วยกิต ห้ามรหัสมธ/วฬและวิชาพื้นฐานวิทยาศาสตร์/คณิตศาสตร์ ต้องตรวจโครงสร้างที่ได้รับอนุมัติเพิ่มเติม',
                             descriptionEn='Complete one approved minor with at least15 credits. All TU, SN (วฬ) sports courses and basic science/mathematics are excluded. Its complete structure and foundation-course status require confirmation.'))
        definition['focusOptions'] = copy.deepcopy(focuses)
        definition['sourceNoteTh'] += (' ตรวจpp22–25: วิชาโทในคณะเลือกต่างจากสาขาเอกและครบ5วิชา หรือการผังเมืองครบ5วิชา15หน่วยกิต หรือวิชาโทนอกคณะที่ครบโครงสร้าง หรือวิชาเลือก15หน่วยกิตจากไม่เกิน4สาขา/คณะ'
            ' วิชาเลือก/เลือกเสรีรับระดับ200ขึ้นไป และรับวิชาภาษาต่างประเทศรหัสอซระดับ100ยกเว้นAS125/126 ห้ามมธระดับ100ในสองหมวดนี้'
            ' วิชาโทนอกคณะห้ามมธ/วฬทุกระดับ วิชาโทนอกคณะและวิชาเลือกห้ามพื้นฐานวิทยาศาสตร์/คณิตศาสตร์ แต่ข้อห้ามนี้ไม่ได้ระบุไว้ในเลือกเสรี'
            ' ต้องตรวจการนับคณะ การเป็นวิชาพื้นฐาน เงื่อนไขอนุมัติ และภาษาที่สองของการระหว่างประเทศเพิ่มเติม')
        definition['sourceNoteEn'] += (' Own pp22–25: choose a complete five-course minor in another Political Science field, the five-course Urban Planning minor, a complete approved outside minor, or15 elective credits from at most four fields/faculties.'
            ' Elective/free blocks accept level200+ and the named100-level AS foreign languages, excludingAS125/126; TU100-level is excluded there.'
            ' The outside-minor block excludes all TU levels. Outside minors and the15-credit elective block also exclude basic science/mathematics and SN sports courses (Thai prefix วฬ); those exclusions are not stated for free electives.'
            ' Faculty counts, foundation-course status, approvals and the IR second-language exception still require confirmation.')

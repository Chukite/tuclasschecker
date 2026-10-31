import "server-only";

export { parseCurriculumOptionPoolTarget, facultyName, programName, pathwayName, focusOptionName, findCurriculumFocusOption, focusOptionsForProgram, curriculumSourceHref, courseGroupAssignmentKey, normalizeCourseGroupAssignmentKey, termPosition, courseProgressStatus, calculateGraduationProgress, findCurriculumPathway, isStudyYear, isStudyTerm } from "./curriculum-progress";
import catalogJson from "@/data/curriculum-catalog.json";
import { normalizeCourseCode } from "@/lib/course-code";
export { normalizeCourseCode } from "@/lib/course-code";
import sourceStructureJson from "@/data/curriculum-structure-groups.json";
import courseCatalogJson from "@/data/curriculum-courses.json";
import reviewedRequirementsJson from "@/data/curriculum-reviewed-requirements.json";
import {
  COURSE_TYPE_ADDITIONS_BY_PROGRAM,
  COURSE_TYPE_EXCLUSIONS_BY_PROGRAM,
  COURSE_TYPE_ROW_EXCLUSIONS_BY_PROGRAM,
  COURSE_TYPE_RULES_BY_PROGRAM,
} from "@/lib/curriculum-course-type-mappings";
import type { SourceCourseAddition } from "@/lib/curriculum-course-type-mappings";
import type { CourseProgressStatus, PlannedCourse } from "@/lib/types";

export type { CourseProgressStatus } from "@/lib/types";

export type StudyYear = number;
export type StudyTerm = 1 | 2 | 3;

export type AcademicProfile = {
  facultyId: string | null;
  majorId: string | null;
  pathwayId: string | null;
  /** Optional focus, concentration, emphasis, or track selected within a major. */
  focusId?: string | null;
  /** Legacy planner position retained so older account preferences still parse. */
  currentPlanYear: StudyYear;
  /** Legacy planner position retained so older account preferences still parse. */
  currentPlanTerm: StudyTerm;
};

export type CurriculumFaculty = {
  id: string;
  nameTh: string;
  nameEn: string;
};

/**
 * A structural heading from the curriculum document (for example
 * “2.1 วิชาเอก” or “2.1.1 วิชาบังคับร่วม”).  Requirement definitions are
 * still kept as the detailed course checks; groups provide the PDF-like
 * hierarchy used by the study report.
 */
export type RequirementGroupDefinition = {
  id: string;
  nameTh: string;
  nameEn: string;
  parentId?: string | null;
  requiredCredits?: number;
  requiredCourses?: number;
  /** Child targets are source minimums within this total, rather than a complete credit split. */
  childCreditsAreMinimums?: boolean;
  courseCodes?: string[];
  coursePrefixes?: string[];
  /** Source-specific exclusions apply to this group and its descendants. */
  excludeCourseCodes?: string[];
  /** Entire course prefixes forbidden in this group and its descendants. */
  excludeCoursePrefixes?: string[];
  /** Hundred-level course codes forbidden in this block (for example 100). */
  excludeCourseLevels?: number[];
  /** A source forbids these courses in this block after a named option is used in another block. */
  conditionalCourseExclusions?: {
    whenGroupId: string;
    whenCourseCodes: string[];
    excludeCourseCodes: string[];
  }[];
  /** A source maximum applying only to courses assigned to this block. */
  courseCreditLimits?: {
    courseCodes?: string[];
    coursePrefixes?: string[];
    maximumCredits: number;
  }[];
  /** Mutually exclusive source-backed routes that share one course/credit target. */
  exclusiveCourseGroups?: { nameTh: string; nameEn: string; courseCodes: string[] }[];
  /** A source-listed choice/elective pool that defines course eligibility. */
  isSelectablePool?: boolean;
  /** Source explicitly permits approved courses beyond the listed examples. */
  allowManualOutsideCourses?: boolean;
  /** Permitted hundred levels for manual outside courses; listed courses retain their own eligibility. */
  manualOutsideCourseLevels?: number[];
  /** The source lists options but does not confirm the pool's credit/course target. */
  targetUnconfirmed?: boolean;
  /** A larger value wins when a course matches more than one broad group. */
  matchPriority?: number;
  /** True when the application synthesized a leaf from an older flat audit. */
  isFallback?: boolean;
};

export type RequirementDefinition = {
  id: string;
  nameTh: string;
  nameEn: string;
  type: "courses" | "credits";
  courseCodes?: string[];
  coursePrefixes?: string[];
  requiredCourses?: number;
  requiredCredits?: number;
  /** One complete source-backed sequence must satisfy this requirement. */
  exclusiveCourseGroups?: { nameTh: string; nameEn: string; courseCodes: string[] }[];
  /** Explicit blocks for a requirement spanning more than one part of the structure. */
  matchGroupIds?: string[];
  /** Defaults to group-matched progress; false is reserved for intentional cross-group requirements. */
  requiresGroupMatch?: boolean;
  /** Optional structural group from the curriculum document. */
  groupId?: string;
};

export type CurriculumCourseCategory = "required" | "choice" | "elective" | "listed";

export type CurriculumCourse = {
  code: string | null;
  nameTh: string | null;
  nameEn: string | null;
  credits: number | null;
  category: CurriculumCourseCategory;
  groupTh: string | null;
  groupEn: string | null;
  optionGroupTh?: string | null;
  optionGroupEn?: string | null;
  majorHeading: string | null;
  page: number;
  /** Document that supplied this row, including rows merged from shared sources. */
  sourceDocument?: string;
  /** Set when a source-specific faculty/major rule supplied a missing type. */
  typeMapping?: "faculty-major-source";
};

export type CurriculumCourseList = {
  sourceDocument: string;
  courses: CurriculumCourse[];
  sourceKind?: "curriculum" | "course-offering";
};

export type CurriculumOptionPoolTarget = {
  requiredCredits?: number;
  requiredCourses?: number;
};

type CatalogProgram = {
  id: string;
  facultyId: string;
  nameTh: string;
  nameEn: string;
  sourceLanguage: "th" | "en";
  sourceUrl: string;
};

export type CurriculumProgram = CatalogProgram & {
  curriculumYear: string | number | null;
  totalCredits: number | null;
  dataStatus: "catalog" | "credit-only" | "detailed" | "pathway";
  sourceDocument: string | null;
  sourceNoteTh?: string;
  sourceNoteEn?: string;
  requirements: RequirementDefinition[];
  requirementGroups?: RequirementGroupDefinition[];
  courseList?: CurriculumCourseList;
  pathways: CurriculumPathway[];
  /** Source-backed focus/concentration/track choices for this program. */
  focusOptions?: CurriculumFocus[];
  /** Source explicitly forbids these courses from contributing degree credits. */
  nonCreditCourseCodes?: string[];
  /** A published limit applies across every degree group, including manual assignments. */
  courseCountLimits?: { courseCodes: string[]; maximumCourses: number }[];
  /** Use the authored structure without inferring extra pools from catalog labels. */
  useExplicitRequirementGroupsOnly?: boolean;
};

/**
 * A major-specific choice such as an emphasis, concentration, or track.
 * Choices are deliberately optional: most programs do not publish a
 * selectable focus in the source material, and the profile editor should not
 * invent one for those programs.
 */
export type CurriculumFocus = {
  id: string;
  nameTh: string;
  nameEn: string;
  kind?: "emphasis" | "concentration" | "track" | "route" | "minor" | "focus";
  descriptionTh?: string;
  descriptionEn?: string;
  /**
   * Requirement-group ids whose source definitions are replaced by this
   * focus.  This keeps a focus-specific course list from being counted twice
   * alongside the generic group it refines.
   */
  replaceRequirementGroupIds?: string[];
  requirements?: RequirementDefinition[];
  requirementGroups?: RequirementGroupDefinition[];
  totalCredits?: number;
};

/** @deprecated Use CurriculumFocus. Kept as a source-compatible alias for callers already using the older name. */
export type CurriculumFocusOption = CurriculumFocus;

export type CurriculumPathway = {
  id: string;
  nameTh: string;
  nameEn: string;
  totalCredits: number;
  sourceDocument?: string;
  sourceUrl?: string;
  sourceNoteTh?: string;
  sourceNoteEn?: string;
  /** A major heading used to pick this route's courses from a shared source. */
  majorHeadings?: string[];
  /** Reviewed shared-source rows to retain across major headings. */
  sharedCourseCodes?: string[];
  /** Fixed compulsory courses for this selected route; other rows are conditional. */
  courseCategoryReview?: { requiredCourseCodes: string[]; excludeCourseCodes?: string[]; includeCourseCodes?: string[] };
  useExplicitRequirementGroupsOnly?: boolean;
  requirements?: RequirementDefinition[];
  requirementGroups?: RequirementGroupDefinition[];
  courseList?: CurriculumCourseList;
  /** Some route choices expose their own concentration/emphasis choices. */
  focusOptions?: CurriculumFocus[];
};

export type RequirementProgressStatus = CourseProgressStatus | "missing";
export type CourseProgressOverrides = Record<string, CourseProgressStatus>;
/**
 * Student-chosen placement that overrides the source curriculum's automatic
 * match. Keys include the selected program/pathway/focus
 * so a placement in one major cannot leak into another.
 */
export type CourseGroupAssignments = Record<string, string>;

export type RequirementProgress = RequirementDefinition & {
  status: RequirementProgressStatus;
  completedCredits: number;
  inProgressCredits: number;
  plannedCredits: number;
  matchedCourseCodes: string[];
  missingCourseCodes: string[];
  /** The status of each required course currently present in the plan. */
  courseStatusByCode: Record<string, CourseProgressStatus>;
  satisfiedCourses: number;
};

export type PlannedCourseProgress = {
  course: PlannedCourse;
  code: string;
  credits: number;
  status: CourseProgressStatus;
  source: "plan" | "history" | "exemption";
  historyOrigin?: "manual" | "planner";
  requirementIds: string[];
  groupIds: string[];
  primaryGroupId: string | null;
  groupPath: RequirementGroupDefinition[];
};

export type RequirementGroupProgress = RequirementGroupDefinition & {
  status: RequirementProgressStatus;
  completedCredits: number;
  inProgressCredits: number;
  plannedCredits: number;
  matchedCourseCodes: string[];
  courses: PlannedCourseProgress[];
  childGroups: RequirementGroupProgress[];
};

export type GraduationProgress = {
  totalCredits: number | null;
  completedCredits: number;
  inProgressCredits: number;
  plannedCredits: number;
  remainingCredits: number | null;
  completionPercentage: number | null;
  requirements: RequirementProgress[];
  completedRequirements: RequirementProgress[];
  outstandingRequirements: RequirementProgress[];
  courseProgress: PlannedCourseProgress[];
  courseGroups: RequirementGroupProgress[];
};

type Catalog = {
  provenance: { inventory: string; inventoryRows: number; note: string };
  faculties: CurriculumFaculty[];
  programs: CatalogProgram[];
};

type SourceStructureCatalog = {
  structures: Record<string, {
    sourceDocument: string;
    totalCredits: number;
    page: number;
    groups: RequirementGroupDefinition[];
  }>;
};

type SourceCourseCatalog = {
  documents: Record<string, CurriculumCourseList>;
  programs: Record<string, {
    sourceDocument: string;
    sourceDocuments?: string[];
    majorHeadings?: string[];
    courseCodes?: string[];
  }>;
  pathways: Record<string, { sourceDocument: string }>;
};

type DetailMatcher = {
  facultyId: string;
  includes: string[];
  excludes?: string[];
  curriculumYear: string | number | null;
  totalCredits?: number | null;
  sourceDocument: string;
  sourceUrl?: string;
  sourceNoteTh?: string;
  sourceNoteEn?: string;
  sourceDocuments?: string[];
  /** Display shared-source rows without changing their credit-group eligibility. */
  sharedCourseCodes?: string[];
  requirements?: RequirementDefinition[];
  requirementGroups?: RequirementGroupDefinition[];
  pathways?: CurriculumPathway[];
  focusOptions?: CurriculumFocus[];
  nonCreditCourseCodes?: string[];
  courseCountLimits?: { courseCodes: string[]; maximumCourses: number }[];
  /** Complete fixed compulsory list; other required rows are conditional options. */
  courseCategoryReview?: { requiredCourseCodes: string[]; excludeCourseCodes?: string[]; includeCourseCodes?: string[] };
  useExplicitRequirementGroupsOnly?: boolean;
};

const computerEngineeringRequirements: RequirementDefinition[] = [
  {
    id: "general-education-required",
    nameTh: "วิชาศึกษาทั่วไปบังคับ",
    nameEn: "Required general education",
    type: "courses",
    courseCodes: ["TU122", "LAS101", "EL105", "CN101", "TU108", "TU100"],
  },
  {
    id: "general-education-aesthetics",
    nameTh: "สุนทรียะและทักษะการสื่อสาร (เลือก 1 วิชา)",
    nameEn: "Aesthetics and communication (choose 1)",
    type: "courses",
    courseCodes: ["TU102", "TU106"],
    requiredCourses: 1,
  },
  {
    id: "general-education-sustainability",
    nameTh: "คณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี (เลือก 1 วิชา)",
    nameEn: "Mathematics, science and technology (choose 1)",
    type: "courses",
    courseCodes: ["CHE106", "CHE107", "TU103", "TU107"],
    requiredCourses: 1,
  },
  {
    id: "math-science-core",
    nameTh: "พื้นฐานคณิตศาสตร์และวิทยาศาสตร์",
    nameEn: "Mathematics and science foundation",
    type: "courses",
    courseCodes: ["MA111", "MA112", "MA214", "SC133", "SC134", "SC183", "SC184"],
  },
  {
    id: "engineering-foundation",
    nameTh: "พื้นฐานวิศวกรรม",
    nameEn: "Engineering foundation",
    type: "courses",
    courseCodes: ["ME100", "TSE100", "TSE101", "IE121"],
  },
  {
    id: "computer-engineering-core",
    nameTh: "วิชาเฉพาะด้านวิศวกรรมคอมพิวเตอร์",
    nameEn: "Computer engineering core",
    type: "courses",
    courseCodes: [
      "CN102", "CN103", "CN200", "CN201", "CN202", "CN203", "CN204", "CN210",
      "CN230", "CN240", "CN260", "CN261", "CN262", "CN311", "CN321", "CN331",
      "CN332", "CN333", "CN361",
    ],
  },
  {
    id: "design-development-electives",
    nameTh: "วิชาเลือกด้านการออกแบบและพัฒนา (เลือก 3 วิชา)",
    nameEn: "Design and development electives (choose 3)",
    type: "courses",
    courseCodes: ["CN310", "CN320", "CN330", "CN340", "CN350", "CN360"],
    requiredCourses: 3,
  },
  {
    id: "major-electives",
    nameTh: "วิชาเลือกเฉพาะสาขา (เลือก 3 วิชา)",
    nameEn: "Major electives (choose 3)",
    type: "courses",
    courseCodes: ["CN322", "CN334", "CN335", "CN341", "CN351"],
    requiredCourses: 3,
  },
];

const softwareEngineeringRequirements: RequirementDefinition[] = [
  {
    id: "software-engineering-core",
    nameTh: "วิชาบังคับวิศวกรรมซอฟต์แวร์",
    nameEn: "Software Engineering required core",
    type: "courses",
    courseCodes: [
      "SF210", "SF211", "SF212", "SF220", "SF221", "SF222", "SF231", "SF330", "SF331",
      "SF332", "SF333", "SF340", "SF402", "SF403", "SF410", "CN210", "CN230", "CN310",
      "CN311", "CN321", "CN334", "CN416", "DE321", "DE322",
    ],
  },
  {
    id: "software-engineering-data-choice",
    nameTh: "วิชาวิทยาศาสตร์ข้อมูล (เลือก 1)",
    nameEn: "Data science choice (choose 1)",
    type: "courses",
    courseCodes: ["CN240", "SF251"],
    requiredCourses: 1,
  },
  {
    id: "software-engineering-ai-choice",
    nameTh: "วิชาการเรียนรู้ของเครื่อง/ปัญญาประดิษฐ์ (เลือก 1)",
    nameEn: "Machine learning / AI choice (choose 1)",
    type: "courses",
    courseCodes: ["CN340", "SF355"],
    requiredCourses: 1,
  },
];

const siitGeneralRequirements: RequirementDefinition[] = [
  {
    id: "siit-general-required",
    nameTh: "วิชาพื้นฐานทั่วไปบังคับ",
    nameEn: "Required general basic courses",
    type: "courses",
    courseCodes: ["GTS231", "TU109", "EL105", "TU106", "GTS123", "GTS124", "GTS131", "GTS101", "TU100"],
  },
  {
    id: "siit-future-skills-choice",
    nameTh: "สุขภาวะและทักษะแห่งอนาคต (เลือก 1 วิชา)",
    nameEn: "Holistic well-being and future skills (choose 1)",
    type: "courses",
    courseCodes: ["TU108", "TU201", "TU202", "TU301"],
    requiredCourses: 1,
  },
];

const nursingRequirements: RequirementDefinition[] = [
  {
    id: "nursing-foundation",
    nameTh: "วิชาพื้นฐานทางการพยาบาล",
    nameEn: "Nursing foundation",
    type: "courses",
    courseCodes: ["MD011", "MD021", "MD034", "MD041", "MD051", "NS241"],
  },
  {
    id: "nursing-theory",
    nameTh: "วิชาชีพการพยาบาลภาคทฤษฎี",
    nameEn: "Professional nursing theory",
    type: "courses",
    courseCodes: [
      "NS111", "NS112", "NS211", "NS212", "NS213", "NS214", "NS221", "NS311",
      "NS321", "NS322", "NS323", "NS324", "NS325", "NS326", "NS327", "NS411",
      "NS412", "NS421", "NS422",
    ],
  },
  {
    id: "nursing-practicum",
    nameTh: "วิชาชีพการพยาบาลภาคปฏิบัติ",
    nameEn: "Professional nursing practicum",
    type: "courses",
    courseCodes: [
      "NS281", "NS282", "NS391", "NS392", "NS393", "NS394", "NS481", "NS482",
      "NS483", "NS491", "NS492", "NS493", "NS494", "NS495",
    ],
  },
];

const bsiRequirements: RequirementDefinition[] = [
  {
    id: "bsi-core",
    nameTh: "วิชาแกน Service Innovation",
    nameEn: "Service Innovation core courses",
    type: "courses",
    courseCodes: [
      "SV180", "SV200", "SV210", "SV211", "SV212", "SV213", "SV214", "SV230",
      "SV232", "SV241", "SV243", "SV244", "SV261", "SV320", "SV321", "SV330",
      "SV331", "SV333", "SV340", "SV351", "SV430", "SV431", "SV432", "SV434",
      "SV460", "SV461", "SV484",
    ],
  },
];

const globalStudiesRequirements: RequirementDefinition[] = [
  {
    id: "global-studies-foundation",
    nameTh: "วิชาพื้นฐาน Global Studies",
    nameEn: "Global Studies foundation",
    type: "courses",
    courseCodes: [
      "TU100", "TU103", "TU107", "TU108", "EL105", "GS100", "GS101", "GS102",
      "GS103", "GS104", "GS105", "GS106",
    ],
  },
  {
    id: "global-studies-intermediate",
    nameTh: "วิชาแกน Global Studies ระดับกลาง",
    nameEn: "Intermediate Global Studies core",
    type: "courses",
    courseCodes: ["TU202", "TU222", "GS200", "GS201", "GS202", "GS203", "GS204", "GS205", "GS206", "GS207", "GS208", "GS209", "GS210"],
  },
  {
    id: "global-studies-advanced",
    nameTh: "วิชาแกน Global Studies ระดับสูง",
    nameEn: "Advanced Global Studies core",
    type: "courses",
    courseCodes: ["GS300", "GS301", "GS302", "GS303", "GS304", "GS305", "GS310", "GS410", "GS411", "GS412"],
  },
];

const pbicChineseRequirements: RequirementDefinition[] = [
  {
    id: "pbic-chinese-foundation",
    nameTh: "วิชาพื้นฐาน PBIC",
    nameEn: "PBIC foundation courses",
    type: "courses",
    courseCodes: ["PD101", "PD102", "PD103", "PD104", "TU100", "TU101", "TU103"],
  },
  {
    id: "pbic-chinese-core",
    nameTh: "วิชาแกน PBIC",
    nameEn: "PBIC core courses",
    type: "courses",
    courseCodes: ["PD201", "PD202", "PD203", "PD204"],
  },
  {
    id: "pbic-chinese-major",
    nameTh: "วิชาเฉพาะจีนศึกษา",
    nameEn: "Chinese Studies required courses",
    type: "courses",
    courseCodes: ["CHI200", "CHI201", "CHI210", "CHI211", "CHI220", "CHI221", "CHI310", "CHI311", "CHI340", "CHI360"],
  },
  {
    id: "pbic-chinese-capstone",
    nameTh: "ฝึกงานหรือวิจัย (เลือก 1)",
    nameEn: "Internship or research (choose 1)",
    type: "courses",
    courseCodes: ["CHI491", "CHI492"],
    requiredCourses: 1,
  },
];

const politicalScienceCommonRequirements: RequirementDefinition[] = [
  {
    id: "political-science-faculty-core",
    nameTh: "วิชาแกนรัฐศาสตร์",
    nameEn: "Political Science faculty core",
    type: "courses",
    courseCodes: ["PO210", "PO211", "PO241", "PO271", "PO300", "PO321", "PO380"],
  },
  {
    id: "political-science-outside-faculty",
    nameTh: "วิชาบังคับนอกคณะ",
    nameEn: "Required courses outside the faculty",
    type: "courses",
    courseCodes: ["EC210", "EG221", "EL217", "EL231", "EL331"],
  },
];

const birRequirements: RequirementDefinition[] = [
  {
    id: "bir-faculty-required",
    nameTh: "วิชาบังคับคณะรัฐศาสตร์นานาชาติ",
    nameEn: "BIR faculty required courses",
    type: "courses",
    courseCodes: ["PI210", "PI211", "PI241", "PI271", "PI280", "PI282", "PI300", "PI320", "PI321", "PI390"],
  },
  {
    id: "bir-specialization-required",
    nameTh: "วิชาบังคับกลุ่มความเชี่ยวชาญ",
    nameEn: "BIR specialization required courses",
    type: "courses",
    courseCodes: ["PI270", "PI272", "PI291", "PI292", "PI370", "PI470"],
  },
  {
    id: "bir-outside-faculty",
    nameTh: "วิชาบังคับนอกคณะ",
    nameEn: "BIR outside-faculty requirement",
    type: "courses",
    courseCodes: ["EC210"],
  },
  {
    id: "bir-general-education",
    nameTh: "วิชาศึกษาทั่วไปที่ระบุในหลักสูตร",
    nameEn: "BIR specified general education",
    type: "courses",
    courseCodes: ["TU100", "TU101", "PI121", "PI122", "TU102", "TU106", "LAS101", "EL105", "AH208", "EL295", "TU103"],
  },
];

const journalismRequirements: RequirementDefinition[] = [
  {
    id: "journalism-faculty-core",
    nameTh: "วิชาแกนวารสารศาสตร์",
    nameEn: "Journalism faculty core",
    type: "courses",
    courseCodes: ["JC200", "JC201", "JC202", "JC203", "JC300", "JC302", "JC304"],
  },
  {
    id: "journalism-capstone",
    nameTh: "โครงงานหรือฝึกงาน (เลือก 1)",
    nameEn: "Capstone or internship (choose 1)",
    type: "courses",
    courseCodes: ["JC490", "JC491"],
    requiredCourses: 1,
  },
];

const mediaStudiesRequirements: RequirementDefinition[] = [
  {
    id: "media-studies-required",
    nameTh: "วิชาบังคับ Media Studies",
    nameEn: "Media Studies required courses",
    type: "courses",
    courseCodes: [
      "JM200", "JM201", "JM202", "JM204", "JM206", "JM210", "JM211", "JM230",
      "JM231", "JM270", "JM300", "JM301", "JM302", "JM306", "JM310", "JM318",
      "JM319", "JM330", "JM364", "JM367", "JM372", "JM402", "JM421", "JM451",
    ],
  },
  {
    id: "media-studies-capstone",
    nameTh: "โครงงานหรือฝึกงาน (เลือก 1)",
    nameEn: "Capstone or internship (choose 1)",
    type: "courses",
    courseCodes: ["JM490", "JM491"],
    requiredCourses: 1,
  },
];

const artsAdministrationRequirements: RequirementDefinition[] = [
  {
    id: "arts-administration-core",
    nameTh: "วิชาบังคับ Arts Administration",
    nameEn: "Arts Administration required courses",
    type: "courses",
    courseCodes: [
      "AAD201", "AAD202", "AAD203", "AAD204", "AAD301", "AAD211", "AAD212", "AAD311",
      "AAD312", "AAD313", "AAD314", "AAD315", "AAD316", "AAD411", "AAD412", "AAD321",
      "AAD322", "AAD323", "AAD421", "AAD422", "AAD423", "AAD231", "AAD232", "AAD331",
      "AAD541", "AAD542",
    ],
  },
];

const theatreRequirements: RequirementDefinition[] = [
  {
    id: "theatre-faculty-core",
    nameTh: "วิชาแกนคณะศิลปกรรมศาสตร์",
    nameEn: "Fine Arts faculty core",
    type: "courses",
    courseCodes: ["FA201", "FA202", "FA301"],
  },
  {
    id: "theatre-major-core",
    nameTh: "วิชาบังคับสาขาการละคอน",
    nameEn: "Theatre major core",
    type: "courses",
    courseCodes: ["THE201", "THE202", "THE203", "THE211", "THE212", "THE402", "THE121", "THE220", "THE221", "THE240", "THE394", "THE140", "THE100", "THE200", "THE300", "THE304", "THE400", "THE500"],
  },
];

// The Sociology and Anthropology 2566 curriculum is published as a nested
// structure: 2) Specific courses (87 credits) contains 2.1 the major (69),
// 2.1.1 the shared core (24), and several choice groups.  Keeping the
// headings separately from the leaf course checks lets the report show the
// same hierarchy while still matching an individual planned course such as
// SA110 to its exact group.
const generalEducation2566Level100Codes = courseCatalogJson.documents[
  "Official-Web-Source-Pages/Registrar-Science-Environmental-Science-2566.html"
].courses.filter((course) => /^1\./.test(course.groupTh ?? "") && /^[A-Z]+1\d{2}$/.test(course.code ?? ""))
  .map((course) => course.code!);
const sociologyAndAnthropologyGroups: RequirementGroupDefinition[] = [
  {
    id: "soc-anth-general-education",
    nameTh: "1. วิชาศึกษาทั่วไป",
    nameEn: "1. General education",
    requiredCredits: 30,
    // The document delegates the exact general-education choices to the
    // university-wide catalogue. These prefixes cover the published TU/EL/
    // LAS/GS/GTS general-education families, while the exact faculty-owned
    // courses below remain source-backed.
    coursePrefixes: ["TU", "EL", "LAS", "GS", "GTS"],
    courseCodes: ["TU121", "SA240", "SA242"],
    matchPriority: 20,
  },
  {
    id: "soc-anth-specific",
    nameTh: "2. วิชาเฉพาะ",
    nameEn: "2. Specific courses",
    requiredCredits: 87,
  },
  {
    id: "soc-anth-major",
    nameTh: "2.1 วิชาเอก",
    nameEn: "2.1 Major",
    parentId: "soc-anth-specific",
    requiredCredits: 69,
  },
  {
    id: "soc-anth-major-common",
    nameTh: "2.1.1 วิชาบังคับร่วม",
    nameEn: "2.1.1 Shared required courses",
    parentId: "soc-anth-major",
    requiredCredits: 24,
    courseCodes: ["SO201", "SO216", "SO401", "AN201", "AN310", "SA110", "SA211", "SA419"],
    matchPriority: 100,
  },
  {
    id: "soc-anth-major-emphasis",
    nameTh: "2.1.2 วิชาบังคับเน้นหนัก (เลือก 1 แบบ)",
    nameEn: "2.1.2 Emphasis requirement (choose one route)",
    parentId: "soc-anth-major",
    requiredCredits: 12,
    requiredCourses: 4,
    courseCodes: [
      "SO310", "SO312", "SO210", "SO240", "SO321", "SO331", "SO350",
      "AN241", "AN251", "AN311", "AN226", "AN322", "AN361", "AN420", "AN424",
      "AN242", "AN243", "AN321", "AN333", "AN345", "AN421", "AN443",
    ],
    matchPriority: 90,
  },
  {
    id: "soc-anth-faculty-electives",
    nameTh: "2.1.3 วิชาเลือกในคณะ",
    nameEn: "2.1.3 Faculty electives",
    parentId: "soc-anth-major",
    requiredCredits: 24,
    coursePrefixes: ["SO", "AN", "SA"],
    excludeCourseCodes: ["TU121", "SA240", "SA242"],
    matchPriority: 10,
  },
  {
    id: "soc-anth-outside-faculty",
    nameTh: "2.1.4 วิชาบังคับนอกคณะ",
    nameEn: "2.1.4 Required courses outside the faculty",
    parentId: "soc-anth-major",
    requiredCredits: 9,
    requiredCourses: 3,
    courseCodes: ["EL281", "PY200", "GE121", "EC210", "PO211", "JC200", "JC210"],
    matchPriority: 100,
  },
  {
    id: "soc-anth-outside-english",
    nameTh: "ภาษาอังกฤษสำหรับสังคมวิทยาและมานุษยวิทยา (บังคับ)",
    nameEn: "English for Sociologists and Anthropologists (required)",
    parentId: "soc-anth-outside-faculty",
    requiredCredits: 3,
    courseCodes: ["EL281"],
    matchPriority: 150,
  },
  {
    id: "soc-anth-outside-choices",
    nameTh: "วิชานอกคณะ (เลือก 2 วิชา)",
    nameEn: "Outside-faculty courses (choose 2)",
    parentId: "soc-anth-outside-faculty",
    requiredCredits: 6,
    requiredCourses: 2,
    courseCodes: ["PY200", "GE121", "EC210", "PO211", "JC200", "JC210"],
    matchPriority: 140,
    isSelectablePool: true,
  },
  {
    id: "soc-anth-minor",
    nameTh: "2.2 วิชาโท / วิชาโทเสรี",
    nameEn: "2.2 Minor / free minor",
    parentId: "soc-anth-specific",
    requiredCredits: 18,
    excludeCourseCodes: generalEducation2566Level100Codes,
  },
  {
    id: "soc-anth-free-electives",
    nameTh: "3. วิชาเลือกเสรี",
    nameEn: "3. Free electives",
    requiredCredits: 12,
    excludeCourseCodes: generalEducation2566Level100Codes,
  },
];

const sociologyAndAnthropologyRequirements: RequirementDefinition[] = [
  {
    id: "soc-anth-major-common",
    nameTh: "2.1.1 วิชาบังคับร่วม (24 หน่วยกิต)",
    nameEn: "2.1.1 Shared required courses (24 credits)",
    type: "courses",
    courseCodes: ["SO201", "SO216", "SO401", "AN201", "AN310", "SA110", "SA211", "SA419"],
    groupId: "soc-anth-major-common",
  },
  {
    id: "soc-anth-major-emphasis",
    nameTh: "2.1.2 วิชาบังคับเน้นหนัก (เลือก 1 แบบ · 12 หน่วยกิต)",
    nameEn: "2.1.2 Emphasis requirement (choose one route · 12 credits)",
    type: "courses",
    courseCodes: [
      "SO310", "SO312", "SO210", "SO240", "SO321", "SO331", "SO350",
      "AN241", "AN251", "AN311", "AN226", "AN322", "AN361", "AN420", "AN424",
      "AN242", "AN243", "AN321", "AN333", "AN345", "AN421", "AN443",
    ],
    requiredCourses: 4,
    groupId: "soc-anth-major-emphasis",
  },
  {
    id: "soc-anth-outside-faculty",
    nameTh: "2.1.4 ภาษาอังกฤษสำหรับสังคมวิทยาและมานุษยวิทยา (บังคับ)",
    nameEn: "2.1.4 Compulsory English for Sociologists and Anthropologists",
    type: "courses",
    courseCodes: ["EL281"],
    groupId: "soc-anth-outside-english",
  },
  {
    id: "soc-anth-outside-choice",
    nameTh: "2.1.4 วิชานอกคณะ (เลือก 2 วิชา)",
    nameEn: "2.1.4 Outside-faculty courses (choose 2)",
    type: "courses",
    courseCodes: ["PY200", "GE121", "EC210", "PO211", "JC200", "JC210"],
    requiredCourses: 2,
    groupId: "soc-anth-outside-choices",
  },
];

/**
 * The 2566 Sociology and Anthropology curriculum gives students three
 * mutually exclusive emphasis routes.  The PDF describes each route as two
 * (or three, for Anthropology) named required courses plus a smaller choice
 * group; representing those as nested groups prevents the report from
 * incorrectly treating any four courses as interchangeable.
 */
const sociologyAndAnthropologyFocusOptions: CurriculumFocus[] = [
  {
    id: "sociology-emphasis",
    nameTh: "แบบเน้นหนักสังคมวิทยา",
    nameEn: "Sociology emphasis",
    kind: "emphasis",
    descriptionTh: "วิชาบังคับ 2 วิชา และเลือกอีก 2 วิชาจาก 5 วิชา",
    descriptionEn: "Two required courses plus two choices from five courses",
    replaceRequirementGroupIds: ["soc-anth-major-emphasis"],
    requirements: [
      {
        id: "soc-anth-emphasis-sociology-core",
        nameTh: "แบบเน้นหนักสังคมวิทยา: วิชาบังคับ",
        nameEn: "Sociology emphasis: required courses",
        type: "courses",
        courseCodes: ["SO310", "SO312"],
        requiredCourses: 2,
        groupId: "soc-anth-emphasis-sociology-core",
      },
      {
        id: "soc-anth-emphasis-sociology-choice",
        nameTh: "แบบเน้นหนักสังคมวิทยา: เลือก 2 วิชา",
        nameEn: "Sociology emphasis: choose two courses",
        type: "courses",
        courseCodes: ["SO210", "SO240", "SO321", "SO331", "SO350"],
        requiredCourses: 2,
        groupId: "soc-anth-emphasis-sociology-choice",
      },
    ],
    requirementGroups: [
      {
        id: "soc-anth-major-emphasis",
        nameTh: "2.1.2 วิชาบังคับเน้นหนัก: แบบเน้นหนักสังคมวิทยา",
        nameEn: "2.1.2 Emphasis requirement: Sociology emphasis",
        parentId: "soc-anth-major",
        requiredCredits: 12,
        requiredCourses: 4,
        courseCodes: ["SO310", "SO312", "SO210", "SO240", "SO321", "SO331", "SO350"],
        matchPriority: 90,
      },
      {
        id: "soc-anth-emphasis-sociology-core",
        nameTh: "วิชาบังคับ (2 วิชา)",
        nameEn: "Required courses (2)",
        parentId: "soc-anth-major-emphasis",
        requiredCourses: 2,
        courseCodes: ["SO310", "SO312"],
        matchPriority: 150,
      },
      {
        id: "soc-anth-emphasis-sociology-choice",
        nameTh: "วิชาเลือก (เลือก 2 จาก 5 วิชา)",
        nameEn: "Choice courses (choose 2 of 5)",
        parentId: "soc-anth-major-emphasis",
        requiredCourses: 2,
        courseCodes: ["SO210", "SO240", "SO321", "SO331", "SO350"],
        matchPriority: 140,
      },
    ],
  },
  {
    id: "anthropology-emphasis",
    nameTh: "แบบเน้นหนักมานุษยวิทยา",
    nameEn: "Anthropology emphasis",
    kind: "emphasis",
    descriptionTh: "วิชาบังคับ 3 วิชา และเลือกอีก 1 วิชาจาก 5 วิชา",
    descriptionEn: "Three required courses plus one choice from five courses",
    replaceRequirementGroupIds: ["soc-anth-major-emphasis"],
    requirements: [
      {
        id: "soc-anth-emphasis-anthropology-core",
        nameTh: "แบบเน้นหนักมานุษยวิทยา: วิชาบังคับ",
        nameEn: "Anthropology emphasis: required courses",
        type: "courses",
        courseCodes: ["AN241", "AN251", "AN311"],
        requiredCourses: 3,
        groupId: "soc-anth-emphasis-anthropology-core",
      },
      {
        id: "soc-anth-emphasis-anthropology-choice",
        nameTh: "แบบเน้นหนักมานุษยวิทยา: เลือก 1 วิชา",
        nameEn: "Anthropology emphasis: choose one course",
        type: "courses",
        courseCodes: ["AN226", "AN322", "AN361", "AN420", "AN424"],
        requiredCourses: 1,
        groupId: "soc-anth-emphasis-anthropology-choice",
      },
    ],
    requirementGroups: [
      {
        id: "soc-anth-major-emphasis",
        nameTh: "2.1.2 วิชาบังคับเน้นหนัก: แบบเน้นหนักมานุษยวิทยา",
        nameEn: "2.1.2 Emphasis requirement: Anthropology emphasis",
        parentId: "soc-anth-major",
        requiredCredits: 12,
        requiredCourses: 4,
        courseCodes: ["AN241", "AN251", "AN311", "AN226", "AN322", "AN361", "AN420", "AN424"],
        matchPriority: 90,
      },
      {
        id: "soc-anth-emphasis-anthropology-core",
        nameTh: "วิชาบังคับ (3 วิชา)",
        nameEn: "Required courses (3)",
        parentId: "soc-anth-major-emphasis",
        requiredCourses: 3,
        courseCodes: ["AN241", "AN251", "AN311"],
        matchPriority: 150,
      },
      {
        id: "soc-anth-emphasis-anthropology-choice",
        nameTh: "วิชาเลือก (เลือก 1 จาก 5 วิชา)",
        nameEn: "Choice course (choose 1 of 5)",
        parentId: "soc-anth-major-emphasis",
        requiredCourses: 1,
        courseCodes: ["AN226", "AN322", "AN361", "AN420", "AN424"],
        matchPriority: 140,
      },
    ],
  },
  {
    id: "museum-cultural-heritage-emphasis",
    nameTh: "แบบเน้นหนักพิพิธภัณฑ์และมรดกวัฒนธรรม",
    nameEn: "Museum and Cultural Heritage Studies emphasis",
    kind: "emphasis",
    descriptionTh: "เลือก 2 วิชาจาก 3 วิชา, เลือก 1 วิชาจาก 3 วิชา และเลือก 1 วิชาจาก 7 วิชา",
    descriptionEn: "Choose two from three, one from three, and one from seven courses",
    replaceRequirementGroupIds: ["soc-anth-major-emphasis"],
    requirements: [
      {
        id: "soc-anth-emphasis-museum-foundation",
        nameTh: "พิพิธภัณฑ์และมรดกวัฒนธรรม: เลือก 2 จาก 3 วิชา",
        nameEn: "Museum and cultural heritage: choose 2 of 3",
        type: "courses",
        courseCodes: ["AN241", "AN242", "AN243"],
        requiredCourses: 2,
        groupId: "soc-anth-emphasis-museum-foundation",
      },
      {
        id: "soc-anth-emphasis-museum-methods",
        nameTh: "พิพิธภัณฑ์และมรดกวัฒนธรรม: เลือก 1 จาก 3 วิชา",
        nameEn: "Museum and cultural heritage: choose 1 of 3",
        type: "courses",
        courseCodes: ["SO310", "SO312", "AN311"],
        requiredCourses: 1,
        groupId: "soc-anth-emphasis-museum-methods",
      },
      {
        id: "soc-anth-emphasis-museum-practice",
        nameTh: "พิพิธภัณฑ์และมรดกวัฒนธรรม: เลือก 1 จาก 7 วิชา",
        nameEn: "Museum and cultural heritage: choose 1 of 7",
        type: "courses",
        courseCodes: ["AN226", "AN251", "AN321", "AN333", "AN345", "AN421", "AN443"],
        requiredCourses: 1,
        groupId: "soc-anth-emphasis-museum-practice",
      },
    ],
    requirementGroups: [
      {
        id: "soc-anth-major-emphasis",
        nameTh: "2.1.2 วิชาบังคับเน้นหนัก: แบบเน้นหนักพิพิธภัณฑ์และมรดกวัฒนธรรม",
        nameEn: "2.1.2 Emphasis requirement: Museum and Cultural Heritage Studies",
        parentId: "soc-anth-major",
        requiredCredits: 12,
        requiredCourses: 4,
        courseCodes: ["AN241", "AN242", "AN243", "SO310", "SO312", "AN311", "AN226", "AN251", "AN321", "AN333", "AN345", "AN421", "AN443"],
        matchPriority: 90,
      },
      {
        id: "soc-anth-emphasis-museum-foundation",
        nameTh: "เลือก 2 จาก 3 วิชา",
        nameEn: "Choose 2 of 3 courses",
        parentId: "soc-anth-major-emphasis",
        requiredCourses: 2,
        courseCodes: ["AN241", "AN242", "AN243"],
        matchPriority: 150,
      },
      {
        id: "soc-anth-emphasis-museum-methods",
        nameTh: "เลือก 1 จาก 3 วิชา",
        nameEn: "Choose 1 of 3 courses",
        parentId: "soc-anth-major-emphasis",
        requiredCourses: 1,
        courseCodes: ["SO310", "SO312", "AN311"],
        matchPriority: 140,
      },
      {
        id: "soc-anth-emphasis-museum-practice",
        nameTh: "เลือก 1 จาก 7 วิชา",
        nameEn: "Choose 1 of 7 courses",
        parentId: "soc-anth-major-emphasis",
        requiredCourses: 1,
        courseCodes: ["AN226", "AN251", "AN321", "AN333", "AN345", "AN421", "AN443"],
        matchPriority: 130,
      },
    ],
  },
];

const architecturePathways = (electiveCredits: number, minorCredits: number): CurriculumPathway[] => [
  {
    id: "elective-route",
    nameTh: "แผนวิชาเลือก",
    nameEn: "Elective route",
    totalCredits: electiveCredits,
  },
  {
    id: "minor-route",
    nameTh: "แผนวิชาโท",
    nameEn: "Minor route",
    totalCredits: minorCredits,
  },
];

const tepPathways: CurriculumPathway[] = [
  {
    id: "tep-chemical",
    nameTh: "TEP วิศวกรรมเคมี",
    nameEn: "TEP Chemical Engineering",
    totalCredits: 144,
    sourceDocument: "Engineering/TEP-Chemical-Engineering-Curriculum-2025.pdf",
    sourceNoteTh: "เอกสารนี้แสดงรายวิชาฝั่ง มธ.; ข้อกำหนดของมหาวิทยาลัยคู่สัญญาเผยแพร่แยกต่างหากและยังไม่รวมในรายการนี้",
    sourceNoteEn: "This source lists the TU-side courses; the partner university's requirements are published separately and are not included here.",
  },
  {
    id: "tep-civil",
    nameTh: "TEP วิศวกรรมโยธา",
    nameEn: "TEP Civil Engineering",
    totalCredits: 143,
    sourceDocument: "Engineering/TEP-Civil-Engineering-Curriculum-2023.pdf",
    sourceNoteTh: "เอกสารนี้แสดงรายวิชาฝั่ง มธ.; ข้อกำหนดของมหาวิทยาลัยคู่สัญญาเผยแพร่แยกต่างหากและยังไม่รวมในรายการนี้",
    sourceNoteEn: "This source lists the TU-side courses; the partner university's requirements are published separately and are not included here.",
  },
  {
    id: "tep-electrical",
    nameTh: "TEP วิศวกรรมไฟฟ้า",
    nameEn: "TEP Electrical Engineering",
    totalCredits: 146,
    sourceDocument: "Engineering/TEP-Electrical-Engineering-Curriculum-2025.pdf",
    sourceNoteTh: "เอกสารนี้แสดงรายวิชาฝั่ง มธ.; ข้อกำหนดของมหาวิทยาลัยคู่สัญญาเผยแพร่แยกต่างหากและยังไม่รวมในรายการนี้",
    sourceNoteEn: "This source lists the TU-side courses; the partner university's requirements are published separately and are not included here.",
  },
  {
    id: "tep-mechanical",
    nameTh: "TEP วิศวกรรมเครื่องกล",
    nameEn: "TEP Mechanical Engineering",
    totalCredits: 148,
    sourceDocument: "Engineering/TEP-Mechanical-Engineering-Curriculum-2023.pdf",
    sourceNoteTh: "เอกสารนี้แสดงรายวิชาฝั่ง มธ.; ข้อกำหนดของมหาวิทยาลัยคู่สัญญาเผยแพร่แยกต่างหากและยังไม่รวมในรายการนี้",
    sourceNoteEn: "This source lists the TU-side courses; the partner university's requirements are published separately and are not included here.",
  },
  {
    id: "tepe-chemical-management",
    nameTh: "TEPE วิศวกรรมเคมีและการจัดการ",
    nameEn: "TEPE Chemical Engineering and Management",
    totalCredits: 150,
    sourceDocument: "Engineering/TEPE-Chemical-Engineering-Management-2025.pdf",
  },
  {
    id: "tepe-civil-real-estate",
    nameTh: "TEPE วิศวกรรมโยธาและการพัฒนาอสังหาริมทรัพย์",
    nameEn: "TEPE Civil Engineering and Real Estate Development",
    totalCredits: 151,
    sourceDocument: "Engineering/TEPE-Civil-Real-Estate-Development-2023.pdf",
  },
  {
    id: "tepe-electrical-data",
    nameTh: "TEPE วิศวกรรมไฟฟ้าและวิศวกรรมข้อมูล",
    nameEn: "TEPE Electrical and Data Engineering",
    totalCredits: 150,
    sourceDocument: "Engineering/TEPE-Electrical-Data-Engineering-2023.pdf",
  },
  {
    id: "tepe-mechanical-industrial-management",
    nameTh: "TEPE วิศวกรรมเครื่องกลและการจัดการอุตสาหกรรม",
    nameEn: "TEPE Mechanical Engineering and Industrial Management",
    totalCredits: 150,
    sourceDocument: "Engineering/TEPE-Mechanical-Industrial-Management-Current-Official-Curriculum.pdf",
    sourceUrl: "https://www.tep.engr.tu.ac.th/curriculum/tepe/mechanical-engineering-and-industrial-management",
    sourceNoteTh: "ใช้PDFหลักสูตรปัจจุบันและใบกระจายโครงสร้างรุ่น66–70 ต้องตรวจการแก้ไขและเงื่อนไขรุ่นเข้า",
    sourceNoteEn: "Current official curriculum PDF and cohort66–70 structure form; confirm amendments and cohort applicability.",
  },
];

const tepOnlyPathways = tepPathways.filter((pathway) => pathway.id.startsWith("tep-"));

const siitCatalogDocument = "SIIT/SIIT-Undergraduate-Catalog-2026.pdf";
const siitAdmissionsUrl = "https://admissions.siit.tu.ac.th/undergraduate/";

const siitGeneralEngineeringPathways: CurriculumPathway[] = [
  {
    id: "siit-general-civil",
    nameTh: "วิศวกรรมโยธา",
    nameEn: "Civil Engineering",
    totalCredits: 141,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    majorHeadings: ["CE"],
  },
  {
    id: "siit-general-electrical",
    nameTh: "วิศวกรรมไฟฟ้า",
    nameEn: "Electrical Engineering",
    totalCredits: 138,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    majorHeadings: ["EE"],
  },
  {
    id: "siit-general-chemical",
    nameTh: "วิศวกรรมเคมี",
    nameEn: "Chemical Engineering",
    totalCredits: 136,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    majorHeadings: ["ChE"],
  },
  {
    id: "siit-general-mechanical",
    nameTh: "วิศวกรรมเครื่องกล",
    nameEn: "Mechanical Engineering",
    totalCredits: 139,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    majorHeadings: ["ME"],
  },
  {
    id: "siit-general-industrial-logistics",
    nameTh: "วิศวกรรมอุตสาหการและโลจิสติกส์อัจฉริยะ",
    nameEn: "Industrial Engineering and Smart Logistics",
    totalCredits: 138,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    majorHeadings: ["IE"],
  },
];

const siitComputerDigitalPathways: CurriculumPathway[] = [
  {
    id: "siit-computer-engineering",
    nameTh: "วิศวกรรมคอมพิวเตอร์",
    nameEn: "Computer Engineering",
    totalCredits: 136,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    majorHeadings: ["CPE"],
  },
  {
    id: "siit-digital-engineering",
    nameTh: "วิศวกรรมดิจิทัล",
    nameEn: "Digital Engineering",
    totalCredits: 136,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    majorHeadings: ["DE"],
  },
];

// These values are only attached when a verified local curriculum explicitly
// states the degree total. Programs without a reliable match remain catalog
// entries, rather than receiving a guessed 120-credit default.
const detailMatchers: DetailMatcher[] = [
  {
    facultyId: "engineering",
    includes: ["Thammasat English Program of Engineering (TEP/TEPE)"],
    curriculumYear: "current",
    sourceDocument: "Engineering/TEP-TEPE-curriculum-collection",
    sourceUrl: "https://tep.engr.tu.ac.th/current-students/curriculum",
    pathways: tepPathways,
  },
  {
    facultyId: "engineering",
    includes: ["Twinning Engineering Program"],
    curriculumYear: "current",
    sourceDocument: "Engineering/TEP-TEPE-curriculum-collection",
    sourceUrl: "https://tepadmission.engr.tu.ac.th/program",
    pathways: tepOnlyPathways,
  },
  {
    facultyId: "engineering",
    includes: ["หลักสูตรสองสถาบัน"],
    curriculumYear: "current",
    sourceDocument: "Engineering/TEP-TEPE-curriculum-collection",
    sourceUrl: "https://tep.engr.tu.ac.th/current-students/curriculum",
    pathways: tepPathways,
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมคอมพิวเตอร์"],
    excludes: ["ดิจิทัล"],
    curriculumYear: "2566",
    totalCredits: 146,
    sourceDocument: "Engineering/BEng-Computer-Engineering-2566-Faculty.pdf",
    requirements: computerEngineeringRequirements,
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมซอฟต์แวร์"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Engineering/BEng-Software-Engineering-2566.pdf",
    requirements: softwareEngineeringRequirements,
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมยานยนต์และระบบอัตโนมัติ"],
    curriculumYear: "2566",
    totalCredits: 140,
    sourceDocument: "Engineering/BEng-Automotive-Industrial-Automation-2566.pdf",
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมอุตสาหการ"],
    curriculumYear: "2566",
    totalCredits: 145,
    sourceDocument: "Engineering/BEng-Industrial-Engineering-2566-Faculty.pdf",
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมเคมี"],
    curriculumYear: "2566",
    totalCredits: 150,
    sourceDocument: "Engineering/BEng-Chemical-Engineering-2566-Faculty.pdf",
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมเครื่องกล"],
    curriculumYear: "2566",
    totalCredits: 142,
    sourceDocument: "Engineering/BEng-Mechanical-Engineering-2566-Faculty.pdf",
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมโยธา"],
    excludes: ["การบริหารการก่อสร้าง"],
    curriculumYear: "2566",
    totalCredits: 142,
    sourceDocument: "Engineering/BEng-Civil-Engineering-2566-Faculty.pdf",
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมไฟฟ้าและการจัดการอุตสาหกรรม"],
    curriculumYear: "2566",
    totalCredits: 152,
    sourceDocument: "Engineering/BEng-iPEN-Electrical-Industrial-Management-2566.pdf",
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมโยธาและการบริหารการก่อสร้าง"],
    curriculumYear: "2568",
    totalCredits: 147,
    sourceDocument: "Engineering/BEng-EBM-Civil-Construction-Management-2568.pdf",
  },
  {
    facultyId: "engineering",
    includes: ["วิศวกรรมไฟฟ้า"],
    curriculumYear: "2566",
    totalCredits: 148,
    sourceDocument: "Engineering/BEng-Electrical-Engineering-2566-Faculty.pdf",
  },
  {
    facultyId: "architecture",
    includes: ["Bachelor of Interior Architecture Program"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BIA-Interior-Architecture-2566.pdf",
    pathways: architecturePathways(138, 144),
  },
  {
    facultyId: "architecture",
    includes: ["สถาปัตยกรรมภายในบัณฑิต"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BIA-Interior-Architecture-2566.pdf",
    pathways: architecturePathways(138, 144),
  },
  {
    facultyId: "architecture",
    includes: ["Bachelor of Landscape Architecture Program"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BLA-Landscape-Architecture-2566.pdf",
    pathways: architecturePathways(138, 144),
  },
  {
    facultyId: "architecture",
    includes: ["ภูมิสถาปัตยกรรมศาสตรบัณฑิต"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BLA-Landscape-Architecture-2566.pdf",
    pathways: architecturePathways(138, 144),
  },
  {
    facultyId: "architecture",
    includes: ["Bachelor of Science Program in Architecture for Real Estate Development"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BRD-Architecture-Real-Estate-2566.pdf",
    pathways: architecturePathways(135, 141),
  },
  {
    facultyId: "architecture",
    includes: ["สถาปัตยกรรมเพื่อการพัฒนาอสังหาริมทรัพย์"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BRD-Architecture-Real-Estate-2566.pdf",
    pathways: architecturePathways(135, 141),
  },
  {
    facultyId: "architecture",
    includes: ["Bachelor of Science Program in Architecture"],
    excludes: ["Real Estate"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BSc-Architecture-2566.pdf",
    pathways: architecturePathways(146, 152),
  },
  {
    facultyId: "architecture",
    includes: ["สาขาวิชาสถาปัตยกรรม"],
    excludes: ["อสังหาริมทรัพย์"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BSc-Architecture-2566.pdf",
    pathways: architecturePathways(146, 152),
  },
  {
    facultyId: "architecture",
    includes: ["Bachelor of Urban Environmental Planning and Development Program"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BUP-Urban-Planning-2566.pdf",
    pathways: architecturePathways(136, 142),
  },
  {
    facultyId: "architecture",
    includes: ["การผังเมืองบัณฑิต"],
    curriculumYear: "2566",
    sourceDocument: "Architecture-and-Planning/BUP-Urban-Planning-2566.pdf",
    pathways: architecturePathways(136, 142),
  },
  {
    facultyId: "architecture",
    includes: ["Bachelor of Urban Design and Development Program"],
    curriculumYear: "2562",
    totalCredits: 134,
    sourceDocument: "Official-Web-Source-Pages/Registrar-UDDI-2562.html",
    sourceUrl: "https://web.reg.tu.ac.th/registrar/program_info_1.asp?f_cmd=2&levelid=12&programid=10018714&facultyid=16",
  },
  {
    facultyId: "architecture",
    includes: ["Design, Business and Technology Management"],
    curriculumYear: "2023",
    totalCredits: 120,
    sourceDocument: "Thammasat-Design-School/Design-Business-Technology-Management-2023.pdf",
  },
  {
    facultyId: "architecture",
    includes: ["การจัดการออกแบบธุรกิจและเทคโนโลยี"],
    curriculumYear: "2023",
    totalCredits: 120,
    sourceDocument: "Thammasat-Design-School/Design-Business-Technology-Management-2023.pdf",
  },
  {
    facultyId: "siit",
    includes: ["B.Sc. Business and Supply Chain Analytics"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 139,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["B.Eng. Civil Engineering"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 141,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["B.Eng. Chemical Engineering"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 136,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["B.Eng. Computer Engineering"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 136,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["B.Eng. Digital Engineering"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 136,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["B.Eng. Electrical Engineering"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 138,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["B.Eng. Industrial Engineering and Smart Logistics"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 138,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["B.Eng. Mechanical Engineering"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 139,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["การวิเคราะห์ธุรกิจและโซ่อุปทาน"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 139,
    sourceDocument: "SIIT/SIIT-Undergraduate-Catalog-2026.pdf",
    requirements: siitGeneralRequirements,
  },
  {
    facultyId: "siit",
    includes: ["วิศวกรรมดิจิทัล", "วิศวกรรมคอมพิวเตอร์"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    totalCredits: 136,
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    requirements: siitGeneralRequirements,
    pathways: siitComputerDigitalPathways,
  },
  {
    facultyId: "siit",
    includes: ["วิศวกรรมโยธา", "วิศวกรรมไฟฟ้า", "วิศวกรรมเครื่องกล", "วิศวกรรมเคมี", "วิศวกรรมอุตสาหการ"],
    curriculumYear: null,
    sourceNoteTh: "ใช้ข้อมูลจากคู่มือ SIIT ฉบับ 2026; ปีพิมพ์คู่มือไม่ใช่ปีหลักสูตร ต้องยืนยันปีหลักสูตรและรุ่นนักศึกษากับ SIIT",
    sourceNoteEn: "Course data comes from the 2026 SIIT catalog. Its publication year does not confirm the curriculum version; confirm the applicable curriculum and entry cohort with SIIT.",
    sourceDocument: siitCatalogDocument,
    sourceUrl: siitAdmissionsUrl,
    requirements: siitGeneralRequirements,
    pathways: siitGeneralEngineeringPathways,
  },
  {
    facultyId: "business",
    includes: ["ควบบัญชีบัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Thammasat-Business-School/Integrated-Accounting-Bachelor-Master-2566.pdf",
  },
  {
    facultyId: "business",
    includes: ["การจัดการธุกิจแบบบูรณาการ"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Thammasat-Business-School/Integrated-Management-Bachelor-Master-2566.pdf",
  },
  {
    facultyId: "business",
    includes: ["การจัดการธุรกิจแบบบูรณาการ"],
    excludes: ["นานาชาติ", "BBM"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Thammasat-Business-School/Integrated-Management-Bachelor-Master-2566.pdf",
  },
  {
    facultyId: "business",
    includes: ["BBM"],
    curriculumYear: "2569",
    totalCredits: 120,
    sourceDocument: "Thammasat-Business-School/BBM-International-2569-Official-Web-Curriculum.pdf",
    sourceUrl: "https://bbm.tbs.tu.ac.th/curriculum",
  },
  {
    facultyId: "business",
    includes: ["B.Acc. International"],
    curriculumYear: "2023",
    totalCredits: 135,
    sourceDocument: "Thammasat-Business-School/BAcc-International-Accounting-2023.pdf",
  },
  {
    facultyId: "business",
    includes: ["B.B.A. International"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Thammasat-Business-School/BBA-International-2566.pdf",
  },
  {
    facultyId: "business",
    includes: ["บริหารธุรกิจบัณฑิต", "หลักสูตรนานาชาติ"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Thammasat-Business-School/BBA-International-2566.pdf",
  },
  {
    facultyId: "business",
    includes: ["B.B.A. Thai"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Thammasat-Business-School/BBA-Thai-2566.pdf",
  },
  {
    facultyId: "business",
    includes: ["การบัญชีบัณฑิต"],
    curriculumYear: "2023",
    totalCredits: 135,
    sourceDocument: "Thammasat-Business-School/BAcc-International-Accounting-2023.pdf",
  },
  {
    facultyId: "business",
    includes: ["บัญชีบัณฑิต"],
    excludes: ["ควบ", "การบัญชีบัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Thammasat-Business-School/BAcc-Thai-2566.pdf",
  },
  {
    facultyId: "business",
    includes: ["บริหารธุรกิจบัณฑิต"],
    excludes: ["แบบบูรณาการ"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Thammasat-Business-School/BBA-Thai-2566.pdf",
  },
  {
    facultyId: "dentistry",
    includes: ["ทันตแพทยศาสตรบัณฑิต", "ทวิภาษา"],
    curriculumYear: "2564",
    totalCredits: 236,
    sourceDocument: "Dentistry/DDS-Bilingual-Course-Details-2568.pdf",
  },
  {
    facultyId: "dentistry",
    includes: ["ทันตแพทยศาสตรบัณฑิต"],
    excludes: ["ทวิภาษา"],
    curriculumYear: "2564",
    totalCredits: 234,
    sourceDocument: "Dentistry/DDS-Thai-Course-Specification-2568.pdf",
  },
  {
    facultyId: "law",
    includes: ["นิติศาสตรบัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 128,
    sourceDocument: "Law/LLB-Regular-2566.pdf",
  },
  {
    facultyId: "law",
    includes: ["กฎหมายธุรกิจ"],
    curriculumYear: "2566",
    totalCredits: 125,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Audit-10021373.html",
    sourceUrl: "https://web.reg.tu.ac.th/registrar/program_info_1.asp?f_cmd=2&facultyid=1&levelid=12&programid=10021373",
  },
  {
    facultyId: "economics",
    includes: ["เศรษฐศาสตรบัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 131,
    sourceDocument: "Economics/BEcon-Thai-2566.pdf",
  },
  {
    facultyId: "economics",
    includes: ["เศรษฐศาสตร์บัณฑิต"],
    curriculumYear: "2023",
    totalCredits: 131,
    sourceDocument: "Official-Web-Source-Pages/Economics-International-Curriculum-2023-Full.html",
    sourceUrl: "https://www.be.econ.tu.ac.th/b-e-curriculum-2023/",
  },
  {
    facultyId: "journalism",
    includes: ["วารสารศาสตรบัณฑิต"],
    excludes: ["สื่อศึกษา"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Journalism-and-Mass-Communication/BA-Journalism-2566.pdf",
    requirements: journalismRequirements,
  },
  {
    facultyId: "journalism",
    includes: ["สื่อศึกษา"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Journalism-and-Mass-Communication/BJM-Media-Studies-2566-Full-Curriculum.pdf",
    requirements: mediaStudiesRequirements,
  },
  {
    facultyId: "learning-sciences",
    includes: ["วิทยาการเรียนรู้"],
    curriculumYear: "2567",
    totalCredits: 129,
    sourceDocument: "Official-Web-Source-Pages/Registrar-LSED-Learning-Sciences-2567.html",
  },
  {
    facultyId: "learning-sciences",
    includes: ["ศักยภาพมนุษย์และสุขภาวะ"],
    curriculumYear: "2569",
    totalCredits: 126,
    sourceDocument: "Official-Web-Source-Pages/Registrar-LSED-Human-Potential-Wellbeing-2569.html",
  },
  {
    facultyId: "political-science",
    includes: ["รัฐศาสตรบัณฑิต วิชาเอกการระหว่างประเทศ"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Political-Science/BPolSci-Thai-2566.pdf",
    requirements: [
      ...politicalScienceCommonRequirements,
      {
        id: "political-science-international-major",
        nameTh: "วิชาเอกการระหว่างประเทศ",
        nameEn: "International Relations major",
        type: "courses",
        courseCodes: ["PO272", "PO280", "PO282", "PO320", "PO370", "PO480"],
      },
    ],
  },
  {
    facultyId: "political-science",
    includes: ["รัฐศาสตรบัณฑิต วิชาเอกการเมืองการปกครอง"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Political-Science/BPolSci-Thai-2566.pdf",
    requirements: [
      ...politicalScienceCommonRequirements,
      {
        id: "political-science-politics-major",
        nameTh: "วิชาเอกการเมืองการปกครอง",
        nameEn: "Politics and Government major",
        type: "courses",
        courseCodes: ["PO221", "PO222", "PO312", "PO320", "PO322", "PO412"],
      },
    ],
  },
  {
    facultyId: "political-science",
    includes: ["รัฐศาสตรบัณฑิต วิชาเอกบริหารรัฐกิจ"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Political-Science/BPolSci-Thai-2566.pdf",
    requirements: [
      ...politicalScienceCommonRequirements,
      {
        id: "political-science-public-administration-major",
        nameTh: "วิชาเอกบริหารรัฐกิจ",
        nameEn: "Public Administration major",
        type: "courses",
        courseCodes: ["PO242", "PO250", "PO251", "PO350", "PO360", "PO361"],
      },
    ],
  },
  {
    facultyId: "political-science",
    includes: ["การเมืองและการระหว่างประเทศ"],
    curriculumYear: "2568",
    totalCredits: 126,
    sourceDocument: "Political-Science/BIR-Politics-International-Relations-2568.pdf",
    requirements: birRequirements,
  },
  {
    facultyId: "sociology",
    includes: ["สังคมวิทยาและมานุษยวิทยาบัณฑิต"],
    excludes: ["การวิจัยทางสังคม"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Sociology-and-Anthropology/BA-Soc-Anth-2566-Curriculum.pdf",
    requirements: sociologyAndAnthropologyRequirements,
    requirementGroups: sociologyAndAnthropologyGroups,
    focusOptions: sociologyAndAnthropologyFocusOptions,
  },
  {
    facultyId: "sociology",
    includes: ["การวิจัยทางสังคม"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Sociology-and-Anthropology/BA-Soc-Res-2566-Structure.pdf",
  },
  {
    facultyId: "development-studies",
    includes: ["นวัตกรรมการพัฒนามนุษย์และสังคม"],
    curriculumYear: "2566",
    totalCredits: 126,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Audit-10021626.html",
    sourceUrl: "https://web.reg.tu.ac.th/registrar/program_info_1.asp?f_cmd=2&facultyid=30&levelid=12&programid=10021626",
  },
  {
    facultyId: "interdisciplinary",
    includes: ["ปรัชญาการเมืองและเศรษฐศาสตร์"],
    excludes: ["หลักสูตรนานาชาติ", "ท่าพระจันทร์"],
    curriculumYear: "2566",
    totalCredits: 126,
    sourceDocument: "Interdisciplinary-Studies/PPE-Lampang-Course-Book-2566.pdf",
  },
  {
    facultyId: "interdisciplinary",
    includes: ["ปรัชญาการเมืองและเศรษฐศาสตร์", "ท่าพระจันทร์"],
    excludes: ["หลักสูตรนานาชาติ"],
    curriculumYear: "2566",
    totalCredits: 126,
    sourceDocument: "Interdisciplinary-Studies/PPE-Tha-Prachan-Full-Curriculum-2566.pdf",
    sourceUrl: "https://cis.tu.ac.th/uploads/ci/ppe-thaprachan/couse/%2066%20ppe.pdf",
  },
  {
    facultyId: "interdisciplinary",
    includes: ["ปรัชญาการเมืองและเศรษฐศาสตร์", "หลักสูตรนานาชาติ"],
    curriculumYear: "2566",
    totalCredits: 126,
    sourceDocument: "Interdisciplinary-Studies/PPE-International-Curriculum.pdf",
  },
  {
    facultyId: "interdisciplinary",
    includes: ["สหวิทยาการ", "ศูนย์รังสิต"],
    curriculumYear: "2567",
    totalCredits: 120,
    sourceDocument: "Interdisciplinary-Studies/BA-Interdisciplinary-Studies-Rangsit-2567.pdf",
  },
  {
    facultyId: "interdisciplinary",
    includes: ["สหวิทยาการ", "ศูนย์ลำปาง"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Interdisciplinary-Studies/SI-Lampang-Course-Plan-2023.pdf",
  },
  {
    facultyId: "interdisciplinary",
    includes: ["การจัดการเพื่อความยั่งยืน"],
    curriculumYear: "2569",
    totalCredits: 126,
    sourceDocument: "Interdisciplinary-Studies/SUMA-Curriculum-2569.pdf",
  },
  {
    facultyId: "interdisciplinary",
    includes: ["วิทยาศาสตร์และนวัตกรรมข้อมูล"],
    curriculumYear: "2566",
    totalCredits: 130,
    sourceDocument: "Interdisciplinary-Studies/DSI-Data-Science-Innovation-2566.pdf",
  },
  {
    facultyId: "medicine",
    includes: ["แพทยศาสตรบัณฑิต (หลักสูตรภาษาอังกฤษ)"],
    curriculumYear: "2568",
    totalCredits: 244,
    sourceDocument: "Medicine/Doctor-of-Medicine-English-2568.pdf",
  },
  {
    facultyId: "medicine",
    includes: ["แพทยศาสตรบัณฑิต"],
    excludes: ["ภาษาอังกฤษ"],
    curriculumYear: "2568",
    totalCredits: 244,
    sourceDocument: "Medicine/Doctor-of-Medicine-2568.pdf",
  },
  {
    facultyId: "medicine",
    includes: ["การแพทย์แผนไทยประยุกต์บัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 148,
    sourceDocument: "Medicine/Applied-Thai-Traditional-Medicine-2566-Current.pdf",
  },
  {
    facultyId: "nursing",
    includes: ["พยาบาลศาสตรบัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 131,
    sourceDocument: "Official-Web-Source-Pages/Nursing-Bachelor-Current.html",
    requirements: nursingRequirements,
  },
  {
    facultyId: "pharmacy",
    includes: ["เภสัชศาสตรบัณฑิต"],
    curriculumYear: "2563",
    totalCredits: 225,
    sourceDocument: "Pharmacy/Doctor-of-Pharmacy-2563.pdf",
  },
  {
    facultyId: "allied-health",
    includes: ["วิทยาศาสตร์การกีฬาและการออกกำลังกาย"],
    curriculumYear: "2566",
    totalCredits: 128,
    sourceDocument: "Allied-Health/BSc-Sports-Science-Exercise-2566.pdf",
  },
  {
    facultyId: "allied-health",
    includes: ["การจัดการการกีฬา"],
    curriculumYear: "2567",
    totalCredits: 121,
    sourceDocument: "Allied-Health/BSc-Sports-Management-2567.pdf",
  },
  {
    facultyId: "allied-health",
    includes: ["การฝึกสอนกีฬา"],
    curriculumYear: "2567",
    totalCredits: 120,
    sourceDocument: "Allied-Health/BSc-Sports-Coaching-2567.pdf",
  },
  {
    facultyId: "allied-health",
    includes: ["กายภาพบำบัด"],
    curriculumYear: "2569",
    totalCredits: 132,
    sourceDocument: "Allied-Health/BSc-Physical-Therapy-2569.pdf",
  },
  {
    facultyId: "allied-health",
    includes: ["รังสีเทคนิค"],
    curriculumYear: "2565",
    totalCredits: 141,
    sourceDocument: "Allied-Health/BSc-Radiological-Technology-2565.pdf",
  },
  {
    facultyId: "allied-health",
    includes: ["เทคนิคการแพทยบัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 141,
    sourceDocument: "Allied-Health/BSc-Medical-Technology-Current.pdf",
  },
  {
    facultyId: "cicm",
    includes: ["ทัศนมาตรศาสตรบัณฑิต"],
    curriculumYear: "current",
    totalCredits: 203,
    sourceDocument: "CICM/Doctor-of-Optometry-Curriculum.pdf",
  },
  {
    facultyId: "cicm",
    includes: ["การแพทย์แผนจีนบัณฑิต"],
    curriculumYear: "2566",
    totalCredits: 244,
    sourceDocument: "CICM/Traditional-Chinese-Medicine-2566-Curriculum.pdf",
  },
  {
    facultyId: "cicm",
    includes: ["เทคโนโลยีหัวใจและทรวงอก"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "CICM/BSc-Cardiothoracic-Technology-Curriculum-2566-Full.pdf",
    sourceUrl: "https://cicm.tu.ac.th/education/cardiovascular-and-thoracic-technology/",
  },
  {
    facultyId: "cicm",
    includes: ["วิทยาศาสตร์การแพทย์"],
    curriculumYear: "2567",
    totalCredits: 254,
    sourceDocument: "CICM/MD-International-Current-Full-Curriculum.pdf",
    sourceUrl: "https://cicm.tu.ac.th/education/doctor-of-medicine-ip/",
  },
  {
    facultyId: "innovation",
    includes: ["นวัตกรรม และการแปรรูปทางดิจิทัล"],
    excludes: ["หลักสูตรนานาชาติ"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Innovation-10021407.html",
    sourceUrl: "https://web.reg.tu.ac.th/registrar/program_info_1.asp?f_cmd=2&facultyid=23&levelid=12&programid=10021407",
  },
  {
    facultyId: "innovation",
    includes: ["นวัตกรรม และการแปรรูปทางดิจิทัล", "หลักสูตรนานาชาติ"],
    curriculumYear: "2570",
    totalCredits: 120,
    sourceDocument: "College-of-Innovation/BSc-Digital-Transformation-Innovation-International-2570.pdf",
    sourceUrl: "https://www.citu.tu.ac.th/course-details-dxi/",
  },
  {
    facultyId: "innovation",
    includes: ["นวัตกรรมการบริการ"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Innovation-10021408.html",
    sourceUrl: "https://web.reg.tu.ac.th/registrar/program_info_1.asp?f_cmd=2&facultyid=23&levelid=12&programid=10021408",
    requirements: bsiRequirements,
  },
  {
    facultyId: "innovation",
    includes: ["การจัดการมรดกวัฒนธรรมและอุตสาหกรรมสร้างสรรค์"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Innovation-10021406.html",
    sourceUrl: "https://web.reg.tu.ac.th/registrar/program_info_1.asp?f_cmd=2&facultyid=23&levelid=12&programid=10021406",
  },
  {
    facultyId: "pbic",
    includes: ["จีนศึกษา"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Audit-10021508.html",
    sourceUrl: "https://web.reg.tu.ac.th/registrar/program_info_1.asp?f_cmd=2&facultyid=27&levelid=12&programid=10021508",
    requirements: pbicChineseRequirements,
  },
  {
    facultyId: "pbic",
    includes: ["ไทยศึกษา"],
    curriculumYear: "2023",
    totalCredits: 129,
    sourceDocument: "PBIC/Curriculum-2023-Thai-Studies-Program.pdf",
  },
  {
    facultyId: "global-studies",
    includes: ["ความยั่งยืนโลกและการประกอบการสังคม"],
    curriculumYear: "2023",
    totalCredits: 129,
    sourceDocument: "School-of-Global-Studies/BA-Global-Studies-Social-Entrepreneurship-2023.pdf",
    requirements: globalStudiesRequirements,
  },
  {
    facultyId: "social-administration",
    includes: ["สังคมสงเคราะห์ศาสตรบัณฑิต"],
    curriculumYear: "2568",
    totalCredits: 132,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Social-Work-2568.html",
  },
  {
    facultyId: "social-administration",
    includes: ["นโยบายสังคมและการพัฒนา"],
    excludes: ["หลักสูตรนานาชาติ"],
    curriculumYear: "2568",
    totalCredits: 126,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Social-Policy-Development-2568.html",
  },
  {
    facultyId: "social-administration",
    includes: ["นโยบายสังคมและการพัฒนา", "หลักสูตรนานาชาติ"],
    curriculumYear: "2566",
    totalCredits: 132,
    sourceDocument: "Social-Administration/BA-Social-Policy-Development-International-2566-Full.pdf",
    sourceUrl: "https://spdtu.com/about-us-2/",
  },
  {
    facultyId: "public-health",
    includes: ["การสร้างเสริมสุขภาพเชิงนวัตกรรม"],
    curriculumYear: "2566",
    totalCredits: 132,
    sourceDocument: "Public-Health/BSc-Innovative-Health-Promotion-2566-Full.pdf",
  },
  {
    facultyId: "public-health",
    includes: ["อนามัยชุมชน", "ศูนย์ลำปาง"],
    curriculumYear: "2566",
    totalCredits: 144,
    sourceDocument: "Public-Health/BSc-Community-Health-2566-Full.pdf",
  },
  {
    facultyId: "public-health",
    includes: ["อนามัยสิ่งแวดล้อม"],
    curriculumYear: "2566",
    totalCredits: 144,
    sourceDocument: "Public-Health/BSc-Environmental-Health-2566-Full.pdf",
  },
  {
    facultyId: "public-health",
    includes: ["อาชีวอนามัยและความปลอดภัย", "ศูนย์ลำปาง"],
    curriculumYear: "2566",
    totalCredits: 144,
    sourceDocument: "Public-Health/BSc-Occupational-Health-Safety-2566-Full.pdf",
  },
  {
    facultyId: "public-health",
    includes: ["อาชีวอนามัยและความปลอดภัย"],
    excludes: ["ศูนย์ลำปาง"],
    curriculumYear: "2566",
    totalCredits: 144,
    sourceDocument: "Public-Health/BSc-Occupational-Health-Safety-2566-Full.pdf",
  },
  {
    facultyId: "fine-arts",
    includes: ["การบริหารจัดการศิลปะ"],
    curriculumYear: "current",
    totalCredits: 126,
    sourceDocument: "Fine-Arts/Arts-Administration-Curriculum.pdf",
    requirements: artsAdministrationRequirements,
  },
  {
    facultyId: "fine-arts",
    includes: ["การละคอน"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Fine-Arts/Theatre-2566-Current-Curriculum.pdf",
    requirements: theatreRequirements,
  },
  {
    facultyId: "fine-arts",
    includes: ["ศิลปะการออกแบบพัสตราภรณ์"],
    curriculumYear: "2566",
    totalCredits: 127,
    sourceDocument: "Fine-Arts/Textile-and-Fashion-Design-Curriculum.pdf",
  },
  {
    facultyId: "fine-arts",
    includes: ["ออกแบบหัตถอุตสาหกรรมสร้างสรรค์"],
    curriculumYear: "2569",
    totalCredits: 123,
    sourceDocument: "Fine-Arts/Creative-Industrial-Crafts-Design-Curriculum.pdf",
  },
  {
    facultyId: "science",
    includes: ["วิทยาการประกันภัย"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Science-and-Technology/BSc-Actuarial-Science-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["คณิตศาสตร์ประยุกต์"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Science-and-Technology/BSc-Applied-Mathematics-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["สาขาวิชาคณิตศาสตร์ (โครงการพิเศษ)"],
    excludes: ["การจัดการ"],
    curriculumYear: "2566",
    totalCredits: 121,
    sourceDocument: "Science-and-Technology/BSc-Mathematics-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["สาขาวิชาคณิตศาสตร์"],
    excludes: ["โครงการพิเศษ"],
    curriculumYear: "2566",
    totalCredits: 123,
    sourceDocument: "Science-and-Technology/BSc-Mathematics-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["คณิตศาสตร์การจัดการ"],
    curriculumYear: "2566",
    totalCredits: 121,
    sourceDocument: "Science-and-Technology/BSc-Management-Mathematics-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["เทคโนโลยีชีวภาพ"],
    curriculumYear: "2566",
    totalCredits: 134,
    sourceDocument: "Science-and-Technology/BSc-Biotechnology-2566-Faculty.pdf",
  },
  {
    facultyId: "science",
    includes: ["วิทยาการคอมพิวเตอร์"],
    excludes: ["โครงการพิเศษ"],
    curriculumYear: "2566",
    totalCredits: 123,
    sourceDocument: "Science-and-Technology/BSc-Computer-Science-CIS-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["วิทยาการคอมพิวเตอร์", "โครงการพิเศษ"],
    curriculumYear: "2566",
    totalCredits: 123,
    sourceDocument: "Science-and-Technology/BSc-Computer-Science-CIS-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["วัสดุศาสตร์"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Science-and-Technology/BSc-Materials-Science-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["สาขาวิชาเคมี"],
    curriculumYear: "2566",
    totalCredits: 131,
    sourceDocument: "Science-and-Technology/BSc-Chemistry-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["สถิติ"],
    excludes: ["โครงการพิเศษ"],
    curriculumYear: "2566",
    totalCredits: 124,
    sourceDocument: "Science-and-Technology/BSc-Statistics-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["สถิติ", "โครงการพิเศษ"],
    curriculumYear: "2566",
    totalCredits: 124,
    sourceDocument: "Science-and-Technology/BSc-Statistics-2566.pdf",
  },
  {
    facultyId: "science",
    includes: ["คอมพิวเตอร์เครือข่ายและความปลอดภัยทางไซเบอร์"],
    curriculumYear: "2568",
    totalCredits: 126,
    sourceDocument: "Science-and-Technology/BSc-Computer-Networks-and-Cybersecurity-2568.pdf",
  },
  {
    facultyId: "science",
    includes: ["วิทยาศาสตร์และเทคโนโลยีการอาหาร"],
    curriculumYear: "2566",
    totalCredits: 136,
    sourceDocument: "Science-and-Technology/BSc-Food-Science-Technology-2566.pdf",
    sourceUrl: "https://sci.tu.ac.th/food-science-and-technology/",
    requirementGroups: [
      { id: "food-tech-general-education", nameTh: "วิชาศึกษาทั่วไป", nameEn: "General education", requiredCredits: 30 },
      { id: "food-tech-specialized", nameTh: "วิชาเฉพาะ", nameEn: "Specialized courses", requiredCredits: 100 },
      { id: "food-tech-free-electives", nameTh: "วิชาเลือกเสรี", nameEn: "Free electives", requiredCredits: 6 },
    ],
  },
  {
    facultyId: "science",
    includes: ["พัฒนาผลิตภัณฑ์และนวัตกรรมทางอาหาร"],
    curriculumYear: "2568",
    totalCredits: 128,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Food-Science-Innovation-2568.html",
  },
  {
    facultyId: "science",
    includes: ["สาขาวิชาฟิสิกส์"],
    excludes: ["อิเล็กทรอนิกส์"],
    curriculumYear: "2566",
    totalCredits: 124,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Physics-2566.html",
  },
  {
    facultyId: "science",
    includes: ["ฟิสิกส์อิเล็กทรอนิกส์"],
    curriculumYear: "2566",
    totalCredits: 122,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Electronics-Physics-2566.html",
  },
  {
    facultyId: "science",
    includes: ["วิทยาศาสตร์สิ่งแวดล้อม"],
    curriculumYear: "2566",
    totalCredits: 133,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Environmental-Science-2566.html",
  },
  {
    facultyId: "science",
    includes: ["วิทยาศาสตร์และเทคโนโลยีสิ่งทอ"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Textile-Science-Technology-2566.html",
  },
  {
    facultyId: "science",
    includes: ["เทคโนโลยีการเกษตร"],
    curriculumYear: "2566",
    totalCredits: 136,
    sourceDocument: "Science-and-Technology/BSc-Agricultural-Technology-2566-Full-Curriculum.pdf",
    sourceUrl: "https://agri.sci.tu.ac.th/all-undergrad-th/",
  },
  {
    facultyId: "science",
    includes: ["เทคโนโลยีพลังงานชีวภาพและการแปรรูปเคมีชีวภาพ"],
    curriculumYear: "2566",
    totalCredits: 123,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Bioenergy-2566.html",
  },
  {
    facultyId: "science",
    includes: ["เทคโนโลยีวิศวกรรมเพื่อการพัฒนายั่งยืน"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Sustainable-Development-Technology-2566.html",
  },
  {
    facultyId: "science",
    includes: ["เทคโนโลยีและนวัตกรรมดิจิทัล"],
    curriculumYear: "2566",
    totalCredits: 120,
    sourceDocument: "Official-Web-Source-Pages/Registrar-Science-Digital-Technology-Innovation.html",
  },
  {
    facultyId: "liberal-arts",
    includes: ["จิตวิทยา"],
    curriculumYear: "2566",
    totalCredits: 139,
    sourceDocument: "Liberal-Arts/BSc-Psychology-2021-Current.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภูมิศาสตร์และภูมิสารสนเทศ"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BSc-Geography-Geoinformatics-2021-Current.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["บรรณารักษศาสตร์และสารสนเทศศาสตร์"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ประวัติศาสตร์"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ปรัชญา"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษาศาสตร์"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษาญี่ปุ่น"],
    excludes: ["เชิงธุรกิจ"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษาฝรั่งเศส"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษารัสเซีย"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษาเยอรมัน"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษาและวรรณคดีอังกฤษ"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษาและวัฒนธรรมจีน"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["สเปนและลาตินอเมริกันศึกษา"],
    curriculumYear: "2566",
    totalCredits: 138,
    sourceDocument: "Liberal-Arts/BA-Liberal-Arts-Core-2021-11-Majors.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["สาขาวิชาภาษาอังกฤษ"],
    excludes: ["เชิงธุรกิจ"],
    curriculumYear: "2566",
    totalCredits: 132,
    sourceDocument: "Liberal-Arts/BA-English-2021-Current.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["การสื่อสารเชิงธุรกิจ", "Woosong University"],
    curriculumYear: "2570",
    totalCredits: 146,
    sourceDocument: "Liberal-Arts/BA-Business-Communication-SIP-Current.pdf",
    sourceUrl: "https://arts.tu.ac.th/sip",
  },
  {
    facultyId: "liberal-arts",
    includes: ["การสื่อสารเชิงธุรกิจ"],
    curriculumYear: "2566",
    totalCredits: 132,
    sourceDocument: "Liberal-Arts/BA-Business-Communication-2021-Current.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["การแปลและล่ามในยุคดิจิทัล"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Liberal-Arts/BA-Translation-Interpretation-Digital-Age-2021-Current.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["นานาชาติศึกษาและการสื่อสารระดับสากล"],
    curriculumYear: "2570",
    totalCredits: 125,
    sourceDocument: "Liberal-Arts/IGC-Curriculum-SIP-2026-10.pdf",
    sourceUrl: "https://sip.arts.tu.ac.th/wp-content/uploads/2026/10/IGC-Curriculum.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["ภาษาไทย"],
    curriculumYear: "2566",
    totalCredits: 135,
    sourceDocument: "Liberal-Arts/BA-Thai-2021-Current.pdf",
  },
  {
    facultyId: "liberal-arts",
    includes: ["อาณาบริเวณศึกษา"],
    curriculumYear: "2566",
    totalCredits: 129,
    sourceDocument: "Liberal-Arts/BA-Area-Studies-2567-Current.pdf",
  },
];

const catalog = catalogJson as Catalog;
const sourceStructures = sourceStructureJson as SourceStructureCatalog;
const sourceCourses = courseCatalogJson as SourceCourseCatalog;

type ProgramCourseTypeRule = {
  category: Exclude<CurriculumCourseCategory, "listed">;
  courseCodes?: string[];
  codePrefix?: string;
  finalDigitRange?: [number, number];
  excludeCourseCodes?: string[];
};

function courseMatchesTypeRule(course: CurriculumCourse, rule: ProgramCourseTypeRule) {
  const code = course.code ? normalizeCourseCode(course.code) : "";
  if (!code) return false;
  if (rule.excludeCourseCodes?.some((candidate) => normalizeCourseCode(candidate) === code)) return false;
  if (rule.courseCodes?.length && !rule.courseCodes.some((candidate) => normalizeCourseCode(candidate) === code)) return false;
  if (rule.codePrefix && !code.startsWith(normalizeCourseCode(rule.codePrefix))) return false;
  if (rule.finalDigitRange) {
    const finalDigit = Number(code.match(/(\d)(?:[A-Z])?$/)?.[1]);
    if (!Number.isFinite(finalDigit) || finalDigit < rule.finalDigitRange[0] || finalDigit > rule.finalDigitRange[1]) return false;
  }
  return Boolean(rule.courseCodes?.length || rule.codePrefix);
}

const typeCodes = (
  category: ProgramCourseTypeRule["category"],
  ...courseCodes: string[]
): ProgramCourseTypeRule => ({ category, courseCodes });

const typeCodeRange = (
  codePrefix: string,
  category: ProgramCourseTypeRule["category"],
  finalDigitRange: [number, number],
): ProgramCourseTypeRule => ({ category, codePrefix, finalDigitRange });

function courseListForSource(reference: {
  sourceDocument: string;
  sourceDocuments?: string[];
  majorHeadings?: string[];
  courseCodes?: string[];
  excludeCourseCodes?: string[];
  excludeCourseRows?: { code: string; page?: number; pageRange?: [number, number] }[];
  excludeCourseGroupLabels?: string[];
  excludeMajorHeadings?: string[];
  additionalCourses?: SourceCourseAddition[];
  courseTypeRules?: ProgramCourseTypeRule[];
  courseGroupOverrides?: Record<string, { groupTh?: string | null; groupEn?: string | null }>;
} | undefined) {
  if (!reference) return undefined;
  const documents = reference.sourceDocuments ?? [reference.sourceDocument];
  const sources = documents
    .map((sourceDocument) => sourceCourses.documents[sourceDocument])
    .filter((source): source is CurriculumCourseList => Boolean(source));
  if (!sources.length) return undefined;
  const headings = reference.majorHeadings ? new Set(reference.majorHeadings) : null;
  const includedCourseCodes = new Set((reference.courseCodes ?? []).map(normalizeCourseCode));
  // Some shared PDFs expose a common course only beneath one program's heading.
  // Preserve reviewed shared codes, then relabel them for the selected program.
  const preservedCourseCodes = new Set(Object.keys(reference.courseGroupOverrides ?? {}).map(normalizeCourseCode));
  const excludedCourseCodes = new Set((reference.excludeCourseCodes ?? []).map(normalizeCourseCode));
  const excludedCourseRows = (reference.excludeCourseRows ?? []).map((row) => ({
    ...row,
    code: normalizeCourseCode(row.code),
  }));
  const additionalCourseCodes = new Set((reference.additionalCourses ?? []).map((course) => normalizeCourseCode(course.code)));
  const excludedCourseGroupLabels = (reference.excludeCourseGroupLabels ?? [])
    .map((label) => label.toLocaleLowerCase());
  const excludedMajorHeadings = new Set((reference.excludeMajorHeadings ?? []).map((heading) => heading.toLocaleLowerCase()));
  const rowsByIdentity = new Map<string, { sourceDocument: string; course: CurriculumCourse }[]>();
  sources.forEach((source) => {
    source.courses
      .filter((course) => {
        const code = course.code ? normalizeCourseCode(course.code) : "";
        if (code && additionalCourseCodes.has(code)) return false;
        if (code && excludedCourseCodes.has(code)) return false;
        if (code && excludedCourseRows.some((row) => row.code === code && (
          (row.page !== undefined && row.page === course.page)
          || (row.pageRange !== undefined && course.page !== undefined
            && course.page >= row.pageRange[0] && course.page <= row.pageRange[1])
        ))) return false;
        if (course.majorHeading && excludedMajorHeadings.has(course.majorHeading.toLocaleLowerCase())) return false;
        const groupLabel = `${course.groupTh ?? ""} ${course.groupEn ?? ""}`.toLocaleLowerCase();
        if (excludedCourseGroupLabels.some((label) => groupLabel.includes(label))
          && !(code && preservedCourseCodes.has(code))) return false;
        const matchedMajorCourseRule = reference.courseTypeRules?.some((rule) => courseMatchesTypeRule(course, rule)) ?? false;
        return !headings || !course.majorHeading || headings.has(course.majorHeading)
          || Boolean(code && includedCourseCodes.has(code)) || matchedMajorCourseRule;
      })
      .forEach((sourceCourse) => {
        const code = sourceCourse.code ? normalizeCourseCode(sourceCourse.code) : "";
        const groupOverride = reference.courseGroupOverrides?.[code];
        const groupedCourse = { ...sourceCourse, sourceDocument: sourceCourse.sourceDocument ?? source.sourceDocument, ...groupOverride };
        const typeRule = reference.courseTypeRules?.find((rule) => courseMatchesTypeRule(groupedCourse, rule));
        const course = typeRule
          ? { ...groupedCourse, category: typeRule.category, typeMapping: "faculty-major-source" as const }
          : groupedCourse;
        const identity = JSON.stringify([
          course.code,
          course.nameTh,
          course.nameEn,
          course.credits,
          course.category,
          course.groupTh,
          course.groupEn,
        ]);
        const matching = rowsByIdentity.get(identity) ?? [];
        matching.push({ sourceDocument: source.sourceDocument, course });
        rowsByIdentity.set(identity, matching);
      });
  });
  const courses: CurriculumCourse[] = [];
  rowsByIdentity.forEach((rows) => {
    const representedDocuments = new Set(rows.map((row) => row.sourceDocument));
    if (documents.length > 1 && representedDocuments.size === documents.length) {
      courses.push({ ...rows[0].course, majorHeading: null });
      return;
    }
    rows.forEach((row) => courses.push(row.course));
  });
  courses.push(...(reference.additionalCourses ?? []).map((course) => ({
    ...course,
    sourceDocument: course.sourceDocument ?? reference.sourceDocument,
    majorHeading: null,
    typeMapping: "faculty-major-source" as const,
  })));
  return {
    ...sources[0],
    sourceDocument: reference.sourceDocument,
    courses,
  };
}

// Several Science programs share a curriculum PDF while publishing different
// required and elective courses for their regular and special programs. Keep
// those source rows attached only to the program that lists them.
const programCourseListOverrides: Record<string, {
  excludeCourseCodes?: string[];
  excludeCourseRows?: { code: string; page?: number; pageRange?: [number, number] }[];
  excludeCourseGroupLabels?: string[];
  excludeMajorHeadings?: string[];
  additionalCourses?: SourceCourseAddition[];
  courseTypeRules?: ProgramCourseTypeRule[];
  courseGroupOverrides?: Record<string, { groupTh?: string | null; groupEn?: string | null }>;
}> = {
  "business-06b35a75eea2": { excludeMajorHeadings: ["การบัญชี"] },
  "business-f78c3d202bbe": { excludeMajorHeadings: ["การบัญชี"] },
  // Reviewed includeCourseCodes separates the two CS majors while retaining
  // CS361/CS223/CS372 where the own curriculum names them as free options.
  "science-d8882ff5dcad": {
    excludeCourseCodes: ["EL202", "ST271", "ST371", "ST481", "ST276", "ST378"],
    courseGroupOverrides: Object.fromEntries(["ST422", "ST431"].map((code) => [code, {
      groupTh: "วิชาเอกสถิติศาสตร์ (สำหรับนักศึกษาโครงการภาคปกติ)",
      groupEn: "Major courses",
    }])),
  },
  // The shared PDF prints Data Analytics minor options under the regular heading.
  // Keep those rows here; the reviewed includeCourseCodes scopes each degree.
  "science-b54a1bd8bfa1": {
    courseGroupOverrides: {
      ...Object.fromEntries(["AM101", "AM102", "MA131", "CS104", "EL395", "ST190", "ST211", "ST212", "ST221", "ST321", "ST322", "ST332", "ST376"].map((code) => [code, {
        groupTh: "วิชาเอกวิทยาการวิเคราะห์ข้อมูล (สำหรับนักศึกษาโครงการภาคพิเศษ)",
        groupEn: "Major courses",
      }])),
      ST351: {
        groupTh: "วิชาเอกเลือก (สำหรับนักศึกษาโครงการภาคพิเศษ)",
        groupEn: "Major elective courses",
      },
    },
    excludeCourseCodes: ["CS103"],
  },
};

for (const programId of new Set([
  ...Object.keys(COURSE_TYPE_ADDITIONS_BY_PROGRAM),
  ...Object.keys(COURSE_TYPE_RULES_BY_PROGRAM),
  ...Object.keys(COURSE_TYPE_EXCLUSIONS_BY_PROGRAM),
  ...Object.keys(COURSE_TYPE_ROW_EXCLUSIONS_BY_PROGRAM),
])) {
  const courseTypeRules = COURSE_TYPE_RULES_BY_PROGRAM[programId];
  const additionalCourses = COURSE_TYPE_ADDITIONS_BY_PROGRAM[programId];
  const excludeCourseRows = COURSE_TYPE_ROW_EXCLUSIONS_BY_PROGRAM[programId];
  programCourseListOverrides[programId] = {
    ...programCourseListOverrides[programId],
    ...(additionalCourses ? { additionalCourses } : {}),
    ...(courseTypeRules ? { courseTypeRules } : {}),
    ...(excludeCourseRows ? {
      excludeCourseRows: [
        ...(programCourseListOverrides[programId]?.excludeCourseRows ?? []),
        ...excludeCourseRows,
      ],
    } : {}),
    excludeCourseCodes: [
      ...(programCourseListOverrides[programId]?.excludeCourseCodes ?? []),
      ...(COURSE_TYPE_EXCLUSIONS_BY_PROGRAM[programId] ?? []),
    ],
  };
}

function sourceCourseRequirements(
  courseList: CurriculumCourseList | undefined,
  manualRequirements: RequirementDefinition[],
  groups: RequirementGroupDefinition[],
): RequirementDefinition[] {
  if (!courseList || courseList.sourceKind === "course-offering") return [];

  const alreadyCovered = (code: string) => manualRequirements.some((requirement) =>
    (requirement.courseCodes ?? []).some((requiredCode) => normalizeCourseCode(requiredCode) === code)
      || (requirement.coursePrefixes ?? []).some((prefix) => code.startsWith(normalizeCourseCode(prefix))),
  );
  const normalizeLabel = (value: string) => value.trim().replace(/^\d+(?:\.\d+)*\s*/, "").toLocaleLowerCase();
  const byGroup = new Map<string, { nameTh: string; nameEn: string; groupId?: string; codes: Set<string> }>();

  for (const course of courseList.courses) {
    if (course.category !== "required" || !course.code) continue;
    const code = normalizeCourseCode(course.code);
    if (!code || alreadyCovered(code)) continue;

    const nameTh = course.groupTh?.trim() || "วิชาบังคับ";
    const nameEn = course.groupEn?.trim() || "Required courses";
    const key = `${normalizeLabel(nameEn)}|${normalizeLabel(nameTh)}`;
    const matchingGroup = groups.find((group) =>
      normalizeLabel(group.nameEn) === normalizeLabel(nameEn)
        || normalizeLabel(group.nameTh) === normalizeLabel(nameTh),
    );
    const bucket = byGroup.get(key) ?? { nameTh, nameEn, groupId: matchingGroup?.id, codes: new Set<string>() };
    bucket.codes.add(code);
    byGroup.set(key, bucket);
  }

  return [...byGroup.values()].map((group, index) => {
    const codes = [...group.codes].sort();
    const groupSlug = normalizeCourseCode(group.nameEn || group.nameTh).toLocaleLowerCase() || `group-${index + 1}`;
    const id = `source-required-${groupSlug}-${index + 1}`;
    return {
      id,
      nameTh: group.nameTh,
      nameEn: group.nameEn,
      type: "courses" as const,
      courseCodes: codes,
      requiredCourses: codes.length,
      groupId: group.groupId ?? id,
    };
  });
}

const courseRequirement = (
  id: string,
  nameTh: string,
  nameEn: string,
  courseCodes: string[],
  groupId: string,
  requiredCourses?: number,
): RequirementDefinition => ({
  id,
  nameTh,
  nameEn,
  type: "courses",
  courseCodes,
  groupId,
  ...(requiredCourses === undefined ? {} : { requiredCourses }),
});

const integratedBusinessFoundationCodes = ["BI201", "BI202", "BI203", "BI204", "BI301", "BI302", "BI401"];
const integratedBusinessDataCodes = ["BI303", "BI304", "BI305", "BI306", "BI402"];
const integratedBusinessLanguageCodes = [
  "BI151", "BI152", "BI251", "BI252",
  "BI161", "BI162", "BI261", "BI262",
  "BI171", "BI172", "BI271", "BI272",
  "BI181", "BI182", "BI281", "BI282",
];
const integratedAccountingProfessionalCodes = ["AI211", "AI311", "AI312", "AI313", "AI314", "AI315", "AI411", "AI439", "BI315"];
const integratedManagementProfessionalCodes = ["BI311", "BI312", "BI313", "BI314", "BI315", "BI321", "BI411", "BI499"];
const integratedManagementEntrepreneurCodes = ["BI315", "BI321", "BI322", "BI323", "BI324", "BI325", "BI499"];

const integratedBusinessCommonRequirements = (): RequirementDefinition[] => [
  courseRequirement(
    "integrated-business-foundation",
    "วิชาพื้นฐานและทักษะทางธุรกิจ",
    "Business foundation and skills",
    integratedBusinessFoundationCodes,
    "source-structure-2-1",
  ),
  courseRequirement(
    "integrated-business-data-skills",
    "วิชาทักษะข้อมูลเพื่อการตัดสินใจทางธุรกิจ",
    "Business data skills",
    integratedBusinessDataCodes,
    "source-structure-2-2",
  ),
  courseRequirement(
    "integrated-business-language-sequence",
    "วิชาภาษาต่างประเทศ (เลือก 1 ชุดวิชา)",
    "Foreign language sequence (choose one sequence)",
    integratedBusinessLanguageCodes,
    "source-structure-2-2",
    4,
  ),
];

const integratedManagementFocusOptions: CurriculumFocus[] = [
  {
    id: "integrated-management-professional-track",
    nameTh: "กลุ่มสมรรถนะมืออาชีพด้านการจัดการ",
    nameEn: "Professional management competence",
    kind: "track",
    descriptionTh: "เลือกวิชาบังคับทั้ง 8 วิชาในกลุ่ม รวม 30 หน่วยกิต",
    descriptionEn: "Complete all eight required courses in this 30-credit track.",
    replaceRequirementGroupIds: ["source-structure-2-3"],
    requirements: [courseRequirement(
      "integrated-management-professional-courses",
      "วิชาบังคับกลุ่มสมรรถนะมืออาชีพด้านการจัดการ",
      "Professional management required courses",
      integratedManagementProfessionalCodes,
      "integrated-management-professional-track",
    )],
    requirementGroups: [{
      id: "integrated-management-professional-track",
      nameTh: "กลุ่มสมรรถนะมืออาชีพด้านการจัดการ",
      nameEn: "Professional management competence",
      parentId: "source-structure-2",
      requiredCredits: 30,
      courseCodes: integratedManagementProfessionalCodes,
      matchPriority: 100,
    }],
  },
  {
    id: "integrated-management-entrepreneur-track",
    nameTh: "กลุ่มสมรรถนะผู้ประกอบการธุรกิจ",
    nameEn: "Business entrepreneurship competence",
    kind: "track",
    descriptionTh: "เลือกวิชาบังคับทั้ง 7 วิชาในกลุ่ม รวม 30 หน่วยกิต",
    descriptionEn: "Complete all seven required courses in this 30-credit track.",
    replaceRequirementGroupIds: ["source-structure-2-3"],
    requirements: [courseRequirement(
      "integrated-management-entrepreneur-courses",
      "วิชาบังคับกลุ่มสมรรถนะผู้ประกอบการธุรกิจ",
      "Entrepreneurship competence required courses",
      integratedManagementEntrepreneurCodes,
      "integrated-management-entrepreneur-track",
    )],
    requirementGroups: [{
      id: "integrated-management-entrepreneur-track",
      nameTh: "กลุ่มสมรรถนะผู้ประกอบการธุรกิจ",
      nameEn: "Business entrepreneurship competence",
      parentId: "source-structure-2",
      requiredCredits: 30,
      courseCodes: integratedManagementEntrepreneurCodes,
      matchPriority: 100,
    }],
  },
];

const baccInternationalBusinessCoreCodes = [
  "AC201", "BA201", "BA202", "BA204", "BA401", "EC213", "EC214",
  "EL221", "EL321", "FN201", "HR201", "IS201", "MK201", "OM201",
];
const baccInternationalAccountingCoreCodes = [
  "AC311", "AC312", "AC313", "AC314", "AC315", "AC316", "AC317", "AC318",
  "AC411", "AC412", "AC413",
];
const baccInternationalAccountingElectiveCodes = [
  "AC221", "AC321", "AC421", "AC422", "AC423", "AC331", "AC431", "AC433",
  "AC341", "AC441", "AC442", "AC461", "AC462", "AC463", "AC351", "AC352",
  "AC451", "AC452", "AC295", "AC296", "AC395", "AC396", "AC492", "AC495",
  "AC496", "AC499",
];

const businessCommunicationCommonCodes = [
  "EB100", "EB101", "EB102", "EB103", "EB104", "EB200", "EB201", "EB202", "EB300", "EB301",
];
const businessCommunicationRequirements = (
  majorSlug: string,
  majorTh: string,
  majorEn: string,
  requiredCodes: string[],
  electiveCodes: string[],
): RequirementDefinition[] => [
  courseRequirement(
    `business-communication-common-${majorSlug}`,
    "วิชาแกนการสื่อสารเชิงธุรกิจ",
    "Business communication core courses",
    businessCommunicationCommonCodes,
    "source-structure-2-1",
  ),
  courseRequirement(
    `business-communication-required-${majorSlug}`,
    `วิชาบังคับเอก${majorTh}`,
    `${majorEn} required courses`,
    requiredCodes,
    "source-structure-2-2",
  ),
  courseRequirement(
    `business-communication-electives-${majorSlug}`,
    `วิชาเลือกเอก${majorTh}`,
    `${majorEn} electives (choose six courses)`,
    electiveCodes,
    "source-structure-2-2",
    6,
  ),
];

const lawGeneralCategoryCodes = {
  global: ["TU101", "TU233", "DE102", "CIS102", "LB114", "LB143"],
  aesthetics: ["TU106", "LAS101", "LB193", "LB194"],
  mathematics: ["TU103", "TU107", "DX100", "CIS107"],
  wellbeing: ["TU108", "TU201", "TU240", "LB113"],
  service: ["TU100", "TU200", "LB115"],
};
const lawCompulsoryCodes = [
  "LB100", "LB101", "LB130", "LB141", "LB200", "LB201", "LB202", "LB210",
  "LB211", "LB250", "LB260", "LB290", "LB310", "LB390",
];
const lawBusinessElectiveCodes = [
  "LB213", "LB214", "LB223", "LB233", "LB243", "LB263", "LB305", "LB313",
  "LB314", "LB315", "LB316", "LB317", "LB318", "LB319", "LB323", "LB324",
  "LB325", "LB326", "LB327", "LB328", "LB329", "LB343", "LB353", "LB354",
  "LB355", "LB356", "LB357", "LB358", "LB363", "LB364", "LB365", "LB366",
  "LB367", "LB368", "LB373", "LB374", "LB376", "LB383", "LB384", "LB385",
  "LB386", "LB387", "LB388", "LB395", "LB396", "LB413", "LB414", "LB415",
  "LB416", "LB417", "LB418", "LB419", "LB423", "LB424", "LB425", "LB453",
  "LB463", "LB464", "LB483", "LB493",
];
const lawNonBusinessElectiveCodes = [
  "LB199", "LB203", "LB215", "LB234", "LB293", "LB294", "LB295", "LB296",
  "LB297", "LB298", "LB299", "LB303", "LB304", "LB306", "LB375", "LB393",
  "LB394", "LB397", "LB404", "LB494", "LB495",
];

const socialResearchMethodCodes = ["SA211", "SA313", "SA411", "SA418", "SO216", "SO310", "SO312"];
const socialResearchDisciplineCodes = ["AN201", "AN310", "AN333", "SA110", "SO201", "SO401"];
// 2566 full curriculum, PDF pp.8–9; distribution form p.1.
const socialResearchChoiceCodes = [
  "SO210", "SO241", "SO314", "SO318", "SO321", "SO331", "SO411", "SO413", "SO418", "SO419",
  "AN241", "AN311", "AN418", "AN420", "AN443", "SA232", "SA315", "SA316",
];
const socialResearchGroups: RequirementGroupDefinition[] = [
  { id: "social-research-general", nameTh: "วิชาศึกษาทั่วไป", nameEn: "General education", requiredCredits: 30, coursePrefixes: ["TU", "EL", "LAS", "GS", "GTS"], courseCodes: ["TU121", "SA240", "SA242"], matchPriority: 20 },
  { id: "social-research-specialized", nameTh: "วิชาเฉพาะ", nameEn: "Specialized courses", requiredCredits: 84 },
  { id: "social-research-required", nameTh: "วิชาบังคับ", nameEn: "Required courses", parentId: "social-research-specialized", requiredCredits: 39 },
  { id: "social-research-methods", nameTh: "กลุ่มวิชาระเบียบวิธี", nameEn: "Research methods", parentId: "social-research-required", requiredCredits: 21, courseCodes: socialResearchMethodCodes, matchPriority: 100 },
  { id: "social-research-discipline", nameTh: "กลุ่มวิชาสังคมวิทยาและมานุษยวิทยา", nameEn: "Sociology and anthropology courses", parentId: "social-research-required", requiredCredits: 18, courseCodes: socialResearchDisciplineCodes, matchPriority: 100 },
  { id: "social-research-required-choice", nameTh: "วิชาบังคับเลือก", nameEn: "Required electives", parentId: "social-research-specialized", requiredCredits: 18, courseCodes: socialResearchChoiceCodes, isSelectablePool: true, matchPriority: 50 },
  { id: "social-research-outside-faculty", nameTh: "วิชาบังคับนอกคณะ", nameEn: "Required course outside the faculty", parentId: "social-research-specialized", requiredCredits: 3, courseCodes: ["EL202"], matchPriority: 100 },
  { id: "social-research-faculty-electives", nameTh: "วิชาเลือกในคณะ", nameEn: "Faculty electives", parentId: "social-research-specialized", requiredCredits: 24, coursePrefixes: ["SO", "SA", "AN"], matchPriority: 10 },
  { id: "social-research-free-electives", nameTh: "วิชาเลือกเสรีหรือวิชาโท", nameEn: "Free electives or minor", requiredCredits: 15 },
];

const lawFreeElectiveCodes = [...new Set(
  sourceCourses.documents["Law/LLB-Business-Law-Handbook-2024.pdf"]?.courses
    .filter((course) => course.category === "elective" && course.code)
    .map((course) => course.code as string) ?? [],
)];

const programDetailOverrides: Record<string, Partial<DetailMatcher>> = {
  "business-a494962702dc": {
    requirementGroups: [
      { id: "bacc-general", nameTh: "วิชาศึกษาทั่วไป", nameEn: "General education", requiredCredits: 30, coursePrefixes: ["TU", "EL", "LAS"], matchPriority: 10 },
      { id: "bacc-business-core", nameTh: "วิชาแกนธุรกิจ", nameEn: "Business core courses", requiredCredits: 42, courseCodes: baccInternationalBusinessCoreCodes, matchPriority: 100 },
      { id: "bacc-major-area", nameTh: "วิชาเอก", nameEn: "Major area courses", requiredCredits: 36 },
      { id: "bacc-accounting-required", nameTh: "วิชาบังคับสาขาบัญชี", nameEn: "Accounting compulsory courses", parentId: "bacc-major-area", requiredCredits: 33, courseCodes: baccInternationalAccountingCoreCodes, matchPriority: 100 },
      { id: "bacc-accounting-electives", nameTh: "วิชาเลือกสาขาบัญชี", nameEn: "Accounting major electives", parentId: "bacc-major-area", requiredCredits: 3, courseCodes: baccInternationalAccountingElectiveCodes, matchPriority: 50 },
      { id: "bacc-electives-minor", nameTh: "วิชาเลือกหรือวิชาโท", nameEn: "Elective or minor courses", requiredCredits: 21, coursePrefixes: ["AC", "FN", "MK"], matchPriority: 1 },
      { id: "bacc-free-electives", nameTh: "วิชาเลือกเสรี", nameEn: "Free electives", requiredCredits: 6 },
    ],
    requirements: [
      courseRequirement("bacc-business-core", "วิชาแกนธุรกิจ", "Business core courses", baccInternationalBusinessCoreCodes, "bacc-business-core"),
      courseRequirement("bacc-accounting-required", "วิชาบังคับสาขาบัญชี", "Accounting compulsory courses", baccInternationalAccountingCoreCodes, "bacc-accounting-required"),
      courseRequirement("bacc-accounting-electives", "วิชาเลือกสาขาบัญชี (เลือก 1 วิชา)", "Accounting major electives (choose one course)", baccInternationalAccountingElectiveCodes, "bacc-accounting-electives", 1),
    ],
  },
  "business-b27c023992bb": {
    requirements: [
      ...integratedBusinessCommonRequirements(),
      courseRequirement("integrated-accounting-professional", "วิชาบูรณาการวิชาชีพบัญชี", "Integrated professional accounting courses", integratedAccountingProfessionalCodes, "source-structure-2-3"),
    ],
    sourceNoteTh: "หลักสูตรกำหนดให้เลือกชุดวิชาภาษาต่างประเทศหนึ่งชุด ชุดละ 4 วิชา รายงานแสดงรายวิชาที่เผยแพร่ไว้ โปรดยืนยันการเลือกชุดภาษากับหลักสูตร",
    sourceNoteEn: "The curriculum requires one four-course foreign-language sequence. The report shows the published options; confirm a single sequence with your program.",
  },
  "business-aa0e020f3dcd": {
    requirements: integratedBusinessCommonRequirements(),
    focusOptions: integratedManagementFocusOptions,
    sourceNoteTh: "หลักสูตรกำหนดให้เลือกชุดวิชาภาษาต่างประเทศหนึ่งชุด และเลือกหนึ่งในสองกลุ่มสมรรถนะด้านการจัดการที่มี 30 หน่วยกิต",
    sourceNoteEn: "The curriculum requires one foreign-language sequence and one of two 30-credit management tracks.",
  },
  "business-b3f8d2dc3445": {
    useExplicitRequirementGroupsOnly: true,
    requirements: [],
    focusOptions: [],
    requirementGroups: [
      { id: "bbm-ge", nameTh: "วิชาศึกษาทั่วไป", nameEn: "General education", requiredCredits: 30 },
      { id: "bbm-business", nameTh: "วิชาการจัดการธุรกิจ", nameEn: "Business management courses", requiredCredits: 84 },
      { id: "bbm-core", nameTh: "พื้นฐานและทักษะธุรกิจ", nameEn: "Core business and fundamental skills", parentId: "bbm-business", requiredCredits: 30 },
      { id: "bbm-data", nameTh: "ทักษะธุรกิจและวิเคราะห์ข้อมูล", nameEn: "Business and data analytics skills", parentId: "bbm-business", requiredCredits: 24 },
      { id: "bbm-competency", nameTh: "กลุ่มสมรรถนะการจัดการ (เลือกหนึ่งกลุ่ม)", nameEn: "Managerial competency (choose one specialization)", parentId: "bbm-business", requiredCredits: 30 },
      { id: "bbm-free", nameTh: "วิชาเลือกเสรี", nameEn: "Free electives", requiredCredits: 6 },
    ],
    sourceNoteTh: "BBM นานาชาติเป็นหลักสูตรใหม่2569 แยกจากหลักสูตรไทย2566 เว็บไซต์ทางการยืนยัน120=ศึกษาทั่วไป30+การจัดการธุรกิจ84(พื้นฐาน30+ทักษะข้อมูล24+สมรรถนะหนึ่งกลุ่ม30)+เสรี6 แต่ไม่แสดงรหัสและหน่วยกิตแต่ละวิชา ระบบทะเบียน10023370ยังไม่มีโครงสร้าง ต้องได้รับหลักสูตรฉบับอนุมัติเต็มก่อนตรวจรายวิชา ชุดภาษา หรือการสำเร็จการศึกษา",
    sourceNoteEn: "BBM international is a separate new2569 curriculum. Its official website confirms120=GE30+business84(core30+data skills24+one competency specialization30)+free6, but publishes no course codes or individual credits. Registrar10023370 currently has no structure. The full approved curriculum is needed before checking individual courses, language sequences or graduation. This report therefore contains no inherited Thai2566 courses or requirements.",
  },
  "law-18befcfbddba": {
    requirementGroups: [
      { id: "law-general-education", nameTh: "วิชาศึกษาทั่วไป", nameEn: "General education", requiredCredits: 30, coursePrefixes: ["TU", "LAS", "EL", "DE", "CIS", "DX", "LB"], courseCodes: [...lawGeneralCategoryCodes.global, ...lawGeneralCategoryCodes.aesthetics, ...lawGeneralCategoryCodes.mathematics, ...lawGeneralCategoryCodes.wellbeing, ...lawGeneralCategoryCodes.service], matchPriority: 10 },
      { id: "law-specialized", nameTh: "วิชาเฉพาะ", nameEn: "Specialized courses", requiredCredits: 89 },
      { id: "law-compulsory", nameTh: "วิชาบังคับทางกฎหมาย", nameEn: "Compulsory law courses", parentId: "law-specialized", requiredCredits: 41, courseCodes: lawCompulsoryCodes, matchPriority: 100 },
      { id: "law-business-electives", nameTh: "วิชาเลือกบังคับกฎหมายธุรกิจ", nameEn: "Designated business-law electives", parentId: "law-specialized", requiredCredits: 36, courseCodes: lawBusinessElectiveCodes, matchPriority: 50 },
      { id: "law-nonbusiness-electives", nameTh: "วิชาเลือกบังคับนอกกฎหมายธุรกิจ", nameEn: "Designated non-business-law electives", parentId: "law-specialized", requiredCredits: 12, courseCodes: lawNonBusinessElectiveCodes, matchPriority: 50 },
      { id: "law-free-electives", nameTh: "วิชาเลือกเสรี", nameEn: "Free electives", requiredCredits: 6, courseCodes: lawFreeElectiveCodes, matchPriority: 10 },
    ],
    requirements: [
      courseRequirement("law-general-global", "หมวดความเท่าทันโลกและสังคม (เลือก 1 วิชา)", "Global and social awareness (choose one)", lawGeneralCategoryCodes.global, "law-general-education", 1),
      courseRequirement("law-general-aesthetics", "หมวดสุนทรียะและทักษะการสื่อสาร (เลือก 1 วิชา)", "Aesthetics and communication (choose one)", lawGeneralCategoryCodes.aesthetics, "law-general-education", 1),
      courseRequirement("law-general-mathematics", "หมวดคณิตศาสตร์ วิทยาศาสตร์ และเทคโนโลยี (เลือก 1 วิชา)", "Mathematics, science and technology (choose one)", lawGeneralCategoryCodes.mathematics, "law-general-education", 1),
      courseRequirement("law-general-wellbeing", "หมวดสุขภาวะและทักษะแห่งอนาคต (เลือก 1 วิชา)", "Well-being and future skills (choose one)", lawGeneralCategoryCodes.wellbeing, "law-general-education", 1),
      courseRequirement("law-general-service", "หมวดบริการสังคมและการเรียนรู้จากการปฏิบัติ (เลือก 1 วิชา)", "Social service and learning from practice (choose one)", lawGeneralCategoryCodes.service, "law-general-education", 1),
      courseRequirement("law-compulsory", "วิชาบังคับทางกฎหมาย", "Compulsory law courses", lawCompulsoryCodes, "law-compulsory"),
      courseRequirement("law-business-electives", "วิชาเลือกบังคับกฎหมายธุรกิจ (เลือก 12 วิชา)", "Designated business-law electives (choose 12)", lawBusinessElectiveCodes, "law-business-electives", 12),
      courseRequirement("law-nonbusiness-electives", "วิชาเลือกบังคับนอกกฎหมายธุรกิจ (เลือก 4 วิชา)", "Designated non-business-law electives (choose four)", lawNonBusinessElectiveCodes, "law-nonbusiness-electives", 4),
      courseRequirement("law-free-electives", "วิชาเลือกเสรี (เลือก 2 วิชา)", "Free electives (choose two)", lawFreeElectiveCodes, "law-free-electives", 2),
    ],
  },
  "sociology-031a436556ef": {
    requirementGroups: socialResearchGroups,
    requirements: [
      courseRequirement("social-research-methods", "กลุ่มวิชาระเบียบวิธี", "Research methods", socialResearchMethodCodes, "social-research-methods"),
      courseRequirement("social-research-discipline", "วิชาสังคมวิทยาและมานุษยวิทยาบังคับ", "Required sociology and anthropology courses", socialResearchDisciplineCodes, "social-research-discipline"),
      courseRequirement("social-research-outside-faculty", "วิชาบังคับนอกคณะ", "Required course outside the faculty", ["EL202"], "social-research-outside-faculty"),
    ],
  },
  "fine-arts-7384647700c1": {
    requirements: [courseRequirement(
      "textile-design-required-courses",
      "วิชาเอกออกแบบสิ่งทอ",
      "Textile design major courses",
      ["TTD110", "TTD111", "TTD112", "TTD210", "TTD211", "TTD212", "TTD213", "TTD310", "TTD370", "TTD371"],
      "source-structure-2",
    )],
    sourceNoteTh: "รายวิชาแกนร่วม วิชาเอกออกแบบสิ่งทอ วิชาเลือกในสาขา และวิชาบังคับนอกสาขาแยกตามหัวข้อในเอกสารหลักสูตร",
    sourceNoteEn: "Shared core, textile major, field elective, and outside-major courses follow the sections in the curriculum source.",
  },
  "liberal-arts-be9b069c22f1": {
    requirements: [courseRequirement(
      "business-communication-dual-predeparture",
      "โครงการธุรกิจและฝึกงานก่อนเดินทาง",
      "Business project and internship before departure",
      ["BUS280", "BUS281"],
      "business-communication-dual-predeparture",
    )],
    sourceNoteTh: "หลักสูตรสองปริญญาระบุ 146 หน่วยกิต รายวิชาในเอกสารเป็นตัวอย่างรายวิชาและรายวิชาเลือก ส่วน BUS280 และ BUS281 เป็นวิชาบังคับก่อนเดินทางไป SolBridge",
    sourceNoteEn: "The dual-degree track requires 146 credits. The brochure labels its course lists as samples; BUS280 and BUS281 are required before students travel to SolBridge.",
  },
  "liberal-arts-421ed5f7b08c": {
    requirements: businessCommunicationRequirements("japanese", "ภาษาญี่ปุ่นเชิงธุรกิจ", "Business Japanese", ["JB110", "JB111", "JB130", "JB131", "JB210", "JB211", "JB230", "JB231", "JB310", "JB311", "JB330", "JB370", "JB480"], ["JB356", "JB366", "JB376", "JB416", "JB417", "JB426", "JB436", "JB476", "JB486", "JB487", "JB496"]),
    sourceNoteTh: "หลักสูตรปี 2566 อาจยกเว้นรายวิชาภาษาญี่ปุ่นบางวิชาตามผลการจัดระดับ โปรดยืนยันการยกเว้นกับหลักสูตร",
    sourceNoteEn: "The 2023 curriculum allows placement-based credit exemptions for some Japanese courses. Confirm any exemption with the program.",
  },
  "liberal-arts-6b72ecfbffe7": {
    requirements: businessCommunicationRequirements("english", "ภาษาอังกฤษเชิงธุรกิจ", "Business English", ["EB150", "EB230", "EB250", "EB260", "EB350", "EB351", "EB360", "EB361", "EB390", "EB391", "EB470", "EB480", "EB490"], ["EB266", "EB267", "EB276", "EB286", "EB287", "EB366", "EB367", "EB368", "EB376", "EB386", "EB387", "EB466", "EB467", "EB496", "EB497"]),
  },
  "liberal-arts-4c617d4ab779": {
    requirements: businessCommunicationRequirements("chinese", "ภาษาจีนเชิงธุรกิจ", "Business Chinese", ["CB110", "CB111", "CB130", "CB131", "CB210", "CB211", "CB270", "CB271", "CB310", "CB311", "CB312", "CB350", "CB480"], ["CB316", "CB366", "CB367", "CB376", "CB377", "CB416", "CB476", "CB477", "CB478", "CB486", "CB496"]),
    sourceNoteTh: "หลักสูตรปี 2566 อาจยกเว้นรายวิชาภาษาจีนบางวิชาตามผลการจัดระดับ โปรดยืนยันการยกเว้นกับหลักสูตร",
    sourceNoteEn: "The 2023 curriculum allows placement-based credit exemptions for some Chinese courses. Confirm any exemption with the program.",
  },
  "innovation-cc07fde39ebb": {
    sourceNoteTh: "หน้า dXI ระบุกลุ่มวิชาแกนและกลุ่มวิชาเลือก แต่ไม่เผยแพร่รายวิชาและรหัสวิชา จึงยังเทียบวิชาในแผนโดยอัตโนมัติไม่ได้",
    sourceNoteEn: "The official dXI page lists core and elective areas but does not publish individual course names or codes for matching to your plan.",
  },
  "innovation-2eac5abf179c": {
    sourceNoteTh: "เอกสารหลักสูตร dX ระบุชื่อวิชาบังคับแต่ไม่เผยแพร่รหัสวิชา จึงไม่สามารถเทียบชื่อเหล่านี้กับวิชาในแผนโดยอัตโนมัติ",
    sourceNoteEn: "The official dX curriculum lists its required core course titles without course codes, so those names cannot be matched automatically to courses in your plan.",
  },
  "innovation-39d937f94575": {
    sourceNoteTh: "เอกสารหลักสูตร BMCI ระบุชื่อวิชาบังคับแต่ไม่เผยแพร่รหัสวิชา จึงไม่สามารถเทียบชื่อเหล่านี้กับวิชาในแผนโดยอัตโนมัติ",
    sourceNoteEn: "The official BMCI curriculum lists its required core course titles without course codes, so those names cannot be matched automatically to courses in your plan.",
  },
};

function findDetails(program: CatalogProgram) {
  return detailMatchers.find((detail) => {
    if (detail.facultyId !== program.facultyId) return false;
    const name = `${program.nameTh} ${program.nameEn}`.toLocaleLowerCase();
    return detail.includes.every((part) => name.includes(part.toLocaleLowerCase()))
      && !(detail.excludes || []).some((part) => name.includes(part.toLocaleLowerCase()));
  });
}

export const CURRICULUM_FACULTIES = catalog.faculties;

export const CURRICULUM_PROGRAMS: CurriculumProgram[] = catalog.programs.map((program) => {
  const matchedDetails = findDetails(program);
  const details = matchedDetails
    ? { ...matchedDetails, ...programDetailOverrides[program.id],
      ...(reviewedRequirementsJson as Record<string, Partial<DetailMatcher>>)[program.id] }
    : undefined;
  const sourceStructure = details?.sourceDocument && details.totalCredits !== undefined
    ? sourceStructures.structures[`${details.sourceDocument}::${details.totalCredits}`]
    : undefined;
  const programCourseSource = sourceCourses.programs[program.id];
  const courseListReference = programCourseSource
    ? { ...programCourseSource, ...programCourseListOverrides[program.id] } : undefined;
  const courseList = courseListForSource(courseListReference
    ? { ...courseListReference, courseCodes: [...(courseListReference.courseCodes ?? []), ...(details?.sharedCourseCodes ?? [])] }
    : undefined);
  if (courseList && details?.courseCategoryReview) {
    const requiredCodes = new Set(details.courseCategoryReview.requiredCourseCodes.map(normalizeCourseCode));
    const excludedCodes = new Set((details.courseCategoryReview.excludeCourseCodes ?? []).map(normalizeCourseCode));
    const includedCodes = details.courseCategoryReview.includeCourseCodes
      ? new Set(details.courseCategoryReview.includeCourseCodes.map(normalizeCourseCode)) : null;
    courseList.courses = courseList.courses.filter((course) =>
      !course.code || (!excludedCodes.has(normalizeCourseCode(course.code))
        && (!includedCodes || includedCodes.has(normalizeCourseCode(course.code)))),
    ).map((course) => {
      if (!course.code) return course;
      const category = requiredCodes.has(normalizeCourseCode(course.code)) ? "required"
        : course.category === "required" ? "choice" : course.category;
      return category === course.category ? course
        : { ...course, category, typeMapping: "faculty-major-source" };
    });
  }
  const requirementGroups = details?.requirementGroups?.length
    ? details.requirementGroups
    : sourceStructure?.groups ?? [];
  const manualRequirements = details?.requirements ?? [];
  const requirements = [
    ...manualRequirements,
    ...sourceCourseRequirements(courseList, manualRequirements, requirementGroups),
  ];
  const pathways = (details?.pathways ?? []).map((pathway) => {
    const pathwaySourceDocument = pathway.sourceDocument ?? details?.sourceDocument;
    const pathwayStructure = pathwaySourceDocument
      ? sourceStructures.structures[`${pathwaySourceDocument}::${pathway.totalCredits}`]
      : undefined;
    let pathwayCourseList = pathway.majorHeadings?.length && pathwaySourceDocument
      ? courseListForSource({ sourceDocument: pathwaySourceDocument, majorHeadings: pathway.majorHeadings,
        courseCodes: pathway.sharedCourseCodes ?? details?.sharedCourseCodes })
      : courseListForSource(sourceCourses.pathways[pathway.id])
        ?? (pathway.sourceDocument && pathway.sourceDocument !== courseList?.sourceDocument
          ? courseListForSource({ sourceDocument: pathway.sourceDocument })
          : courseList);
    if (pathwayCourseList && pathway.courseCategoryReview) {
      const requiredCodes = new Set(pathway.courseCategoryReview.requiredCourseCodes.map(normalizeCourseCode));
      const excludedCodes = new Set((pathway.courseCategoryReview.excludeCourseCodes ?? []).map(normalizeCourseCode));
      const includedCodes = pathway.courseCategoryReview.includeCourseCodes
        ? new Set(pathway.courseCategoryReview.includeCourseCodes.map(normalizeCourseCode)) : null;
      pathwayCourseList = { ...pathwayCourseList, courses: pathwayCourseList.courses.filter((course) =>
        !course.code || (!excludedCodes.has(normalizeCourseCode(course.code))
          && (!includedCodes || includedCodes.has(normalizeCourseCode(course.code)))),
      ).map((course) => {
        if (!course.code) return course;
        const category = requiredCodes.has(normalizeCourseCode(course.code)) ? "required"
          : course.category === "required" ? "choice" : course.category;
        return category === course.category ? course
          : { ...course, category, typeMapping: "faculty-major-source" };
      }) };
    }
    const pathwayGroups = pathway.requirementGroups?.length
      ? pathway.requirementGroups
      : pathwayStructure?.groups ?? requirementGroups;
    const pathwayManualRequirements = pathway.requirements ?? requirements;
    return {
      ...pathway,
      sourceUrl: pathway.sourceUrl ?? details?.sourceUrl,
      sourceNoteTh: pathway.sourceNoteTh ?? details?.sourceNoteTh,
      sourceNoteEn: pathway.sourceNoteEn ?? details?.sourceNoteEn,
      requirements: [
        ...pathwayManualRequirements,
        ...sourceCourseRequirements(pathwayCourseList, pathwayManualRequirements, pathwayGroups),
      ],
      courseList: pathwayCourseList,
      requirementGroups: pathwayGroups,
    };
  });
  const hasNamedRequiredCourses = Boolean(courseList?.courses.some((course) =>
    course.category === "required" && Boolean(course.nameTh || course.nameEn),
  ));
  return {
    ...program,
    sourceUrl: details?.sourceUrl ?? program.sourceUrl,
    sourceNoteTh: details?.sourceNoteTh,
    sourceNoteEn: details?.sourceNoteEn,
    curriculumYear: details?.curriculumYear ?? null,
    totalCredits: details?.totalCredits ?? null,
    dataStatus: pathways.length
      ? "pathway"
      : details
        ? (requirements.length || hasNamedRequiredCourses ? "detailed" : "credit-only")
        : "catalog",
    sourceDocument: details?.sourceDocument ?? null,
    requirements,
    courseList,
    requirementGroups,
    pathways,
    focusOptions: details?.focusOptions ?? [],
    nonCreditCourseCodes: details?.nonCreditCourseCodes ?? [],
    courseCountLimits: details?.courseCountLimits ?? [],
    useExplicitRequirementGroupsOnly: details?.useExplicitRequirementGroupsOnly,
  };
});

export function programsForFaculty(facultyId: string | null) {
  if (!facultyId) return [];
  return CURRICULUM_PROGRAMS.filter((program) => program.facultyId === facultyId);
}

export function findCurriculumProgram(programId: string | null) {
  return programId ? CURRICULUM_PROGRAMS.find((program) => program.id === programId) ?? null : null;
}

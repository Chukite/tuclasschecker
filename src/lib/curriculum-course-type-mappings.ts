/** Source-backed course-type repairs for the Study Report extractor.
 *
 * Each key is a catalog program id. Rules are deliberately scoped to that
 * program's mapped curriculum source; code suffix rules must never be reused
 * across faculties or majors.
 */
export type SourceCourseTypeRule = {
  category: "required" | "choice" | "elective";
  courseCodes?: string[];
  codePrefix?: string;
  finalDigitRange?: [number, number];
  excludeCourseCodes?: string[];
};

export type SourceCourseAddition = {
  code: string;
  nameTh: string;
  nameEn: string;
  credits: number;
  category: SourceCourseTypeRule["category"];
  groupTh: string | null;
  groupEn: string | null;
  optionGroupTh?: string | null;
  optionGroupEn?: string | null;
  page: number;
  sourceDocument?: string;
};

const codes = (category: SourceCourseTypeRule["category"], ...courseCodes: string[]): SourceCourseTypeRule => ({
  category,
  courseCodes,
});

const digits = (
  codePrefix: string,
  category: SourceCourseTypeRule["category"],
  finalDigitRange: [number, number],
): SourceCourseTypeRule => ({ category, codePrefix, finalDigitRange });

export const COURSE_TYPE_RULES_BY_PROGRAM: Record<string, SourceCourseTypeRule[]> = {
  // Fine Arts source code rules, scoped to the exact course prefix and major.
  "fine-arts-45aec0bdff56": [
    digits("AAD", "required", [0, 6]),
    digits("AAD", "elective", [7, 9]),
  ],
  "fine-arts-dcd7ee987ff5": [
    // The explicit 48-credit major list (PDF pp.16–18) takes precedence over
    // the suffix convention: THE301 is an elective despite ending in 1.
    codes("required", "FA201", "FA202", "FA301", "THE201", "THE202", "THE203", "THE211", "THE212", "THE402", "THE121", "THE220", "THE221", "THE240", "THE394", "THE140", "THE100", "THE200", "THE300", "THE304", "THE400", "THE500"),
    codes("elective", "THE301"),
    codes("choice", "FA216", "FA316", "EL200", "EL202", "EL204", "EL295", "EG211", "EG214", "EG221", "EG231", "EG254", "EG314", "EG324", "EG344", "EG345"),
    digits("THE", "elective", [5, 9]),
    // Theatre curriculum Appendix 6 GE menu and Appendix 1 optional Music minor.
    codes("choice",
      "AH207", "AH208", "AP162", "AP163", "AP166", "AP167", "AP168", "AP169",
      "AS171", "AS172", "AS173", "AS174", "AS175", "AS176", "AS177", "AS178", "AS179", "AS180", "AS181", "AS182", "AS183", "AS184", "AS185", "AS186", "AS187", "AS188",
      "AS275", "AS276", "AS277", "AS278", "AS279", "AS280", "AS283", "AS284",
      "CHE106", "CHE107", "CIS101", "CIS102", "CIS103", "CIS104", "CIS105", "CIS106", "CIS107", "CIS108", "CIS109", "CIS110", "CIS111", "CIS112", "CIS113", "CIS114", "CIS115",
      "CM276", "CM296", "CMM121", "CMM122", "CMM123", "CMM124", "CMM125", "CN101", "DA120", "DA201", "DX100", "EL105", "EL115", "EL125", "EL295", "EL296", "ES329", "FD217", "GS210", "GS230", "GS231", "GTS101", "GTS123", "GTS131", "GTS231", "GV200",
      "ICF201", "ICF202", "ICF301", "MU200", "PC280", "PD101", "PD102", "PD103", "PD104", "PE240", "PM239", "RT277", "RT296", "RT366", "SF101", "SN212", "SN213", "SN214", "SN215", "SN216", "SN217", "SN218", "SN219", "SN220", "SN221", "SN222", "SP172", "TU115", "TU240", "TU243",
      "MU235", "MU245", "MU246", "MU275", "MU276", "MU277", "MU315", "MU335", "MU345", "MU375", "MU376", "MU465",
    ),
  ],
  "fine-arts-7384647700c1": [
    digits("TFD", "required", [0, 5]),
    digits("TFD", "elective", [6, 9]),
    digits("TTD", "required", [0, 5]),
    digits("TTD", "elective", [6, 9]),
  ],
  "fine-arts-ebf62fa28284": [
    digits("TFD", "required", [0, 5]),
    digits("TFD", "elective", [6, 9]),
    digits("FSD", "required", [0, 5]),
    digits("FSD", "elective", [6, 9]),
    codes("elective", "VSA237", "VSA238", "VSA239", "VSA240", "VSA241", "VSA242", "VSA396"),
  ],

  // Journalism's AS rows are options in the source's general-education language category.
  "journalism-808032ba4732": [codes("choice",
    "AS182", "AS183", "AS184", "AS185", "AS186", "AS187", "AS188",
    "AS275", "AS276", "AS277", "AS278", "AS279", "AS280", "AS283", "AS284",
  )],

  // SIP dual-degree course types come from the dedicated brochure's explicit
  // shared-core, track-dependent, SolBridge, and sample-elective sections.
  "liberal-arts-6b72ecfbffe7": [
    digits("EB", "required", [0, 5]), digits("EB", "elective", [6, 9]),
  ],
  "liberal-arts-4c617d4ab779": [
    codes("required", "EB201", "EB202", "EB300", "EB301"),
    digits("CB", "required", [0, 5]), digits("CB", "elective", [6, 9]),
  ],
  "liberal-arts-421ed5f7b08c": [
    codes("required", "EB201", "EB202", "EB300", "EB301"),
    digits("JB", "required", [0, 5]), digits("JB", "elective", [6, 9]),
  ],
  "liberal-arts-8ad7d1ab227d": [
    codes("choice", "TH384", "TH385", "TH396", "TH415", "TH416", "TH417", "TH426", "TH427", "TH447", "TH456", "TH457", "TH467", "TH485", "TH486", "TH487", "TH494", "TH496"),
    digits("TH", "required", [1, 2]),
    digits("TH", "choice", [3, 3]),
    digits("TH", "elective", [4, 7]),
  ],
  "liberal-arts-222fca763f79": [
    digits("GE", "required", [1, 4]),
    digits("GE", "elective", [5, 9]),
  ],
  "liberal-arts-977aa64a2d84": [codes("elective",
    "PY251", "PY252", "PY253", "PY351", "PY352", "PY353", "PY354", "PY355", "PY360",
    "PY362", "PY270", "PY370", "PY371", "PY372", "PY373", "PY374", "PY375", "PY380",
    "PY381", "PY382", "PY390", "PY460", "PY490", "PY491", "PY361",
  )],
  "liberal-arts-8e37fb1c42a4": [codes("elective", "LS478", "LS479", "LS485", "LS486", "LS487")],
  "liberal-arts-b42aa900c0fd": [codes("elective",
    "HS265", "HS268", "HS269", "HS275", "HS278", "HS345", "HS346", "HS347", "HS365", "HS367",
    "HS438", "HS445", "HS446", "HS285", "HS288", "HS289", "HS295", "HS297", "HS368", "HS369",
    "HS375", "HS376", "HS377", "HS378", "HS385", "HS386", "HS389", "HS298", "HS395", "HS485",
  )],
  "liberal-arts-6a70bc7c6bed": [codes("elective", "PH488", "PH495", "PH496")],
  "liberal-arts-90540509ff0b": [codes("elective", "LG469", "LG471", "LG475", "LG476", "LG495", "LG496")],
  "liberal-arts-43cc85713261": [codes("elective",
    "SP286", "SP287", "SP375", "SP376", "SP379", "SP385", "SP386", "SP387", "SP388",
    "SP475", "SP476", "SP479", "SP485", "SP486", "SP487", "SP488", "SP489",
  )],
  "liberal-arts-ec60440f1cca": [codes("elective", "FR205", "FR206", "FR225")],
  // BA-Area-Studies-2567-Current.pdf pp.13–14, 19–22; scoped to Southeast Asia Studies.
  "liberal-arts-28fa620e3bc7": [codes("choice",
    "AS185", "AS186", "AS187", "AS188",
    "SE279", "SE280", "SE281", "SE282", "SE283", "SE284", "SE285", "SE286", "SE287", "SE288",
    "SE378", "SE379", "SE380", "SE381", "SE382", "SE383", "SE384", "SE385", "SE386", "SE387", "SE388",
    "SE291", "SE292", "SE391", "SE392", "SE360", "SE460", "SE461", "SE462",
  )],
  // BA-International-Studies-Global-Communication-Current.pdf pp.6, 8–9.
  "liberal-arts-80265ea2e15a": [
    codes("choice", "IGC252", "IGC253", "IGC254", "IGC342", "IGC344", "IGC346", "IGC347", "IGC445"),
    codes("required", "IGC370"),
    codes("elective", "IGC217", "IGC218", "IGC219", "IGC228", "IGC232", "IGC233", "IGC234", "IGC438", "IGC458", "IGC467", "IGC468", "IGC469", "IGC489"),
  ],
  // BA-Translation-Interpretation-Digital-Age-2021-Current.pdf pp.13–14, 17–19.
  "liberal-arts-526ab5c3c137": [codes("choice",
    "DX100", "TU100", "TU103", "TU107", "TU155", "TU201", "TU202", "TU235", "TU236", "TU237", "TU240", "TU241",
    "BS250", "BS251", "BS260", "BS261", "BS271", "BS273", "BS383", "EB103", "EB104", "EB266", "SE320", "SE330", "SE440", "EB267", "EB361", "EB368", "EB470",
  )],

  // Architecture source section lists, duplicated for Thai/English program records.
  "architecture-e1a671b8b1c2": [
    codes("required", "IA352", "IA353", "IA454", "IA455"),
    codes("choice", "LN445", "RD453", "RD493", "LN446", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  "architecture-d1c46a5172a3": [
    codes("required", "IA352", "IA353", "IA454", "IA455"),
    codes("choice", "LN445", "RD453", "RD493", "LN446", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  "architecture-d79a1314fa9c": [
    codes("required", "LN121", "LN221", "LN223", "LN231", "LN321", "LN322", "LN333", "LN334", "LN424", "LN435", "LN436"),
    codes("choice", "LN444", "LN445", "RD453", "RD493", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  "architecture-3f94fcf66732": [
    codes("required", "LN121", "LN221", "LN223", "LN231", "LN321", "LN322", "LN333", "LN334", "LN424", "LN435", "LN436"),
    codes("choice", "LN444", "LN445", "RD453", "RD493", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  "architecture-de5e58ed3f85": [
    codes("required", "AR241", "AR331", "AR341", "AR441", "AR151", "AR252", "AR253", "AR354", "AR456", "AR355"),
    codes("choice", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  "architecture-ee3df146c8fc": [
    codes("required", "AR241", "AR331", "AR341", "AR441", "AR151", "AR252", "AR253", "AR354", "AR456", "AR355"),
    codes("choice", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  "architecture-b9d0a0ef5077": [
    codes("required", "RD151", "RD252", "RD281", "RD361", "RD371", "RD462"),
    codes("choice", "LN444", "LN445", "RD453", "RD493", "RD454", "UD213", "UD332", "UP458", "UP459", "RD391"),
  ],
  "architecture-1c118e56c2b2": [
    codes("required", "RD151", "RD252", "RD281", "RD361", "RD371", "RD462"),
    codes("choice", "LN444", "LN445", "RD453", "RD493", "RD454", "UD213", "UD332", "UP458", "UP459", "RD391"),
  ],
  "architecture-cf2d024bf290": [
    codes("required", "UP344", "UP345", "UP346", "UP253", "UP256", "UP353", "UP355", "UP451", "UP454", "UP457", "UP500"),
    codes("choice", "AR464", "AR375", "IA351", "LN241", "LN444", "LN445", "RD453", "RD493", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  "architecture-95977812ee32": [
    codes("required", "UP344", "UP345", "UP346", "UP253", "UP256", "UP353", "UP355", "UP451", "UP454", "UP457", "UP500"),
    codes("choice", "AR464", "AR375", "IA351", "LN241", "LN444", "LN445", "RD453", "RD493", "RD454", "UD213", "UD332", "UP458", "UP459"),
  ],
  // Design, Business, Technology Management: source timetable and section 2.1 compulsory list.
  "architecture-a6670f399eed": [codes("required", "TU300", "DBT345", "DBT346")],

  // Health curricula: rows below come from their exact faculty/degree sources.
  "allied-health-195fd90acd83": [codes("required",
    "MT338", "MT342", "MT343", "MT344", "MT345", "MT352", "MT364", "MT380", "MT382", "MT384",
    "MT410", "MT432", "MT433", "MT434", "MT440", "MT462", "MT481", "MT491", "MT492", "MT493",
  )],
  "allied-health-d2c692308b76": [
    codes("choice", "TU108", "TU109"),
    codes("required", "EL105", "TU106", "PC207", "TU131", "TU142", "TU100", "PP390", "PP391", "PP392", "PP451", "PP452", "PP490", "PP491"),
  ],
  "allied-health-aa7c52098076": [
    codes("required", "TU100", "TU104", "TU105", "TU106", "MA218", "SC123", "SC125", "SC173", "SC136", "SC186", "EL212", "PY200", "TU156", "AH210", "AH211", "AH212", "MT233", "MT234", "RTM100", "RTM201", "RTM202", "RTM203", "RTM204", "RTM205", "RTM206", "RTM230", "RTM270", "RTM303", "RTM311", "RTM312", "RTM320", "RTM330", "RTM333", "RTM334", "RTM335", "RTM336", "RTM337", "RTM340", "RTM341", "RTM342", "RTM343", "RTM380", "RTM381", "RTM390", "RTM450", "RTM451", "RTM452", "RTM460", "RTM461", "RTM480", "RTM481", "RTM490", "RTM491", "RTM492"),
    codes("choice", "TU101", "TU109", "TU102", "TU108", "TU103", "TU107", "SC111", "AH101", "SC161", "AH102", "SC144", "AH202", "RTM382", "RTM383"),
  ],
  "allied-health-b256ecff5373": [codes("choice", "SN334", "SN339"), codes("required", "BSC360", "BSC461", "BSC462")],
  "allied-health-09c8cb29dbe3": [codes("required", "SN220", "SN311")],
  "allied-health-992087c7606e": [codes("choice",
    "SN314", "SN315", "SN316", "SN317", "SN318", "SN319", "SN320", "SN321", "SN322", "SN323", "SN324", "SN325", "SN326", "SN327", "SN328", "SN329", "SN330", "SN331", "SN332", "SN333", "SN334", "SN335", "SN336", "SN337", "SN338", "SN339",
  )],
  "public-health-797fe519c265": [
    codes("required", "CMH471", "CMH472", "CMH473", "CMH474", "CMH491", "CMH492"),
    codes("elective", "PB356", "PB366", "PB367", "PB368", "PB369", "PB377", "PB386", "PB388", "PB389"),
  ],
  "public-health-acde7991b9d4": [codes("elective", "PB377", "PB386", "PB387", "PB388", "PB389")],
  "medicine-10e158abdddc": [codes("required", "MD561", "MD562", "MD563", "MD564", "MD565", "MD601", "MD611", "MD612", "MD621", "MD622", "MD631", "MD632", "MD641", "MD642", "MD651", "MD661", "MD662")],
  "medicine-d10708f95577": [codes("required", "MD562", "MD563", "MD564", "MD565", "MD601", "MD611", "MD612", "MD621", "MD622", "MD631", "MD632", "MD641", "MD642", "MD651", "MD661", "MD662")],
  "medicine-d0fab11369a9": [codes("elective", "TA496", "TA497", "TA498")],
  "pharmacy-0e098645e572": [
    codes("required", "PM200", "PM231", "PM232", "PM233", "PM234", "PM235", "PM300", "PM330", "PM331", "PM332", "PM333", "PM334", "PM335", "PM336", "PM340", "PM341", "PM342", "PM343", "PM400", "PM401", "PM430", "PM432", "PM433", "PM500"),
    codes("elective", "PMC627", "PMC628", "PMC629", "PMC634", "PMC635", "PMC636", "PMC637", "PMC638", "PMC639", "PMC644", "PMS614", "PMS615", "PMS616", "PMS617", "PMS618", "PMS619", "PMS624", "PMS625", "PMS626", "PMS627", "PMS628", "PMS629"),
    codes("choice", "PM580", "PM590"),
    codes("required", "PMS610", "PMS611"),
  ],
  // DDS-Thai-Course-Specification-2568.pdf pp.4, 11, 17–51; DS694–699 are a one-course professional-elective pool.
  "dentistry-6291fd7042e1": [
    codes("required", "TU100", "TU101", "TU102", "TU103", "TU104", "TU105", "DS101", "SC136", "MD014", "MD015", "MD016", "MD017", "MD024", "MD025", "MD035", "MD036", "MD042", "MD062",
      "DS222", "DS321", "DS322", "DS323", "DS324", "DS421", "DS422", "DS423", "DS621", "DS231", "DS431", "DS622", "DS432", "DS433", "DS434", "DS435", "DS241", "DS242", "DS631", "DS341", "DS342", "DS343", "DS344", "DS345", "DS441", "DS351", "DS442", "DS352", "DS353", "DS354", "DS355", "DS356", "DS357", "DS451", "DS464", "DS465", "DS561", "DS562", "DS563", "DS564", "DS565", "DS566", "DS567", "DS568", "DS569", "DS661", "DS662", "DS663", "DS664", "DS665", "DS666", "DS667", "DS668", "DS669", "DS371", "DS372", "DS471", "DS571", "DS572", "DS671"),
    codes("choice", "DS694", "DS695", "DS696", "DS697", "DS698", "DS699"),
  ],
  // DDS-Bilingual-Course-Details-2568.pdf pp.4, 6–9, 14–54; DS694–699 are a one-course professional-elective pool.
  "dentistry-42e015886aad": [
    codes("choice", "TU100", "TU101", "TU109", "TU102", "TU108", "TU103", "TU107"),
    codes("required", "TU104", "TU105", "CMM202", "CMM103", "CMM104", "CMM332", "CMM333",
      "DS322", "DS323", "DS324", "DS421", "DS422", "DS423", "DS431", "DS621", "DS622", "DS432", "DS433", "DS434", "DS435", "DS241", "DS242", "DS631", "DS341", "DS342", "DS343", "DS344", "DS345", "DS441", "DS351", "DS442", "DS352", "DS353", "DS354", "DS355", "DS356", "DS357", "DS451", "DS464", "DS465", "DS561", "DS562", "DS563", "DS564", "DS565", "DS566", "DS567", "DS568", "DS569", "DS661", "DS662", "DS663", "DS664", "DS665", "DS666", "DS667", "DS668", "DS669", "DS371", "DS372", "DS471", "DS571", "DS572", "DS671"),
    codes("choice", "DS694", "DS695", "DS696", "DS697", "DS698", "DS699"),
  ],
  // Doctor-of-Optometry-Curriculum.pdf pp.5–13; exact year/semester tables distinguish professional requirements from electives.
  "cicm-c6d76b5ca4ac": [
    codes("required", "CMM107", "CMM110", "CMM111", "CMM120", "CMM121", "CMM122", "CMM123", "CMM124", "CMM125", "CMM126", "CMM217", "CMM218", "CMM219", "CMM220", "CMM221", "CMM222", "CMN111", "CMN112", "EL105", "LAS101", "SC186", "EL296", "CMN481", "CMO211", "CMO212", "CMO213", "CMO214", "CMO221", "CMO311", "CMO312", "CMO313", "CMO314", "CMO315", "CMO316", "CMO317", "CMO318", "CMO321", "CMO322", "CMO323", "CMO324", "CMO325", "CMN411", "CMO411", "CMO412", "CMO421", "CMO422", "CMO423", "CMO424", "CMO431", "CMO432", "CMO433", "CMO434", "CMO435", "CMO521", "CMO522", "CMO523", "CMO524", "CMO531", "CMO532", "CMO533", "CMO541", "CMO542"),
    codes("elective", "CMO481", "CMO581", "CMO582"),
  ],
  // Cardiovascular-Thoracic-Technology-Program-Information.pdf pp.5, 20–21.
  "cicm-8fc1000ee7a2": [codes("elective", "CMC192", "CMC491", "CMC492", "CMC493", "CMC494")],
  // Nursing-Bachelor-Current.html professional-course list; Global Studies 2023 curriculum pp.2–4, 24–36.
  // Global Studies minor-specific courses are choices at the degree level.
  "nursing-d825e66320cf": [codes("required", "NS281", "NS282", "NS323", "NS324", "NS325", "NS326", "NS327", "NS391", "NS392", "NS393", "NS394", "NS411", "NS412", "NS421", "NS422", "NS481", "NS482", "NS483", "NS491", "NS492", "NS493", "NS494", "NS495")],
  "global-studies-995257f431b9": [
    codes("required", "EL105", "GS105", "GS103", "GS106", "TU103", "TU107", "TU108", "GS207", "TU222", "GS203", "TU202", "GS209", "TU100", "GS200", "GS201", "GS202", "GS204", "GS205", "GS206", "GS208", "GS210", "GS300", "GS301", "GS302"),
    codes("choice", "GS320", "GS321", "GS322", "GS323", "GS324", "GS330", "GS331", "GS332"),
    codes("elective", "GS352", "GS353", "GS354", "GS355", "GS356", "GS357", "GS358", "GS359", "GS360", "GS550", "GS551"),
  ],
  "development-studies-fcda324e1137": [
    codes("choice", "PCD331", "PCD341", "PCD351", "PCD352", "PCD491", "PCD492", "PCD493", "PCD494"),
    codes("elective", "PCD456"),
  ],
  // PBIC/Curriculum-2023-Thai-Studies-Program.pdf pp.3–4; Chinese-taught courses are elective-only per the source note.
  "pbic-318f75fcdaa2": [
    codes("choice", "CHI326", "CHI327", "CHI368", "CHI369", "CHI375", "CHI376", "CHI445", "CHI465"),
    codes("elective", "CHI405", "CHI406", "CHI407", "CHI408", "CHI409", "CHI415", "CHI475", "CHI488"),
  ],

  // Science and Technology: exact-course maps where the source publishes lists;
  // digit rules are limited to the named prefix and program document.
  "science-1afa0b6ba00a": [codes("required", "TU100"), digits("ASC", "required", [0, 5]), digits("ASC", "elective", [6, 9])],
  "science-298d63ce0961": [codes("required", "SC120")],
  "science-01a5598d73b8": [
    codes("required", "TU100", "TU109", "EL105", "LAS101", "EL295"),
    codes("choice", "TU103", "TU201", "TU260", "TU261", "TU270", "TU271", "TU272", "TU273", "TU274", "TU275", "TU276", "MA211", "CNC303", "CNC304", "CNC403", "CNC404", "SC207"),
  ],
  "science-feec2843f5ef": [codes("elective", "AM456", "AM457", "AM461", "ST246", "ST247")],
  "science-f81ce3e8299f": [
    codes("choice", "CHE106", "CHE107", "CIS104", "CIS105", "CIS106", "CIS107", "CN101", "DE101", "EL115", "EL125", "EL295", "EL296", "FD216", "FD217", "PC280", "SF101", "TU100", "TU101", "TU102", "TU103", "TU106", "TU107", "TU108", "TU109", "TU115", "TU116", "TU156", "TU200", "TU201", "TU202", "TU209", "TU221", "TU222", "TU301", "BT282", "BT284", "CM493"),
    codes("elective", "CM389", "CM466", "CM467", "CM468", "CM477", "CM478", "CM486", "CM487", "CM497"),
  ],
  "science-d0afe55df7c3": [
    codes("required", "EL105", "LAS101", "TU106", "TU108", "TU100", "CS111", "CS251", "CS232", "CS305", "CS213", "CS217", "CS221", "CS222", "CS223", "CS241", "CS242", "CS314", "CS331", "CS332", "CS372"),
    codes("choice", "TU101", "TU109", "TU103", "TU107", "TU201", "TU202", "TU301"),
    codes("elective", "CS341", "CS365", "CS366", "CS246", "CS343", "CS344", "CS345", "CS346", "CS440", "CS371", "CS373", "CS374", "CS224", "CS370", "CS390", "CS480", "CS490"),
  ],
  "science-d91c46418b12": [
    codes("required", "EL105", "LAS101", "TU106", "TU108", "TU100", "CS111", "CS251", "CS232", "CS305", "CS216", "CS233", "CS234", "CS262", "CS263", "CS264", "CS361", "CS362", "CS363", "CS364", "CS367"),
    codes("choice", "TU101", "TU109", "TU103", "TU107", "TU201", "TU202", "TU301"),
    codes("elective", "CS341", "CS365", "CS366", "CS246", "CS343", "CS344", "CS345", "CS346", "CS440", "CS371", "CS373", "CS374", "CS224", "CS370", "CS390", "CS480", "CS490"),
  ],
  "science-13e57637d6a3": [codes("elective", "FD497", "FD498")],
  "science-9c9a707faab9": [
    { ...digits("BT", "elective", [0, 9]), excludeCourseCodes: ["BT281"] },
    codes("elective", "BT427"),
  ],
  "science-d8882ff5dcad": [
    codes("required", "ST422", "ST431"),
    codes("elective", "ST339", "ST347", "ST349", "ST428", "ST437", "ST439", "ST446", "ST447", "ST448", "ST449", "ST467", "ST497"),
  ],
  "science-b54a1bd8bfa1": [codes("choice", "ST351", "ST422", "ST431")],
  "science-52fb4edd143e": [codes("elective", "MA316", "MA317", "MA318", "MA337", "MA338", "MA346", "MA366", "MA367", "MA416", "MA426", "MA436", "MA437", "MA438", "MA447", "MA396")],
  "science-b7117e9447fc": [
    codes("required", "MA334", "MA392", "MA492"),
    codes("elective", "MA306", "MA307", "MA326", "MA336", "MA337", "MA339", "MA347", "MA368", "MA377", "MA408"),
  ],

  // Engineering digit rules confirmed in each individual curriculum source.
  "engineering-e3e243fa0933": [digits("CHE", "required", [0, 5]), digits("CHE", "elective", [6, 9])],
  "engineering-b2d5e011e2d2": [digits("CE", "required", [0, 3]), digits("CE", "elective", [4, 9]), codes("required", "DE390")],
  "engineering-8a2ea443305a": [digits("IE", "required", [0, 4]), digits("IE", "elective", [5, 9])],
  "engineering-06520564d4d4": [digits("EI", "required", [0, 2]), digits("EI", "elective", [3, 9])],

  // Interdisciplinary curricula: source-specific course lists and section choices.
  "interdisciplinary-65ac672f82c5": [
    codes("choice", "TU100", "TU108", "TU155", "TU201"),
    codes("elective", "DSI462", "DSI463", "DSI470", "DSI471", "DSI472", "DSI473", "DSI475", "DSI476", "DSI477"),
    codes("required", "DSI380", "DSI381", "DSI480", "DSI490"),
  ],
  "interdisciplinary-e58d85673e0a": [codes("choice",
    "SI212", "SI221", "SI321",
    "SI213", "SI311", "SI312", "SI211", "SI313", "SI314", "SI315", "SI316", "SI322", "SI323", "SI324", "SI411", "SI412", "SI416", "SI417", "SI421", "SI231", "SI232", "SI233", "SI332", "SI333", "SI334", "SI422", "SI423", "SI424", "SI425", "SI431", "SI433", "SI435", "SI437", "SI241", "SI242", "SI243", "SI251", "SI252", "SI341", "SI342", "SI343", "SI344", "SI346", "SI351", "SI441", "SI443", "DIN110", "DIN210", "DIN211", "DIN212", "DIN310", "DIN320", "DIN321", "DIN322", "DIN323", "DIN324", "DSF121", "DSF141", "DSF143", "ICF142", "ICF302", "ICF313", "ICF314", "ICF316", "ICF341", "ICF413", "SI352", "SI353", "SI354", "SI451", "SI452", "SI453", "SI500", "SI501", "SI502", "SI503",
  )],
  "interdisciplinary-93b27a548160": [
    codes("required", "CI208", "TU243", "CI209", "SI314", "SI325", "SI326", "TU101", "CIS110", "CIS111"),
    codes("choice", "SI424", "SI425", "SI426", "CIS101", "CIS102", "CIS103", "CIS105", "CIS106", "CIS112", "CIS113", "CIS114", "CIS115", "TU106", "CIS109", "TU116", "TU103", "TU143", "CIS104", "CIS107", "TU153", "TU201", "TU209", "CIS108", "TU100", "TU200"),
  ],
  "interdisciplinary-eb94e0a2890c": [
    codes("required", "IP200", "IP201", "IP202", "IP203", "IP301", "IP400", "IP401", "IP402"),
    codes("choice", "IP325", "CIS112", "CIS116", "EL105", "TU100", "TU101", "TU103", "TU106", "TU107", "TU108", "TU109", "TU154", "TU201", "CIS105", "LAS101"),
    codes("elective", "IP388", "IP389", "IP396", "IP397", "IP398", "IP399", "IP446", "IP447", "IP448", "IP456", "IP459", "IP466", "IP467", "IP468", "IP469", "IP476", "IP477", "IP478", "IP479", "IP486", "IP487", "IP488", "IP489", "IP496", "IP497", "IP498", "IP499", "IP546", "IP547", "IP548", "IP449", "IP457", "IP458"),
  ],
  "interdisciplinary-6ed82dbadbb2": [
    codes("required", "IP200", "IP201", "IP202", "IP203", "IP301", "IP400", "IP401", "IP402"),
    codes("choice", "IP325", "CIS112", "CIS116", "EL105", "TU100", "TU101", "TU103", "TU106", "TU107", "TU108", "TU109", "TU154", "TU201", "CIS105", "LAS101"),
    codes("elective", "IP388", "IP389", "IP396", "IP397", "IP398", "IP399", "IP446", "IP447", "IP448", "IP456", "IP459", "IP466", "IP467", "IP468", "IP469", "IP476", "IP477", "IP478", "IP479", "IP486", "IP487", "IP488", "IP489", "IP496", "IP497", "IP498", "IP499", "IP546", "IP547", "IP548", "IP449", "IP457", "IP458"),
  ],
  "interdisciplinary-ef506d43f6ee": [
    digits("IPI", "required", [0, 5]),
    digits("IPI", "elective", [6, 9]),
    codes("required", "IP102"),
    codes("choice", "IP330"),
    codes("choice", "TU200", "TU111"),
  ],

  // Thammasat Business School: each program/major uses its own source sections.
  "business-06b35a75eea2": [
    codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"),
    codes("choice", "TU103", "TU107", "TU109",
      "ER211", "ER311", "ER312", "ER411", "ER422", "IS281", "IS282", "IS312", "IS313", "IS319", "IS361", "IS381", "OM311", "OM313", "OM314", "OM315", "OM316", "AC331", "EC375", "ER313", "IB433", "JC201", "LA348", "LA443", "OM321", "OM324", "OM413", "OM414", "PO309", "SW213", "ES237", "IS461", "OM421", "OM425",
      "IS315", "ER314", "ER321", "HR315", "HR316", "HR317", "HR422", "HR423", "HR424", "LO212", "LO341", "LO342", "LO442", "LO443", "LO444", "RB211", "FN211", "IS361", "IT464", "IB499", "IT499"),
  ],
  "business-f78c3d202bbe": [
    codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"),
    codes("choice", "TU103", "TU107", "TU109",
      "ER211", "ER311", "ER312", "ER411", "ER422", "IS281", "IS282", "IS312", "IS313", "IS319", "IS361", "IS381", "OM311", "OM313", "OM314", "OM315", "OM316", "AC331", "EC375", "ER313", "IB433", "JC201", "LA348", "LA443", "OM321", "OM324", "OM413", "OM414", "PO309", "SW213", "ES237", "IS461", "OM421", "OM425",
      "IS315", "ER314", "ER321", "HR315", "HR316", "HR317", "HR422", "HR423", "HR424", "LO212", "LO341", "LO342", "LO442", "LO443", "LO444", "RB211", "FN211", "IS361", "IT464", "IB499", "IT499"),
  ],
  "business-66068ae47474": [
    codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"),
    codes("choice", "TU103", "TU107", "TU109", "ER211", "ER311", "ER312", "ER411", "ER422", "IS281", "IS282", "IS312", "IS313", "IS319", "IS361", "IS381", "OM311", "OM313", "OM314", "OM315", "OM316", "AC331", "EC375", "ER313", "IB433", "JC201", "LA348", "LA443", "OM321", "OM324", "OM413", "OM414", "PO309", "SW213", "ES237", "IS461", "OM421", "OM425"),
  ],
  "business-ada67408ff9f": [
    codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"),
    codes("choice", "TU103", "TU107", "TU109", "IS315", "LO444", "ER211", "ER311", "ER312", "ER313", "ER314", "ER321", "ER411", "ER422", "HR315", "HR316", "HR317", "HR422", "HR423", "HR424", "LO212", "LO341", "LO342", "LO442", "LO443", "RB211"),
  ],
  "business-19fe22c0870a": [
    codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"),
    codes("choice", "TU103", "TU107", "TU109", "OM314", "OM413", "FN211", "IS361", "IT464", "OM311", "OM321", "OM421", "IB499", "IT499"),
  ],
  "business-76211b8033ef": [codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"), codes("choice", "TU103", "TU107", "TU109")],
  "business-e6d641b5ad2e": [codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"), codes("choice", "TU103", "TU107", "TU109")],
  "business-bfd270c289df": [codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "MK201", "HR201", "IS201", "OM201", "EC213", "EC214", "EL221", "EL321"), codes("choice", "TU103", "TU107", "TU109")],
  "business-a1b0dc37f6cf": [
    codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "FN201", "IS201", "EC213", "EC214", "HR201", "OM201", "EL221", "EL321"),
    codes("choice", "TU103", "TU107", "TU109", "ER211", "ER311", "ER312", "ER411", "ER422", "IS281", "IS282", "IS312", "IS313", "IS319", "IS361", "IS381", "OM311", "OM313", "OM314", "OM315", "OM316", "AC331", "EC375", "ER313", "IB433", "JC201", "LA348", "LA443", "OM321", "OM324", "OM413", "OM414", "PO309", "SW213", "ES237", "IS461", "OM421", "OM425"),
  ],
  "business-9525c8bcfc03": [
    codes("required", "TU100", "TU106", "EL105", "LAS101", "EL125", "EL295", "AC201", "AC202", "FN201", "IS201", "EC213", "EC214", "HR201", "OM201", "EL221", "EL321"),
    codes("choice", "TU103", "TU107", "TU109", "IT211", "IT361", "IB211", "IB321", "RB211", "RB312", "RB313", "RB414", "RB415", "AC311", "AC312", "AC317", "AC411", "AC412", "OM311", "OM313", "OM315", "OM414", "OM422", "HR315", "IS319", "EC311", "EC312", "EC320", "EC325", "EC415", "ST246", "ST247", "ST346", "ST347", "ST349", "ST447"),
  ],
  "business-acc03835fb20": [],
  "business-046f33dcb3d5": [codes("elective",
    "AC295", "AC296", "AC352", "AC395", "AC396", "AC452", "AC492", "AC495", "AC496", "AC499",
    "FN211", "FN281", "FN311", "FN312", "FN313", "FN314", "FN351", "FN411", "FN412", "FN422", "FN423", "FN424", "FN451", "FN452", "FN453", "FN454", "FN455", "FN456", "FN461", "FN471", "FN472",
    "IS281", "IS282", "IS311", "IS312", "IS313", "IS314", "IS315", "IS317", "IS318", "IS319", "IS361", "IS381", "IS411", "IS415", "IS461", "IS462", "IS467", "IS482",
    "OM315", "OM323", "OM412", "OM424", "RB211", "RB212", "RB312", "RB332",
    "BA321", "BA322", "BA331", "BA332", "BA333", "BA334", "BA336", "BA337", "BA338", "BA339", "BA340", "BA341", "BA342", "BA343", "BA344", "BA345", "BA346", "BA347", "BA348",
  )],
  "business-a494962702dc": [codes("elective", "BA321", "BA322", "BA331", "BA332", "BA333", "BA334", "BA336", "BA337", "BA338", "BA339", "BA340", "BA341", "BA342", "BA343", "BA344", "BA345", "BA346", "BA347", "BA348", "RB211", "RB212")],
  "business-b27c023992bb": [
    codes("required", "BI201", "BI202", "BI203", "BI204", "BI301", "BI302", "BI303", "BI304", "BI305", "BI306", "BI401", "BI402", "BI315", "AI211", "AI311", "AI312", "AI313", "AI314", "AI315", "AI411", "AI439"),
  ],
  "business-aa0e020f3dcd": [codes("choice", "BI322", "BI323", "BI324", "BI325")],
  "business-b3f8d2dc3445": [codes("choice", "BI322", "BI323", "BI324", "BI325")],
  "economics-29f0bed123fa": [
    codes("choice", "EC432", "EC433", "EC434", "EC435", "EC439", "EC441", "EC442", "EC443", "EC444", "EC449", "EC451", "EC452", "EC531", "EC532", "EC541", "EC542", "EC459", "EC461", "EC462", "EC463", "EC464", "EC465", "EC467", "EC468", "EC469", "EC470", "EC471", "EC551", "EC552", "EC561", "EC562", "EC472", "EC473", "EC474", "EC475", "EC476", "EC479", "EC481", "EC482", "EC483", "EC484", "EC486", "EC571", "EC572", "EC573", "EC574", "EC489", "EC490", "EC491", "EC492", "EC493", "EC499", "EC581", "EC582", "EC591", "EC592", "EC477", "EC500"),
    codes("elective", "EC301", "EC302", "EC340", "EC341", "EC351", "EC361", "EC362", "EC363", "EC364", "EC365", "EC375", "EC376", "EC380", "EC381", "EC382", "EC383", "EC390"),
  ],
  "economics-2d0c081b86cc": [],

  // Law: the same LA code may have different meaning by selected specialization.
  "law-18befcfbddba": [
    codes("required", "LB100", "LB101", "LB130", "LB141", "LB200", "LB201", "LB202", "LB210", "LB211", "LB250", "LB260", "LB290", "LB310", "LB390"),
    codes("choice", "CIS107", "DX100", "LB113", "LB115", "TU100", "TU103", "TU107", "TU108", "TU200", "TU201", "TU240",
      "LB213", "LB214", "LB223", "LB233", "LB243", "LB263", "LB305", "LB313", "LB314", "LB315", "LB316", "LB317", "LB318", "LB319", "LB323", "LB324", "LB325", "LB326", "LB327", "LB328", "LB329", "LB343", "LB353", "LB354", "LB355", "LB356", "LB357", "LB358", "LB363", "LB364", "LB365", "LB366", "LB367", "LB368", "LB373", "LB374", "LB376", "LB383", "LB384", "LB385", "LB386", "LB387", "LB388", "LB395", "LB396", "LB413", "LB414", "LB415", "LB416", "LB417", "LB418", "LB419", "LB423", "LB424", "LB425", "LB453", "LB463", "LB464", "LB483", "LB493",
      "LB199", "LB203", "LB215", "LB234", "LB293", "LB294", "LB295", "LB296", "LB297", "LB298", "LB299", "LB303", "LB304", "LB306", "LB375", "LB393", "LB394", "LB397", "LB404", "LB494", "LB495"),
  ],
  "law-847d8d25bfdf": [codes("required", "LA360", "LA362", "LA390", "LA391", "LA460"), codes("choice", "LA470", "LA471", "LA472")],
  "law-93b780c4a1fb": [codes("required", "LA360", "LA362", "LA390", "LA391", "LA460"), codes("choice", "LA470", "LA471", "LA472")],

  // Political Science choice pools are different for each Thai major.
  "political-science-c59123a7db69": [codes("choice", "PO375", "PO376", "PO383", "PO384", "PO385", "PO386", "PO387", "PO389", "PO474", "PO476", "PO478", "PO479", "PO488", "PO489", "PO496")],
  "political-science-5de206cd398f": [codes("choice", "PO409", "PO414", "PO415", "PO418", "PO424", "PO425", "PO426", "PO427", "PO428", "PO434", "PO438", "PO439", "PO523", "PO539")],
  "political-science-0e6dd93aec31": [codes("choice", "PO272", "PO463", "PO467", "PO468", "PO569")],

  // Sociology & Anthropology: source-wide elective pool is department codes only;
  // explicit common/core and concentration options take precedence over the pool.
  "sociology-454c741b4a3d": [
    codes("required", "SO201", "SO216", "SO401", "AN201", "AN310", "SA110", "SA211", "SA419", "EL281"),
    codes("choice", "SO310", "SO312", "SO210", "SO240", "SO321", "SO331", "SO350", "AN241", "AN251", "AN311", "AN226", "AN322", "AN361", "AN420", "AN424", "AN242", "AN243", "AN321", "AN333", "AN345", "AN421", "AN443", "GE121", "PY200", "EC210", "EC214", "PO211", "JC200", "JC210", "TU121"),
    { category: "elective", codePrefix: "SO" },
    { category: "elective", codePrefix: "AN" },
    { category: "elective", codePrefix: "SA" },
  ],
  "sociology-031a436556ef": [
    codes("required", "AN201", "SO201", "SA211"),
    codes("choice", "EL105", "LAS101", "TU102", "TU103"),
  ],
};

/** Exact source-backed course rows that the extractor missed or misread in a typed plan table. */
export const COURSE_TYPE_ADDITIONS_BY_PROGRAM: Record<string, SourceCourseAddition[]> = {
  // Eligibility: PBIC's Chinese Studies structure and Business Law handbook.
  // The explicit 3-credit LAS101 row is in Medical Technology PDF p.4.
  "pbic-b25255f368ff": [{
    code: "LAS101", nameTh: "การคิด อ่าน และเขียนอย่างมีวิจารณญาณ",
    nameEn: "Critical Thinking, Reading, and Writing", credits: 3, category: "choice",
    groupTh: "1.2 หมวดสุนทรียะและทักษะการสื่อสาร", groupEn: "Aesthetics and communication",
    page: 4, sourceDocument: "Allied-Health/BSc-Medical-Technology-Current.pdf",
  }],
  "law-18befcfbddba": [{
    code: "LAS101", nameTh: "การคิด อ่าน และเขียนอย่างมีวิจารณญาณ",
    nameEn: "Critical Thinking, Reading, and Writing", credits: 3, category: "choice",
    groupTh: "1.2 - หมวดสุนทรียะและทักษะการสื่อสาร", groupEn: "Aesthetics and communication",
    page: 4, sourceDocument: "Allied-Health/BSc-Medical-Technology-Current.pdf",
  }],
  // Physical PDF p. 23, §2.3: choose either the complete two-course project route or co-op route.
  "science-01a5598d73b8": [
    {
      code: "CNC303",
      nameTh: "โครงงานพิเศษ 1",
      nameEn: "Special Projects 1",
      credits: 2,
      category: "choice",
      groupTh: "โครงงานพิเศษหรือสหกิจศึกษา (เลือกหนึ่งเส้นทาง 6 หน่วยกิต)",
      groupEn: "Special project or co-op route (choose one 6-credit route)",
      optionGroupTh: "แผนโครงงานพิเศษ",
      optionGroupEn: "Special project route",
      page: 23,
    },
    {
      code: "CNC403",
      nameTh: "โครงงานพิเศษ 2",
      nameEn: "Special Projects 2",
      credits: 4,
      category: "choice",
      groupTh: "โครงงานพิเศษหรือสหกิจศึกษา (เลือกหนึ่งเส้นทาง 6 หน่วยกิต)",
      groupEn: "Special project or co-op route (choose one 6-credit route)",
      optionGroupTh: "แผนโครงงานพิเศษ",
      optionGroupEn: "Special project route",
      page: 23,
    },
    {
      code: "CNC304",
      nameTh: "สหกิจศึกษา 1",
      nameEn: "Co-operative Education 1",
      credits: 2,
      category: "choice",
      groupTh: "โครงงานพิเศษหรือสหกิจศึกษา (เลือกหนึ่งเส้นทาง 6 หน่วยกิต)",
      groupEn: "Special project or co-op route (choose one 6-credit route)",
      optionGroupTh: "แผนสหกิจศึกษา",
      optionGroupEn: "Co-operative Education route",
      page: 23,
    },
    {
      code: "CNC404",
      nameTh: "สหกิจศึกษา 2",
      nameEn: "Co-operative Education 2",
      credits: 4,
      category: "choice",
      groupTh: "โครงงานพิเศษหรือสหกิจศึกษา (เลือกหนึ่งเส้นทาง 6 หน่วยกิต)",
      groupEn: "Special project or co-op route (choose one 6-credit route)",
      optionGroupTh: "แผนสหกิจศึกษา",
      optionGroupEn: "Co-operative Education route",
      page: 23,
    },
  ],
};

export const COURSE_TYPE_EXCLUSIONS_BY_PROGRAM: Record<string, string[]> = {
  "fine-arts-45aec0bdff56": ["ISCFA2022"],
  "fine-arts-dcd7ee987ff5": ["TFD102", "TU116", "ISCFA2022", "OTD1401", "WMD1101", "WMD1201", "WMD1502", "EQD1001", "EQD1502", "FDD1001", "FDD1301", "MFD1501", "WMD1401", "DRD1001", "EQD1004", "EQD1101", "EQD1102", "EQD1401", "DBD1001", "DWD1001"],
  "fine-arts-c7ab0c559880": ["ASEDAS2022", "IADCE2020", "ANBD2022", "SILPA2022", "SILPA2023"],
  "fine-arts-7384647700c1": ["TU116"],
  "fine-arts-ebf62fa28284": ["TU116", "FDS221"],
  "liberal-arts-526ab5c3c137": ["KO171"],
  "fine-arts-8ad7d1ab227d": ["TH228", "TH238", "TH248", "TH249", "TH289", "TH348", "TH349", "TH368", "TH389"],
  "allied-health-195fd90acd83": ["AH201", "AH207", "AH230", "AH231"],
  "allied-health-d2c692308b76": ["AH203", "AH204", "AH206"],
  "allied-health-aa7c52098076": ["TU050"],
  "medicine-10e158abdddc": ["MD017", "MD021", "MD022", "MD023", "MD024", "MD025", "MD031", "MD032", "MD033", "MD034", "MD035", "MD041", "MD042", "MD043", "MD044", "MD045", "MD051", "MD062", "MD081", "MD082", "MD083", "BNT162"],
  "medicine-d10708f95577": ["AZD1222", "BNT162"],
  "medicine-d0fab11369a9": ["RAW264"],
  "pharmacy-0e098645e572": ["PM217", "PM218", "PM237", "PM238"],
  "business-046f33dcb3d5": ["LA336", "EC426", "BA335"],
  "business-06b35a75eea2": ["EC426"],
  "business-f78c3d202bbe": ["EC426"],
  "business-76211b8033ef": ["EC426"],
  "business-9525c8bcfc03": ["EC426"],
  "law-847d8d25bfdf": ["LA209", "LA239", "LA249"],
  "law-93b780c4a1fb": ["LA209", "LA239", "LA249"],
  "economics-29f0bed123fa": ["TU155", "EC214", "EC210", "EC213"],
  "science-feec2843f5ef": ["APAM2020", "UAMC2019", "AMM2021", "MA218", "MA313"],
  "science-f81ce3e8299f": ["JDIE2022", "MARCH2021", "PACCON2020", "SC123"],
  "science-d0afe55df7c3": ["IEEE802", "ICSEC2021", "KST2019", "CARD2018", "ICSEC2022", "ISEEIE2021", "AICCC2019", "NLP2018", "CON2020", "GCCE2017"],
  "science-d91c46418b12": ["IEEE802", "ICSEC2021", "KST2019", "CARD2018", "ICSEC2022", "ISEEIE2021", "AICCC2019", "NLP2018", "CON2020", "GCCE2017"],
  "science-9c9a707faab9": ["FIKU018", "TISTR8263", "TISTR8580", "TISTR8236", "TISTR053", "ISSI2021", "BT281", "MA219"],
  "science-d8882ff5dcad": ["AMM2022", "ASTC2021", "SPUCON2021", "SPUCON2022", "SPUCON2020", "ASTC2019", "ICEL2019", "ASMDA2019", "ICAS2022", "MU2020", "AMM2019", "AM321", "TU155"],
  "science-b54a1bd8bfa1": ["AM321", "TU155"],
  "science-52fb4edd143e": ["ICEL2019", "NSCIC2022", "APAM2020", "APAM2022"],
  "science-b7117e9447fc": ["ICEL2019", "NSCIC2022", "APAM2020", "APAM2022"],
  "engineering-e3e243fa0933": ["CHE203", "CHE211", "CHE270", "CHE281", "CHE375", "ISO5000", "ISO9000"],
  "engineering-0edafac2c4cc": ["CN391", "CN392"],
  "engineering-8a2ea443305a": ["IE252", "IE304", "IE310", "IE314", "IE374"],
  "engineering-650e4ffbc855": ["CE490"],
  "engineering-6ae172b33e83": ["LE203", "LE207", "LE209", "LE326"],
  "engineering-fa99fe0b64e2": ["ME290", "ME291", "ME390", "ME391"],
  "interdisciplinary-e58d85673e0a": ["NCCIT2021"],
  "interdisciplinary-93b27a548160": ["NCCIT2021"],
  "interdisciplinary-eb94e0a2890c": ["CALL2023", "ICCA2023"],
  "interdisciplinary-6ed82dbadbb2": ["CALL2023", "ICCA2023"],
  "interdisciplinary-ef506d43f6ee": ["IP549"],
};

/** Source rows to drop when they are duplicate tables or extracted text, not degree-plan courses. */
export type SourceCourseRowExclusion = { code: string; page?: number; pageRange?: [number, number] };

const rowsOnPages = (pageRange: [number, number], ...courseCodes: string[]): SourceCourseRowExclusion[] =>
  courseCodes.map((code) => ({ code, pageRange }));

export const COURSE_TYPE_ROW_EXCLUSIONS_BY_PROGRAM: Record<string, SourceCourseRowExclusion[]> = {
  // Theatre PDF comparison-table artifacts; the later Appendix 6 GE entries remain valid choices.
  "fine-arts-dcd7ee987ff5": [
    { code: "GTS231", page: 104 },
    { code: "GTS123", page: 106 },
    { code: "GTS101", page: 109 },
  ],
  // The math PDFs append course equivalency tables that are not part of the degree plan.
  "science-52fb4edd143e": [
    ...rowsOnPages([23, 23], "AM101", "AM102", "AM151", "SC142"),
    ...rowsOnPages([124, 128],
      "MA111", "MA112", "MA113", "MA208", "MA209", "MA211", "MA212", "MA213", "MA214", "MA216", "MA217", "MA218", "MA219", "MA221", "MA251", "MA252", "MA313", "MA315", "MA327", "MA331", "MA332", "MA333", "MA351", "MA377", "MA391", "MA412", "MA456", "MA356", "MA376", "MA378", "MA379", "MA392", "MA491", "MA306", "MA307", "MA326", "MA336", "MA339", "MA347", "MA368", "MA446", "MA457", "MA458", "MA459", "MA476", "MA477", "MA478", "MA479", "MA408"),
  ],
  "science-b7117e9447fc": [
    ...rowsOnPages([23, 23], "AM101", "AM102", "AM151", "SC142"),
    ...rowsOnPages([124, 128],
      "MA111", "MA112", "MA113", "MA208", "MA209", "MA211", "MA212", "MA213", "MA214", "MA216", "MA217", "MA218", "MA219", "MA221", "MA251", "MA252", "MA313", "MA315", "MA316", "MA317", "MA318", "MA327", "MA331", "MA332", "MA333", "MA351", "MA391", "MA412", "MA456", "MA338", "MA346", "MA356", "MA366", "MA367", "MA376", "MA378", "MA379", "MA396", "MA416", "MA426", "MA436", "MA438", "MA447", "MA491", "MA437", "MA446", "MA457", "MA458", "MA459", "MA476", "MA477", "MA478", "MA479"),
  ],
};

export type PlannerRanking = {
  id: string;
  label: string;
  detail?: string;
  count: number;
};

export type PlannerAnalytics = {
  generatedAt: string;
  nextRefreshAt: string;
  scope: {
    coverage: "all";
    schedules: number;
    accounts: number;
    unreadableSchedules: number;
  };
  summary: {
    nonemptyPlans: number;
    uniqueCourses: number;
    courseSelections: number;
    averageCourses: number;
    profilesWithFaculty: number;
  };
  courses: PlannerRanking[];
  faculties: PlannerRanking[];
  programs: PlannerRanking[];
  campuses: PlannerRanking[];
  studyYears: PlannerRanking[];
  terms: PlannerRanking[];
  languages: PlannerRanking[];
  latestSaves: { date: string; count: number }[];
};

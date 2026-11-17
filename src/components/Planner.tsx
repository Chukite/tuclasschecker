"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  CircleHelp,
  Clock3,
  Filter,
  FileInput,
  Heart,
  KeyRound,
  Languages,
  Lightbulb,
  LoaderCircle,
  MapPin,
  Redo2,
  Repeat2,
  Trash2,
  Undo2,
  X,
  Radio,
} from "lucide-react";
import AuthMenu from "@/components/AuthMenu";
import AcknowledgementModal from "@/components/AcknowledgementModal";
import CustomSelect from "@/components/CustomSelect";
import { DeferredMount, MotionPresence, useLayoutMotion, useMotionScene } from "@/components/Motion";
import { NotificationBanners, NotificationCenter, usePublicNotifications } from "@/components/PublicNotifications";
import { ScheduleSkeleton } from "@/components/PlannerSkeleton";
import SiteNavbar from "@/components/SiteNavbar";
import ThemeToggle from "@/components/ThemeToggle";
import { DonorShoutouts } from "@/components/SupporterFeedback";
import {
  DEFAULT_TIMETABLE_STYLE,
  createUserJwt,
  getCurrentUser,
  loadCloudSchedule,
  readCampusPreference,
  readRealtimeSyncPreference,
  readTimetableStyle,
  saveCloudSchedule,
  subscribeScheduleRealtime,
  type AuthUser,
  type TimetableStyle,
} from "@/lib/appwrite";
import { CAMPUSES, type CampusFilter, type CampusId } from "@/lib/campus";
import { isRealtimeSyncEnabled } from "@/lib/realtime-sync-flag";
import { loadCurriculumCatalog } from "@/lib/curriculum-client";
import { createICalendar } from "@/lib/ical";
import { courseNeedsQuotaCheck, findConflicts, parseExams, parseMeetings } from "@/lib/schedule";
import { courseSectionKey, findSectionRecommendations } from "@/lib/section-recommendations";
import {
  parsePlanTerm,
  parsePlanYear,
  readLocalSchedule,
  restoreCourses,
  scopedStorageKey,
  setActiveLocalOwner,
  writeLocalSchedule,
} from "@/lib/schedule-storage";
import { type Course, type ExemptedCourse, type Language, type PlannedCourse } from "@/lib/types";
import { plannerCopy } from "@/lib/planner-copy";
import PlannerExportActions from "./PlannerExportActions";
import PlannerSearchFields, { PlannerSearchButton } from "./PlannerSearchFields";
import PlannerCourseResult from "./PlannerCourseResult";
import PlannerTimetable from "./PlannerTimetable";
import { PlannerCredits, PlannerPlanControls, PlannerStatus, PlannerEmptySchedule } from "./PlannerPlanControls";
import styles from "./Planner.module.css";

const FeedbackModal = dynamic(() => import("@/components/FeedbackModal"), { ssr: false });
const HowToModal = dynamic(() => import("@/components/HowToModal"), { ssr: false });
const ScheduleSeedModal = dynamic(() => import("@/components/ScheduleSeedModal"), { ssr: false });

const COURSE_COLORS = ["#A61D3F", "#165D73", "#6C4B93", "#B66416", "#297052", "#91545F", "#3F5F9A"];
const DAYS_TH = ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"];
const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const START_MINUTES = 7 * 60;
const END_MINUTES = 23 * 60;
const MAX_TERM_CREDITS = 22;
const SUGGESTION_MIN_LENGTH = 2;
const SEARCH_LEVELS = {
  all: "all",
  regular: "ปริญญาตรี โครงการปกติ",
  special: "ปริญญาตรี โครงการพิเศษ",
  siit: "ปริญญาตรี SIIT",
} as const;
const CLOUD_SAVE_DEBOUNCE_MS = 2_500;
const HISTORY_LIMIT = 20;
const HOW_TO_STORAGE_KEY = "tu-class-check-hide-how-to";

type CourseSuggestion = Pick<Course, "id" | "academicYear" | "semester" | "code" | "nameTh" | "nameEn" | "section" | "studyTime">;
type CurriculumProgramOption = { id: string; facultyId: string; nameTh: string; nameEn: string };
const ACKNOWLEDGEMENT_STORAGE_PREFIX = "tu-class-check-acknowledged";
const TIMELINE_HOURS = (END_MINUTES - START_MINUTES) / 60;

function redirectIfMaintenance(response: Response) {
  if (response.status !== 503 || response.headers.get("X-TUCC-Maintenance") !== "1") return false;
  window.location.assign("/under-update");
  return true;
}
const START_TIME_OPTIONS = Array.from({ length: TIMELINE_HOURS }, (_, index) => START_MINUTES + index * 60);
const END_TIME_OPTIONS = Array.from({ length: TIMELINE_HOURS }, (_, index) => START_MINUTES + (index + 1) * 60);

function formatTime(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:00`;
}

function sectionProgramLabel(course: Pick<Course, "levelName">, language: Language) {
  const level = course.levelName?.toLowerCase() || "";
  if (level.includes("siit")) return "SIIT";
  if (level.includes("พิเศษ") || level.includes("special")) return language === "th" ? "โครงการพิเศษ" : "Special";
  if (level.includes("ปกติ") || level.includes("regular")) return language === "th" ? "โครงการปกติ" : "Regular";
  return "";
}

function educationLevelForProgram(program: CurriculumProgramOption | undefined) {
  if (!program) return SEARCH_LEVELS.all;
  const programName = `${program.nameTh} ${program.nameEn}`;
  if (program.facultyId === "siit" || /\bsiit\b/i.test(programName)) return SEARCH_LEVELS.siit;
  if (/โครงการพิเศษ|special program/i.test(programName)) return SEARCH_LEVELS.special;
  return SEARCH_LEVELS.regular;
}

function courseName(course: Pick<Course, "nameTh" | "nameEn">, language: Language) {
  return (language === "th" ? course.nameTh : course.nameEn) || course.nameTh || course.nameEn || "";
}

function isSectionQuery(value: string) {
  return /^\d+$/.test(value.trim());
}

function isAbortError(error: unknown) {
  return error instanceof Error && error.name === "AbortError";
}

function plannedCourseKey(course: PlannedCourse) {
  return `${course.planYear}:${course.planTerm}:${course.code}`;
}

function cloudScheduleSignature(
  courses: PlannedCourse[],
  exemptedCourses: ExemptedCourse[],
  activePlanYear: PlannedCourse["planYear"],
  activePlanTerm: PlannedCourse["planTerm"],
  language: Language,
) {
  return JSON.stringify([courses, exemptedCourses, activePlanYear, activePlanTerm, language]);
}

function localOwnerKey(userId?: string) {
  return userId ? `user:${userId}` : "guest";
}

// One undo step. The active year and term ride along with the courses so that
// undoing an edit also returns the planner to the term the edit was made in.
type ScheduleSnapshot = {
  courses: PlannedCourse[];
  exemptedCourses: ExemptedCourse[];
  planYear: PlannedCourse["planYear"];
  planTerm: PlannedCourse["planTerm"];
};

function snapshotSignature(snapshot: ScheduleSnapshot) {
  return JSON.stringify([snapshot.courses, snapshot.exemptedCourses, snapshot.planYear, snapshot.planTerm]);
}

type PlannerConfirmAction =
  | { kind: "replace"; incoming: Course; existing: PlannedCourse }
  | { kind: "duplicate"; incoming: Course; existing: PlannedCourse }
  | { kind: "restoreExempted"; incoming: Course; existing: ExemptedCourse }
  | { kind: "remove"; course: PlannedCourse }
  | { kind: "removeExempted"; course: ExemptedCourse }
  | { kind: "clear" };


const DEVICE_ID_KEY = "tu-class-check:device-id";
function getOrCreateDeviceId(): string {
  if (typeof window === "undefined") return "browser-device";
  try {
    let id = window.localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `device-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      window.localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return "fallback-device";
  }
}

export default function Planner() {
  const [language, setLanguage] = useState<Language>("th");
  const publicNotifications = usePublicNotifications();
  const [year, setYear] = useState(2569);
  const [activePlanYear, setActivePlanYear] = useState<PlannedCourse["planYear"]>(1);
  const [activePlanTerm, setActivePlanTerm] = useState<1 | 2 | 3>(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [results, setResults] = useState<Course[]>([]);
  const [resultsYear, setResultsYear] = useState<number | null>(null);
  const [courseSuggestions, setCourseSuggestions] = useState<CourseSuggestion[]>([]);
  const [selected, setSelected] = useState<PlannedCourse[]>([]);
  const [exemptedCourses, setExemptedCourses] = useState<ExemptedCourse[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [pendingConfirmAction, setPendingConfirmAction] = useState<PlannerConfirmAction | null>(null);
  const [isResultsExpanded, setIsResultsExpanded] = useState(false);
  const [sectionsByCourse, setSectionsByCourse] = useState<Record<string, Course[]>>({});
  const [sectionPickerCourse, setSectionPickerCourse] = useState<string | null>(null);
  // Keyed rather than held by object or id: switching section swaps the course
  // for a different row with a new id, and the open detail has to survive that.
  const [detailCourseKey, setDetailCourseKey] = useState<string | null>(null);
  const [isDetailPickerOpen, setIsDetailPickerOpen] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [hasCloudLoadSettled, setHasCloudLoadSettled] = useState(false);
  const [syncState, setSyncState] = useState<"local" | "saving" | "saved" | "error">("local");
  const [showSeedModal, setShowSeedModal] = useState(false);
  const [showHowToModal, setShowHowToModal] = useState(false);
  const [showAcknowledgementModal, setShowAcknowledgementModal] = useState(false);
  const [hasResolvedAcknowledgement, setHasResolvedAcknowledgement] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [dontShowHowToAgain, setDontShowHowToAgain] = useState(false);
  const [seedModalMode, setSeedModalMode] = useState<"export" | "import">("export");
  const [showCalendarModal, setShowCalendarModal] = useState(false);
  const [calendarStart, setCalendarStart] = useState("");
  const [calendarEnd, setCalendarEnd] = useState("");
  const [calendarExportError, setCalendarExportError] = useState("");
  const [campusPreference, setCampusPreference] = useState<CampusId | null>(null);
  const [realtimeSync, setRealtimeSync] = useState(false);
  const [realtimeNotice, setRealtimeNotice] = useState<string | null>(null);
  const [timetableStyle, setTimetableStyle] = useState<TimetableStyle>(DEFAULT_TIMETABLE_STYLE);
  const [past, setPast] = useState<ScheduleSnapshot[]>([]);
  const [future, setFuture] = useState<ScheduleSnapshot[]>([]);
  const [searchDayFilters, setSearchDayFilters] = useState<number[]>([]);
  const [searchCampusFilter, setSearchCampusFilter] = useState<CampusFilter>("all");
  const [levelFilterOverride, setLevelFilterOverride] = useState<{ profileKey: string; value: string } | null>(null);
  const [curriculumPrograms, setCurriculumPrograms] = useState<CurriculumProgramOption[] | null>(null);
  const [searchStartFilter, setSearchStartFilter] = useState(START_MINUTES);
  const [searchEndFilter, setSearchEndFilter] = useState(END_MINUTES);
  const scheduleRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const selectedGridRef = useRef<HTMLDivElement>(null);
  useMotionScene(sceneRef);
  const cloudSaveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const cloudOwner = useRef<string | null>(null);
  const lastCloudSnapshot = useRef<string | null>(null);
  const localOwner = useRef(localOwnerKey());
  const lastLocalSnapshot = useRef<string | null>(null);
  const syncGeneration = useRef(0);
  const activeSearchController = useRef<AbortController | null>(null);
  const activeSearchId = useRef(0);
  const coursePrefillHandled = useRef(false);
  const acknowledgementOwner = useRef<string | null>(null);
  const previousSnapshot = useRef<ScheduleSnapshot | null>(null);
  const t = plannerCopy[language];
  const semester = activePlanTerm;
  const selectedMajorId = user?.prefs?.majorId?.trim() || null;
  const selectedFacultyId = user?.prefs?.facultyId?.trim() || null;
  const levelFilterProfileKey = `${user?.$id ?? "guest"}:${selectedFacultyId ?? ""}:${selectedMajorId ?? ""}`;
  const majorDefaultLevelFilter = useMemo(() => {
    if (!selectedMajorId || !curriculumPrograms) return SEARCH_LEVELS.all;
    const program = curriculumPrograms.find((candidate) => candidate.id === selectedMajorId
      && (!selectedFacultyId || candidate.facultyId === selectedFacultyId));
    return educationLevelForProgram(program);
  }, [curriculumPrograms, selectedFacultyId, selectedMajorId]);
  const searchLevelFilter = levelFilterOverride?.profileKey === levelFilterProfileKey
    ? levelFilterOverride.value
    : majorDefaultLevelFilter;
  const isSectionSearch = isSectionQuery(searchTerm);
  // A signed-in user's saved campus becomes the resting value of the filter:
  // pre-selected on load and restored by "reset filters", but never enforced.
  const defaultCampusFilter: CampusFilter = campusPreference ?? "all";
  const detailCourse = detailCourseKey
    ? selected.find((course) => plannedCourseKey(course) === detailCourseKey) ?? null
    : null;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const guest = readLocalSchedule(undefined, true);
      const guestSignature = cloudScheduleSignature(
        guest.courses,
        guest.exemptedCourses ?? [],
        guest.activePlanYear,
        guest.activePlanTerm,
        guest.language,
      );
      localOwner.current = localOwnerKey();
      lastLocalSnapshot.current = guestSignature;
      // Complete migration from the old unscoped keys in one place. This only
      // ever writes into the guest namespace.
      writeLocalSchedule(undefined, guest, guest.updatedAt || Date.now());
      setSelected(guest.courses);
      setExemptedCourses(guest.exemptedCourses ?? []);
      setLanguage(guest.language);
      setActivePlanYear(guest.activePlanYear);
      setActivePlanTerm(guest.activePlanTerm);
      resetHistory({
        courses: guest.courses,
        exemptedCourses: guest.exemptedCourses ?? [],
        planYear: guest.activePlanYear,
        planTerm: guest.activePlanTerm,
      });
      const hasHiddenHowTo = window.localStorage.getItem(HOW_TO_STORAGE_KEY) === "true";
      setDontShowHowToAgain(hasHiddenHowTo);
      setHasLoaded(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  // Load the small public catalog only after an account has a saved major.
  useEffect(() => {
    let cancelled = false;
    if (!selectedMajorId) return;

    void loadCurriculumCatalog().then(({ programs }) => {
      if (!cancelled) setCurriculumPrograms(programs);
    }).catch(() => undefined);

    return () => { cancelled = true; };
  }, [selectedMajorId]);

  // Every schedule edit lands in these three pieces of state, whoever made it,
  // so recording history here covers all of them without wrapping each setter.
  // Undo, redo and account switches pre-set previousSnapshot to the state they
  // are about to install, which reads here as "no change" and records nothing.
  useEffect(() => {
    if (!hasLoaded) return;
    const snapshot: ScheduleSnapshot = { courses: selected, exemptedCourses, planYear: activePlanYear, planTerm: activePlanTerm };
    const previous = previousSnapshot.current;
    previousSnapshot.current = snapshot;
    if (!previous || snapshotSignature(previous) === snapshotSignature(snapshot)) return;

    setPast((current) => [...current, previous].slice(-HISTORY_LIMIT));
    setFuture([]);
  }, [selected, exemptedCourses, activePlanYear, activePlanTerm, hasLoaded]);

  useEffect(() => {
    if (!hasLoaded || isAuthLoading) return;
    const owner = user?.$id || "guest";
    if (acknowledgementOwner.current === owner) return;
    const key = `${ACKNOWLEDGEMENT_STORAGE_PREFIX}:${owner}`;
    acknowledgementOwner.current = owner;
    const frame = window.requestAnimationFrame(() => {
      if (window.localStorage.getItem(key) === "true") {
        setShowAcknowledgementModal(false);
        setShowHowToModal((alreadyOpen) => alreadyOpen || !window.localStorage.getItem(HOW_TO_STORAGE_KEY));
      } else {
        setShowHowToModal(false);
        setShowAcknowledgementModal(true);
      }
      setHasResolvedAcknowledgement(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [hasLoaded, isAuthLoading, user]);

  useEffect(() => {
    if (!showCalendarModal) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setShowCalendarModal(false);
      setCalendarExportError("");
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [showCalendarModal]);

  useEffect(() => {
    if (!detailCourseKey) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCourseDetail();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [detailCourseKey]);

  useEffect(() => () => {
    activeSearchId.current += 1;
    activeSearchController.current?.abort();
    activeSearchController.current = null;
  }, []);

  useEffect(() => {
    if (!hasLoaded) return;
    const ownerId = user?.$id;
    if (localOwner.current !== localOwnerKey(ownerId)) return;

    const signature = cloudScheduleSignature(selected, exemptedCourses, activePlanYear, activePlanTerm, language);
    if (signature === lastLocalSnapshot.current) return;

    // Local storage is the durable first layer. This effect is intentionally
    // independent of cloud readiness and runs before the cloud-save effect.
    writeLocalSchedule(ownerId, {
      courses: selected,
      exemptedCourses,
      activePlanYear,
      activePlanTerm,
      language,
    });
    lastLocalSnapshot.current = signature;
  }, [selected, exemptedCourses, activePlanYear, activePlanTerm, language, hasLoaded, user]);

  async function synchronizeUser(nextUser: AuthUser) {
    setHasResolvedAcknowledgement(false);
    const accountId = nextUser.$id;
    const generation = syncGeneration.current + 1;
    syncGeneration.current = generation;
    cloudOwner.current = accountId;
    lastCloudSnapshot.current = null;
    setHasCloudLoadSettled(false);
    const accountLocal = readLocalSchedule(accountId);
    const accountLocalSignature = cloudScheduleSignature(
      accountLocal.courses,
      accountLocal.exemptedCourses ?? [],
      accountLocal.activePlanYear,
      accountLocal.activePlanTerm,
      accountLocal.language,
    );
    localOwner.current = localOwnerKey(accountId);
    lastLocalSnapshot.current = accountLocalSignature;
    setActiveLocalOwner(accountId);
    setUser(nextUser);
    // Switch to this account's local namespace before waiting for Appwrite.
    // An account with no local data starts empty; guest data is never reused.
    setSelected(accountLocal.courses);
    setExemptedCourses(accountLocal.exemptedCourses ?? []);
    setActivePlanYear(accountLocal.activePlanYear);
    setActivePlanTerm(accountLocal.activePlanTerm);
    setLanguage(accountLocal.language);
    resetHistory({
      courses: accountLocal.courses,
      exemptedCourses: accountLocal.exemptedCourses ?? [],
      planYear: accountLocal.activePlanYear,
      planTerm: accountLocal.activePlanTerm,
    });
    applyCampusPreference(readCampusPreference(nextUser));
    setTimetableStyle(readTimetableStyle(nextUser));
    setRealtimeSync(readRealtimeSyncPreference(nextUser));
    setSyncState("saving");

    try {
      const cloud = await loadCloudSchedule(nextUser.$id);
      if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;

      // Re-read after the request so edits made while Appwrite was loading win
      // over an older cloud copy.
      const latestLocal = readLocalSchedule(accountId);
      let nextCourses = latestLocal.courses;
      let nextExemptedCourses = latestLocal.exemptedCourses ?? [];
      let nextPlanYear = latestLocal.activePlanYear;
      let nextPlanTerm = latestLocal.activePlanTerm;
      let nextLanguage = latestLocal.language;
      let shouldUpload = !cloud;

      if (cloud) {
        const cloudCourses = restoreCourses(JSON.stringify(cloud.courses));
        // An empty cache can get a newer timestamp from changing the view or
        // signing out while the cloud request is pending. It is not proof that
        // the user intentionally deleted an existing saved schedule.
        const emptyLocalWouldClearCloud = latestLocal.courses.length === 0
          && (latestLocal.exemptedCourses?.length ?? 0) === 0
          && (cloudCourses.length > 0 || (cloud.exemptedCourses?.length ?? 0) > 0);
        if (cloud.updatedAt >= latestLocal.updatedAt || emptyLocalWouldClearCloud) {
          nextCourses = cloudCourses;
          nextExemptedCourses = cloud.exemptedCourses ?? [];
          nextPlanYear = parsePlanYear(cloud.activePlanYear) ?? 1;
          nextPlanTerm = parsePlanTerm(cloud.activePlanTerm) ?? 1;
          nextLanguage = cloud.language;
          writeLocalSchedule(accountId, {
            courses: nextCourses,
            exemptedCourses: nextExemptedCourses,
            activePlanYear: nextPlanYear,
            activePlanTerm: nextPlanTerm,
            language: nextLanguage,
          }, cloud.updatedAt);
        } else {
          // This account has newer offline data on this device. Keep it
          // private to the account and push it after the session is ready.
          shouldUpload = true;
        }
      }

      const nextSignature = cloudScheduleSignature(nextCourses, nextExemptedCourses, nextPlanYear, nextPlanTerm, nextLanguage);
      lastLocalSnapshot.current = nextSignature;
      setSelected(nextCourses);
      setExemptedCourses(nextExemptedCourses);
      setActivePlanYear(nextPlanYear);
      setActivePlanTerm(nextPlanTerm);
      setLanguage(nextLanguage);
      resetHistory({ courses: nextCourses, exemptedCourses: nextExemptedCourses, planYear: nextPlanYear, planTerm: nextPlanTerm });

      if (shouldUpload) {
        if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
        const row = await saveCloudSchedule(nextUser, {
          courses: nextCourses,
          exemptedCourses: nextExemptedCourses,
          activePlanYear: nextPlanYear,
          activePlanTerm: nextPlanTerm,
          language: nextLanguage,
        });
        if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
        localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(Date.parse(row.$updatedAt)));
      } else if (cloud) {
        localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(cloud.updatedAt));
      }
      lastCloudSnapshot.current = nextSignature;

      setSyncState("saved");
      setHasCloudLoadSettled(true);
    } catch (syncError) {
      if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
      console.error("Unable to sync the schedule with Appwrite:", syncError);
      // Do not immediately overwrite an unknown cloud copy after a failed
      // load. Mark the current local snapshot as the baseline; a later edit
      // changes the signature and automatically retries the cloud save.
      const latestLocal = readLocalSchedule(accountId);
      lastCloudSnapshot.current = cloudScheduleSignature(
        latestLocal.courses,
        latestLocal.exemptedCourses ?? [],
        latestLocal.activePlanYear,
        latestLocal.activePlanTerm,
        latestLocal.language,
      );
      setSyncState("error");
      setHasCloudLoadSettled(true);
    } finally {
      if (cloudOwner.current === accountId && syncGeneration.current === generation) {
        setIsAuthLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!hasLoaded) return;
    let cancelled = false;

    getCurrentUser().then((currentUser) => {
      if (cancelled) return;
      if (currentUser) return synchronizeUser(currentUser);
      setActiveLocalOwner();
      setRealtimeSync(false);
      setIsAuthLoading(false);
    }).catch((authError) => {
      console.error("Unable to check the Appwrite session:", authError);
      if (!cancelled) {
        setSyncState("error");
        setIsAuthLoading(false);
      }
    });

    return () => { cancelled = true; };
    // Authentication is checked once, after local state has been restored.
    // synchronizeUser intentionally captures the state from that one-time
    // bootstrap; making it a dependency would repeat account/cloud reads.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLoaded]);

  useEffect(() => {
    if (!hasLoaded || !user || !hasCloudLoadSettled) return;
    const snapshot = {
      courses: selected,
      exemptedCourses,
      activePlanYear,
      activePlanTerm,
      language,
    };
    const signature = cloudScheduleSignature(selected, exemptedCourses, activePlanYear, activePlanTerm, language);
    if (signature === lastCloudSnapshot.current) return;

    const timer = window.setTimeout(() => {
      const accountId = user.$id;
      const generation = syncGeneration.current;
      if (cloudOwner.current !== accountId) return;
      setSyncState("saving");
      cloudSaveQueue.current = cloudSaveQueue.current
        .catch(() => undefined)
        .then(() => {
          if (cloudOwner.current !== accountId || syncGeneration.current !== generation) return null;
          return saveCloudSchedule(user, snapshot);
        })
        .then((row) => {
          if (!row || cloudOwner.current !== accountId || syncGeneration.current !== generation) return;
          localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(Date.parse(row.$updatedAt)));
          if (cloudOwner.current === accountId) {
            lastCloudSnapshot.current = signature;
            setSyncState("saved");
          }
        })
        .catch((syncError) => {
          console.error("Unable to save the schedule to Appwrite:", syncError);
          if (cloudOwner.current === accountId && syncGeneration.current === generation) setSyncState("error");
        });
    }, CLOUD_SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [selected, exemptedCourses, activePlanYear, activePlanTerm, language, hasLoaded, user, hasCloudLoadSettled]);

    useEffect(() => {
    // A saved "on" preference is ignored while the feature is switched off.
    if (!isRealtimeSyncEnabled() || !hasLoaded || !user || !realtimeSync) return;
    const currentUserId = user.$id;
    let isCancelled = false;
    let heartbeatTimer: number | null = null;
    let unsubscribeRealtime: (() => void) | null = null;
    const deviceId = getOrCreateDeviceId();
    let activeJwt: string | null = null;
    let refreshJwtAt = 0;

    async function initRealtime() {
      try {
        const jwtObj = await createUserJwt();
        if (isCancelled) return;
        activeJwt = jwtObj.jwt;
        refreshJwtAt = Date.now() + 50 * 60_000;

        const joinRes = await fetch("/api/realtime-sync/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join", deviceId, jwt: activeJwt }),
        });

        if (isCancelled) return;
        if (!joinRes.ok) {
          const errData = await joinRes.json().catch(() => ({}));
          if (errData.error === "capacity-full") {
            setRealtimeNotice(
              language === "th"
                ? "ขณะนี้มีผู้ใช้งานครบ 250 คนแล้ว ไม่สามารถเปิดซิงก์แบบเรียลไทม์ได้"
                : "Realtime sync capacity is full (250 users).",
            );
          } else if (errData.error === "device-limit") {
            setRealtimeNotice(
              language === "th"
                ? "เชื่อมต่อครบ 2 อุปกรณ์แล้วสำหรับบัญชีนี้"
                : "Maximum 2 devices connected for this account.",
            );
          }
          return;
        }

        unsubscribeRealtime = subscribeScheduleRealtime(currentUserId, (cloud) => {
          if (isCancelled) return;
          const incomingSig = cloudScheduleSignature(
            cloud.courses,
            cloud.exemptedCourses ?? [],
            cloud.activePlanYear,
            cloud.activePlanTerm,
            cloud.language,
          );
          if (incomingSig === lastCloudSnapshot.current) return;

          lastCloudSnapshot.current = incomingSig;
          lastLocalSnapshot.current = incomingSig;
          const accountId = currentUserId;
          writeLocalSchedule(accountId, cloud, cloud.updatedAt);
          localStorage.setItem(scopedStorageKey("cloud-updated-at", accountId), String(cloud.updatedAt));

          setSelected(cloud.courses);
          setExemptedCourses(cloud.exemptedCourses ?? []);
          setActivePlanYear(cloud.activePlanYear);
          setActivePlanTerm(cloud.activePlanTerm);
          setLanguage(cloud.language);
          resetHistory({
            courses: cloud.courses,
            exemptedCourses: cloud.exemptedCourses ?? [],
            planYear: cloud.activePlanYear,
            planTerm: cloud.activePlanTerm,
          });
          setSyncState("saved");
          setRealtimeNotice(
            language === "th"
              ? "ตารางอัปเดตแบบเรียลไทม์แล้ว"
              : "Schedule updated in realtime",
          );
        }, deviceId);

        heartbeatTimer = window.setInterval(async () => {
          if (isCancelled || !activeJwt) return;
          try {
            if (Date.now() >= refreshJwtAt) {
              activeJwt = (await createUserJwt()).jwt;
              refreshJwtAt = Date.now() + 50 * 60_000;
            }
            const response = await fetch("/api/realtime-sync/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "heartbeat", deviceId, jwt: activeJwt }),
              signal: AbortSignal.timeout(15_000),
            });
            if (!response.ok) {
              unsubscribeRealtime?.();
              if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
              setRealtimeNotice(language === "th" ? "ซิงก์หยุดชั่วคราว โปรดเปิดซิงก์อีกครั้ง" : "Sync paused. Please enable sync again.");
            }
          } catch {}
        }, 20_000);
      } catch (err) {
        console.warn("Unable to start realtime sync:", err);
      }
    }

    const onBeforeUnload = () => {
      if (activeJwt) {
        try {
          fetch("/api/realtime-sync/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "leave", deviceId, jwt: activeJwt }),
            keepalive: true,
          });
        } catch {}
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    void initRealtime();

    return () => {
      isCancelled = true;
      window.removeEventListener("beforeunload", onBeforeUnload);
      if (heartbeatTimer !== null) window.clearInterval(heartbeatTimer);
      if (unsubscribeRealtime) unsubscribeRealtime();
      if (activeJwt) {
        fetch("/api/realtime-sync/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "leave", deviceId, jwt: activeJwt }),
          keepalive: true,
        }).catch(() => {});
      }
    };
  }, [hasLoaded, user, realtimeSync, language]);

  useEffect(() => {
    if (!realtimeNotice) return;
    const timer = window.setTimeout(() => setRealtimeNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [realtimeNotice]);

  useEffect(() => {
    const code = searchTerm.trim().toUpperCase();
    const searchBySection = isSectionQuery(code);
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      if (!showSuggestions || code.length < SUGGESTION_MIN_LENGTH) {
        setCourseSuggestions([]);
        setIsSuggesting(false);
        return;
      }
      setIsSuggesting(true);
      try {
        const response = await fetch(`/api/courses?q=${encodeURIComponent(code)}&year=${year}&semester=${semester}&suggest=1`, { signal: controller.signal });
        if (redirectIfMaintenance(response)) return;
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Suggestion search failed");
        const courses = (payload.courses || []) as CourseSuggestion[];
        const unique = Array.from(new Map(courses.map((course) => [searchBySection ? course.id : course.code, course])).values()).slice(0, 3);
        setCourseSuggestions(unique);
      } catch (suggestionError) {
        if (!(suggestionError instanceof DOMException && suggestionError.name === "AbortError")) setCourseSuggestions([]);
      } finally {
        if (!controller.signal.aborted) setIsSuggesting(false);
      }
    }, !showSuggestions || code.length < SUGGESTION_MIN_LENGTH ? 0 : 520);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [searchTerm, year, semester, showSuggestions]);

  const activeCourses = useMemo(
    () => selected.filter((course) => course.planYear === activePlanYear && course.planTerm === activePlanTerm),
    [selected, activePlanYear, activePlanTerm],
  );

  useEffect(() => {
    const coursesToLoad = activeCourses.filter((course) => sectionsByCourse[courseSectionKey(course)] === undefined);
    if (coursesToLoad.length === 0) return;

    const controller = new AbortController();
    Promise.all(coursesToLoad.map(async (course) => {
      const response = await fetch(
        `/api/courses?q=${encodeURIComponent(course.code)}&year=${course.academicYear}&semester=${course.semester}`,
        { signal: controller.signal },
      );
      if (redirectIfMaintenance(response)) return [courseSectionKey(course), []] as const;
      if (!response.ok) return [courseSectionKey(course), []] as const;
      const payload = await response.json();
      const sections = ((payload.courses || []) as Course[]).filter((item) => (
        item.code === course.code
        && item.academicYear === course.academicYear
        && item.semester === course.semester
      ));
      return [courseSectionKey(course), sections] as const;
    })).then((entries) => {
      if (controller.signal.aborted) return;
      setSectionsByCourse((current) => ({ ...current, ...Object.fromEntries(entries) }));
    }).catch((sectionError) => {
      if (!(sectionError instanceof DOMException && sectionError.name === "AbortError")) {
        console.error("Failed to load course sections:", sectionError);
      }
    });

    return () => controller.abort();
  }, [activeCourses, sectionsByCourse]);

  const hasSearchFilter = searchCampusFilter !== "all" || searchDayFilters.length > 0 || searchStartFilter !== START_MINUTES || searchEndFilter !== END_MINUTES || searchLevelFilter !== "all";
  // Sitting on the saved campus is the resting state, not something to reset.
  const canResetSearchFilter = searchCampusFilter !== defaultCampusFilter || searchDayFilters.length > 0 || searchStartFilter !== START_MINUTES || searchEndFilter !== END_MINUTES || searchLevelFilter !== majorDefaultLevelFilter;
  const resultMeetings = useMemo(() => new Map(results.map((course) => [course, parseMeetings(course)])), [results]);
  const filteredResults = useMemo(() => {
    if (!hasSearchFilter) return results;
    return results.filter((course) => (
      (searchLevelFilter === "all" || course.levelName === searchLevelFilter)
      && (
        resultMeetings.get(course)!.some((meeting) => (
          (searchCampusFilter === "all" || course.campusId === searchCampusFilter)
          &&
          (searchDayFilters.length === 0 || searchDayFilters.includes(meeting.day))
          && meeting.start >= searchStartFilter
          && meeting.end <= searchEndFilter
        )) || (
          resultMeetings.get(course)!.length === 0
          && (searchCampusFilter === "all" || course.campusId === searchCampusFilter)
          && searchDayFilters.length === 0
          && searchStartFilter === START_MINUTES
          && searchEndFilter === END_MINUTES
        )
      )
    ));
  }, [results, resultMeetings, hasSearchFilter, searchCampusFilter, searchDayFilters, searchStartFilter, searchEndFilter, searchLevelFilter]);
  const exams = useMemo(() => activeCourses.flatMap(parseExams), [activeCourses]);
  const examsByType = useMemo(() => ({
    midterm: exams.filter((exam) => exam.type === "MIDTERM"),
    final: exams.filter((exam) => exam.type === "FINAL"),
  }), [exams]);
  const conflicts = useMemo(() => findConflicts(activeCourses), [activeCourses]);
  const quotaCourses = useMemo(() => activeCourses.filter(courseNeedsQuotaCheck), [activeCourses]);
  const sectionRecommendations = useMemo(
    () => findSectionRecommendations(activeCourses, sectionsByCourse, conflicts),
    [activeCourses, conflicts, sectionsByCourse],
  );
  const termCredits = activeCourses.reduce((sum, course) => sum + (Number.parseFloat(course.credits) || 0), 0);
  const yearCredits = selected.filter((course) => course.planYear === activePlanYear).reduce((sum, course) => sum + (Number.parseFloat(course.credits) || 0), 0);
  const allCredits = [...selected, ...exemptedCourses].reduce((sum, course) => sum + (Number.parseFloat(course.credits) || 0), 0);
  const exemptedCredits = exemptedCourses.reduce((sum, course) => sum + (Number.parseFloat(course.credits) || 0), 0);
  useLayoutMotion(selectedGridRef, `${activePlanYear}-${activePlanTerm}:${activeCourses.map((course) => course.id).join(",")}`);
  const conflictingCodes = useMemo(() => new Set(conflicts.flatMap((item) => [item.first, item.second])), [conflicts]);

  function applyCampusPreference(nextCampusId: CampusId | null) {
    setCampusPreference(nextCampusId);
    setSearchCampusFilter(nextCampusId ?? "all");
  }

  function resetSearchFilter() {
    setSearchCampusFilter(defaultCampusFilter);
    setLevelFilterOverride(null);
    setSearchDayFilters([]);
    setSearchStartFilter(START_MINUTES);
    setSearchEndFilter(END_MINUTES);
  }

  function updateSearchStart(nextStart: number) {
    const boundedStart = Math.min(END_MINUTES - 60, Math.max(START_MINUTES, nextStart));
    setSearchStartFilter(boundedStart);
    if (boundedStart >= searchEndFilter) setSearchEndFilter(boundedStart + 60);
  }

  function updateSearchEnd(nextEnd: number) {
    const boundedEnd = Math.max(START_MINUTES + 60, Math.min(END_MINUTES, nextEnd));
    setSearchEndFilter(boundedEnd);
    if (boundedEnd <= searchStartFilter) setSearchStartFilter(boundedEnd - 60);
  }

  function toggleSearchDay(day: number) {
    setSearchDayFilters((current) => current.includes(day) ? current.filter((item) => item !== day) : [...current, day]);
  }

  const runSearch = useCallback(async (
    code = searchTerm,
    section?: string,
    campusFilter: CampusFilter = searchCampusFilter,
  ) => {
    const cleanCode = code.trim().toUpperCase();
    if (cleanCode.length < 2) return;
    activeSearchController.current?.abort();
    const searchController = new AbortController();
    const searchId = activeSearchId.current + 1;
    activeSearchId.current = searchId;
    activeSearchController.current = searchController;
    const isCurrentSearch = () => (
      activeSearchId.current === searchId
      && activeSearchController.current === searchController
      && !searchController.signal.aborted
    );
    const requireCurrentSearch = () => {
      if (!isCurrentSearch()) {
        const cancelledError = new Error("Search cancelled");
        cancelledError.name = "AbortError";
        throw cancelledError;
      }
    };

    setSearchTerm(cleanCode);
    setIsSearching(true);
    setError("");
    setHasSearched(true);
    setShowSuggestions(false);
    setIsResultsExpanded(false);
    setResultsYear(null);
    try {
      const searchYear = async (academicYear: number) => {
        const sectionQuery = section ? `&section=${encodeURIComponent(section)}` : "";
        const campusQuery = campusFilter === "all" ? "" : `&campusId=${campusFilter}`;
        const response = await fetch(
          `/api/courses?q=${encodeURIComponent(cleanCode)}&year=${academicYear}&semester=${semester}${campusQuery}${sectionQuery}`,
          { signal: searchController.signal },
        );
        if (redirectIfMaintenance(response)) throw new Error("Service under maintenance");
        requireCurrentSearch();
        const payload = await response.json();
        requireCurrentSearch();
        if (!response.ok) throw new Error(payload.error || "Search failed");
        const courses = (payload.courses || []) as Course[];
        if (!section && courses.length > 0 && courses.every((course) => course.code === cleanCode)) {
          const sample = courses[0];
          setSectionsByCourse((current) => ({
            ...current,
            [courseSectionKey(sample)]: courses,
          }));
        }
        return courses;
      };

      const currentYearResults = await searchYear(year);
      requireCurrentSearch();
      if (currentYearResults.length > 0) {
        setResults(currentYearResults);
        setResultsYear(null);
      } else {
        const earlierYears = [2568, 2567].filter((academicYear) => academicYear < year);
        let fallbackResults: Course[] = [];
        let fallbackYear: number | null = null;

        for (const academicYear of earlierYears) {
          requireCurrentSearch();
          const previousYearResults = await searchYear(academicYear);
          if (previousYearResults.length > 0) {
            fallbackResults = previousYearResults;
            fallbackYear = academicYear;
            break;
          }
        }

        requireCurrentSearch();
        setResults(fallbackResults);
        setResultsYear(fallbackYear);
      }
    } catch (searchError) {
      if (isCurrentSearch() && !isAbortError(searchError)) {
        setResults([]);
        setResultsYear(null);
        setError(searchError instanceof Error ? searchError.message : "Search failed");
      }
    } finally {
      if (isCurrentSearch()) {
        activeSearchController.current = null;
        setIsSearching(false);
      }
    }
  }, [searchCampusFilter, searchTerm, semester, year]);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    runSearch();
  }

  useEffect(() => {
    if (!hasLoaded || coursePrefillHandled.current) return;
    coursePrefillHandled.current = true;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("course")?.trim().toUpperCase();
    if (code && code.length >= 2) {
      const frame = window.requestAnimationFrame(() => {
        setSearchTerm(code);
        void runSearch(code);
      });
      return () => window.cancelAnimationFrame(frame);
    }
  }, [hasLoaded, runSearch]);

  const addCourse = useCallback((course: Course) => {
    if (course.semester !== activePlanTerm) {
      setError(language === "th" ? "รายวิชานี้อยู่คนละภาคเรียนกับแผนการเรียนที่เลือก" : "This course belongs to a different term from the current study plan.");
      return;
    }
    const filteredActive = activeCourses.filter((item) => item.code !== course.code);
    const newCredits = filteredActive.reduce((sum, item) => sum + (Number.parseFloat(item.credits) || 0), 0) + (Number.parseFloat(course.credits) || 0);

    if (newCredits > MAX_TERM_CREDITS) {
      setShowLimitModal(true);
      return;
    }

    const plannedCourse: PlannedCourse = { ...course, planYear: activePlanYear, planTerm: activePlanTerm };
    setExemptedCourses((current) => current.filter((item) => item.code !== course.code));
    setSelected((current) => [
      ...current.filter((item) => !(item.code === course.code && item.planYear === activePlanYear && item.planTerm === activePlanTerm)),
      plannedCourse,
    ]);
  }, [activePlanTerm, language, activeCourses, activePlanYear]);

  const requestAddCourse = useCallback((course: Course) => {
    const existingExemption = exemptedCourses.find((item) => item.code === course.code);
    if (existingExemption) {
      setPendingConfirmAction({ kind: "restoreExempted", incoming: course, existing: existingExemption });
      return;
    }
    const existing = selected.find((item) => item.code === course.code);
    if (existing) {
      const isSamePlan = existing.planYear === activePlanYear && existing.planTerm === activePlanTerm;
      setPendingConfirmAction({ kind: isSamePlan ? "replace" : "duplicate", incoming: course, existing });
      return;
    }
    addCourse(course);
  }, [exemptedCourses, selected, activePlanYear, activePlanTerm, addCourse]);

  const markCourseExempted = useCallback((course: Course) => {
    setSelected((current) => current.filter((item) => item.code !== course.code));
    setExemptedCourses((current) => [
      ...current.filter((item) => item.code !== course.code),
      course,
    ]);
  }, []);

  function confirmPendingAction() {
    if (!pendingConfirmAction) return;

    if (pendingConfirmAction.kind === "replace" || pendingConfirmAction.kind === "duplicate" || pendingConfirmAction.kind === "restoreExempted") {
      addCourse(pendingConfirmAction.incoming);
    } else if (pendingConfirmAction.kind === "remove") {
      const { course } = pendingConfirmAction;
      setSelected((current) => current.filter((item) => !(
        item.id === course.id
        && item.planYear === course.planYear
        && item.planTerm === course.planTerm
      )));
    } else if (pendingConfirmAction.kind === "removeExempted") {
      const { course } = pendingConfirmAction;
      setExemptedCourses((current) => current.filter((item) => item.id !== course.id || item.code !== course.code));
    } else {
      setSelected((current) => current.filter((course) => course.planYear !== activePlanYear || course.planTerm !== activePlanTerm));
    }

    setPendingConfirmAction(null);
  }

  const openCourseDetail = useCallback((course: PlannedCourse) => {
    setDetailCourseKey(plannedCourseKey(course));
    setIsDetailPickerOpen(false);
  }, []);

  function closeCourseDetail() {
    setDetailCourseKey(null);
    setIsDetailPickerOpen(false);
  }

  function applySnapshot(snapshot: ScheduleSnapshot) {
    previousSnapshot.current = snapshot;
    setSelected(snapshot.courses);
    setExemptedCourses(snapshot.exemptedCourses);
    setActivePlanYear(snapshot.planYear);
    setActivePlanTerm(snapshot.planTerm);
  }

  // Loading another owner's schedule is not an edit anyone should be able to
  // undo their way back across, so the stacks start over from that state.
  function resetHistory(snapshot: ScheduleSnapshot) {
    previousSnapshot.current = snapshot;
    setPast([]);
    setFuture([]);
  }

  function undo() {
    const restored = past[past.length - 1];
    if (!restored) return;
    setPast((current) => current.slice(0, -1));
    setFuture((current) => [
      { courses: selected, exemptedCourses, planYear: activePlanYear, planTerm: activePlanTerm },
      ...current,
    ].slice(0, HISTORY_LIMIT));
    applySnapshot(restored);
  }

  function redo() {
    const restored = future[0];
    if (!restored) return;
    setFuture((current) => current.slice(1));
    setPast((current) => [
      ...current,
      { courses: selected, exemptedCourses, planYear: activePlanYear, planTerm: activePlanTerm },
    ].slice(-HISTORY_LIMIT));
    applySnapshot(restored);
  }

  function selectPlanTerm(planTerm: 1 | 2 | 3) {
    activeSearchId.current += 1;
    activeSearchController.current?.abort();
    activeSearchController.current = null;
    setIsSearching(false);
    setActivePlanTerm(planTerm);
    setResults([]);
    setResultsYear(null);
    setCourseSuggestions([]);
    setSearchTerm("");
    resetSearchFilter();
    setError("");
    setHasSearched(false);
    setShowSuggestions(false);
    setIsResultsExpanded(false);
  }

  function switchSection(currentCourse: PlannedCourse, nextSection: Course) {
    if (currentCourse.id === nextSection.id) {
      setSectionPickerCourse(null);
      return;
    }

    setSelected((current) => current.map((course) => (
      course.id === currentCourse.id && course.planYear === currentCourse.planYear && course.planTerm === currentCourse.planTerm
        ? { ...nextSection, planYear: currentCourse.planYear, planTerm: currentCourse.planTerm }
        : course
    )));
    setSectionPickerCourse(null);
  }

  function importSeedCourses(courses: PlannedCourse[]) {
    const importedCodes = new Set(courses.map((course) => course.code));
    setExemptedCourses((current) => current.filter((course) => !importedCodes.has(course.code)));
    setSelected((current) => Array.from(new Map(
      [...current, ...courses].map((course) => [plannedCourseKey(course), course]),
    ).values()));
    if (courses[0]) {
      setActivePlanYear(courses[0].planYear);
      setActivePlanTerm(courses[0].planTerm);
    }
  }

  // The timetable grid carries its own min-width, so on screen it is normally
  // wider than the scroll box around it. Exports have to be sized from the
  // scrolled content instead of the visible box, or the last periods of the day
  // are cropped off the right edge. html-to-image renders screen styles, so the
  // print stylesheet's narrower overrides never apply here.
  async function renderScheduleImage() {
    const node = scheduleRef.current;
    if (!node) return null;

    const { toPng } = await import("html-to-image");
    // scrollWidth/scrollHeight measure the content, so the borders are added
    // back on for this border-box element. Deriving them from offsetWidth would
    // also pick up the scrollbar gutter, which the exported copy does not have.
    const style = window.getComputedStyle(node);
    const borderX = Number.parseFloat(style.borderLeftWidth) + Number.parseFloat(style.borderRightWidth);
    const borderY = Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth);
    const width = Math.ceil(node.scrollWidth + borderX);
    const height = Math.ceil(node.scrollHeight + borderY);

    const dataUrl = await toPng(node, {
      backgroundColor: "#ffffff",
      width,
      height,
      style: {
        width: `${width}px`,
        height: `${height}px`,
        overflow: "visible",
        transform: "scale(1)",
        borderRadius: "0",
      },
    });

    return { dataUrl, width, height };
  }

  const handleExportImage = async () => {
    try {
      const image = await renderScheduleImage();
      if (!image) return;
      const link = document.createElement("a");
      link.download = `TU_Schedule_${activePlanYear}_Term_${activePlanTerm}.png`;
      link.href = image.dataUrl;
      link.click();
    } catch (err) {
      console.error("Failed to export image:", err);
      alert(language === "th" ? "เกิดข้อผิดพลาดในการบันทึกรูปภาพ" : "Failed to export image.");
    }
  };

  const handlePrintPDF = async () => {
    try {
      const image = await renderScheduleImage();
      if (!image) return;
      const { jsPDF } = await import("jspdf");

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });

      const imgWidth = 297;
      const imgHeight = (image.height * imgWidth) / image.width;
      const yOffset = imgHeight < 210 ? (210 - imgHeight) / 2 : 0;

      pdf.addImage(image.dataUrl, "PNG", 0, yOffset, imgWidth, imgHeight);
      pdf.save(`TU_Schedule_${activePlanYear}_Term_${activePlanTerm}.pdf`);
    } catch (err) {
      console.error("Failed to export PDF:", err);
      alert(language === "th" ? "เกิดข้อผิดพลาดในการบันทึก PDF" : "Failed to export PDF.");
    }
  };

  function openCalendarExport() {
    setCalendarStart("");
    setCalendarEnd("");
    setCalendarExportError("");
    setShowCalendarModal(true);
  }

  function closeCalendarExport() {
    setShowCalendarModal(false);
    setCalendarExportError("");
  }

  function handleCalendarExport(event: FormEvent) {
    event.preventDefault();
    setCalendarExportError("");
    if (!calendarStart || !calendarEnd) {
      setCalendarExportError(t.calendarMissingDates);
      return;
    }
    if (calendarEnd < calendarStart) {
      setCalendarExportError(t.calendarInvalidRange);
      return;
    }

    try {
      const calendar = createICalendar(activeCourses, {
        academicYear: year,
        semester: activePlanTerm,
        teachingStart: calendarStart,
        teachingEnd: calendarEnd,
        timezone: "Asia/Bangkok",
      }, { language });
      if (calendar.eventCount === 0) {
        setCalendarExportError(t.calendarNoMeetings);
        return;
      }

      const blob = new Blob([calendar.content], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `TU_Schedule_Year_${activePlanYear}_Term_${activePlanTerm}.ics`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      closeCalendarExport();
    } catch (calendarError) {
      console.error("Failed to export calendar:", calendarError);
      setCalendarExportError(t.calendarError);
    }
  }

  const days = language === "th" ? DAYS_TH : DAYS_EN;
  const planTermLabel = activePlanTerm === 3 ? t.summer : `${t.termShort} ${activePlanTerm}`;

  return (
    <div className={styles.appShell} ref={sceneRef}>
      <SiteNavbar language={language}>
        <div className={styles.headerActions}>
          <NotificationCenter {...publicNotifications} language={language} />
          <ThemeToggle language={language} />
          <AuthMenu
            campusId={campusPreference}
            isLoading={isAuthLoading}
            language={language}
            onAuthenticated={synchronizeUser}
            onCampusChange={applyCampusPreference}
            onTimetableStyleChange={setTimetableStyle}
            onUserUpdated={setUser}
            timetableStyle={timetableStyle}
            realtimeSync={realtimeSync}
            onRealtimeSyncChange={setRealtimeSync}
            onSignedOut={(signedOutUserId) => {
              setHasResolvedAcknowledgement(false);
              if (signedOutUserId)setRealtimeSync(false);
              if (signedOutUserId) window.localStorage.removeItem(`${ACKNOWLEDGEMENT_STORAGE_PREFIX}:${signedOutUserId}`);
              syncGeneration.current += 1;
              cloudOwner.current = null;
              lastCloudSnapshot.current = null;
              if (signedOutUserId) {
                writeLocalSchedule(signedOutUserId, {
                  courses: selected,
                  exemptedCourses,
                  activePlanYear,
                  activePlanTerm,
                  language,
                });
              }
              const guest = readLocalSchedule(undefined, true);
              const guestSignature = cloudScheduleSignature(
                guest.courses,
                guest.exemptedCourses ?? [],
                guest.activePlanYear,
                guest.activePlanTerm,
                guest.language,
              );
              localOwner.current = localOwnerKey();
              lastLocalSnapshot.current = guestSignature;
              setActiveLocalOwner();
              setSelected(guest.courses);
              setExemptedCourses(guest.exemptedCourses ?? []);
              setActivePlanYear(guest.activePlanYear);
              setActivePlanTerm(guest.activePlanTerm);
              setLanguage(guest.language);
              resetHistory({
                courses: guest.courses,
                exemptedCourses: guest.exemptedCourses ?? [],
                planYear: guest.activePlanYear,
                planTerm: guest.activePlanTerm,
              });
              applyCampusPreference(null);
              setTimetableStyle(DEFAULT_TIMETABLE_STYLE);
              setUser(null);
              setHasCloudLoadSettled(false);
              setSyncState("local");
            }}
            user={user}
          />
          <Link
            aria-label={language === "th" ? "สนับสนุน TU Class Check" : "Donate to TU Class Check"}
            className={styles.creditLink}
            href="/credit"
            title={language === "th" ? "สนับสนุน TU Class Check" : "Donate to TU Class Check"}
          >
            <Heart aria-hidden="true" size={16} className={styles.heartIcon} />
            <span>{language === "th" ? "สนับสนุน" : "Donate"}</span>
          </Link>
          <button
            aria-label={language === "th" ? "วิธีใช้งาน" : "How to use"}
            className={styles.helpButton}
            onClick={() => setShowHowToModal(true)}
            type="button"
          >
            <CircleHelp size={16} />
            <span>{language === "th" ? "วิธีใช้" : "How to use"}</span>
          </button>
          <button className={styles.languageToggle} onClick={() => setLanguage(language === "th" ? "en" : "th")} type="button">
            <Languages size={16} /> {language === "th" ? "EN" : "ไทย"}
          </button>
        </div>
      </SiteNavbar>

      <NotificationBanners
        dismiss={publicNotifications.dismiss}
        language={language}
        notifications={isAuthLoading || !hasResolvedAcknowledgement || showAcknowledgementModal || showHowToModal ? [] : publicNotifications.notifications}
      />

      <main id="top">
        <section className={styles.hero}>
          <div className={styles.heroCopy}>
            <h1 aria-label={t.title.replace("\n", " ")}>{t.title.split("\n").map((line, index) => <span aria-hidden="true" className={styles.heroTitleLine} key={index}>{line}</span>)}</h1>
            <p>{t.subtitle}</p>
          </div>
          <div className={styles.heroNote} aria-hidden="true">
            <span>09:30</span><span className={styles.heroLine}><span /></span><span>12:30</span>
            <strong><span className={styles.heroCheck}><Check size={15} strokeWidth={2.5} /></span>{language === "th" ? "ไม่ชน ก็ลงตัว" : "No clash. Good to go."}</strong>
          </div>
        </section>

        <section className={styles.workspace}>
          <aside className={styles.searchPanel} data-motion-reveal="" style={{ "--reveal-delay": "100ms" } as React.CSSProperties}>
            <div className={styles.panelHeading}>
              <div><span className={styles.step}>1</span><h2>{t.searchTitle}</h2></div>
              <p>{language === "th" ? <>ค้นหาด้วยรหัสวิชา ชื่อวิชา หรือรหัสกลุ่ม เช่น <span className={styles.searchHintAccent}>EL105</span>, <span className={styles.searchHintAccent}>English</span> หรือ <span className={styles.searchHintAccent}>910003</span></> : t.searchHint}</p>
            </div>

            <form onSubmit={submitSearch} className={styles.searchForm}>
              <PlannerSearchFields language={language} year={year} semester={semester} onYearChange={setYear} onSemesterChange={selectPlanTerm} inputProps={{
                value: searchTerm,
                onChange: (event) => { const value = event.target.value.toUpperCase(); setSearchTerm(value); setShowSuggestions(value.trim().length >= SUGGESTION_MIN_LENGTH); },
                onFocus: () => setShowSuggestions(searchTerm.trim().length >= SUGGESTION_MIN_LENGTH),
                onBlur: () => window.setTimeout(() => setShowSuggestions(false), 160),
                onKeyDown: (event) => { if (event.key === "Escape") setShowSuggestions(false); },
                "aria-autocomplete": "list", "aria-controls": "course-suggestions", "aria-expanded": showSuggestions, role: "combobox",
              }}>
                  <MotionPresence kind="popover">{showSuggestions && <div className={styles.suggestionBox} id="course-suggestions" role="listbox">
                    <div className={styles.suggestionHeading}><span>{t.suggestionTitle}</span>{isSuggesting && <LoaderCircle className={styles.spinner} size={14} />}</div>
                    {!isSuggesting && courseSuggestions.length === 0 ? <p>{t.noSuggestions}</p> : courseSuggestions.map((course) => <button aria-selected="false" key={isSectionSearch ? course.id : course.code} onMouseDown={(event) => event.preventDefault()} onClick={() => runSearch(course.code, isSectionSearch ? course.section : undefined)} role="option" type="button"><span><strong>{isSectionSearch ? `${t.section} ${course.section}` : course.code}</strong><small>{isSectionSearch ? `${course.code} · ${course.studyTime || "—"}` : language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh}</small></span><ChevronRight size={15} /></button>)}
                  </div>}</MotionPresence>
              </PlannerSearchFields>
              <div aria-label={t.filterTitle} className={styles.searchFilters}>
                <div className={styles.searchFilterHeading}><span><Filter size={15} /></span><div><strong>{t.filterTitle}</strong><small>{hasSearched ? `${filteredResults.length} ${t.visibleClasses}` : t.filterHint}</small></div><button className={styles.filterReset} disabled={!canResetSearchFilter} onClick={resetSearchFilter} type="button">{t.resetFilter}</button></div>
                <div className={styles.searchFilterControls}>
                  <div className={styles.searchCampusGroup}>
                    <label className={styles.filterLabel} htmlFor="campus-filter">{t.filterCampus}</label>
                    <CustomSelect
                      id="campus-filter"
                      value={searchCampusFilter}
                      onChange={(val) => {
                        setSearchCampusFilter(val);
                        if (hasSearched && searchTerm.trim().length >= 2) void runSearch(searchTerm, undefined, val);
                      }}
                      options={[
                        { value: "all", label: t.allCampuses },
                        ...CAMPUSES.map((campus) => ({ value: campus.id, label: language === "th" ? campus.th : campus.en })),
                      ]}
                      triggerClassName={styles.customSelectSmallTrigger}
                    />
                  </div>
                  <div className={styles.searchLevelGroup}>
                    <label className={styles.filterLabel} htmlFor="level-filter">{t.filterLevel}</label>
                    <CustomSelect
                      id="level-filter"
                      value={searchLevelFilter}
                      onChange={(val) => setLevelFilterOverride({ profileKey: levelFilterProfileKey, value: val })}
                      options={[
                        { value: SEARCH_LEVELS.all, label: t.allLevels },
                        { value: SEARCH_LEVELS.regular, label: language === "th" ? SEARCH_LEVELS.regular : "Bachelor - Regular" },
                        { value: SEARCH_LEVELS.special, label: language === "th" ? SEARCH_LEVELS.special : "Bachelor - Special" },
                        { value: SEARCH_LEVELS.siit, label: language === "th" ? SEARCH_LEVELS.siit : "Bachelor - SIIT" },
                      ]}
                      triggerClassName={styles.customSelectSmallTrigger}
                    />
                  </div>
                  <div className={styles.searchDayGroup}>
                    <span className={styles.filterLabel}>{t.filterDay}</span>
                    <div className={styles.dayFilterList} role="group" aria-label={t.filterDay}>
                      <button aria-pressed={searchDayFilters.length === 0} className={searchDayFilters.length === 0 ? styles.activeFilterDay : ""} onClick={() => setSearchDayFilters([])} type="button">{t.allDays}</button>
                      {days.map((day, dayIndex) => <button aria-pressed={searchDayFilters.includes(dayIndex)} className={searchDayFilters.includes(dayIndex) ? styles.activeFilterDay : ""} key={day} onClick={() => toggleSearchDay(dayIndex)} type="button">{day}</button>)}
                    </div>
                  </div>
                  <div className={styles.searchTimeGroup}>
                    <span className={styles.filterLabel}>{t.filterTime}</span>
                    <div className={styles.timeFilterInputs}>
                      <label>{t.from}
                        <CustomSelect
                          aria-label={t.from}
                          value={searchStartFilter}
                          onChange={(val) => updateSearchStart(val)}
                          options={START_TIME_OPTIONS.map((minutes) => ({ value: minutes, label: formatTime(minutes) }))}
                          triggerClassName={styles.customSelectMiniTrigger}
                        />
                      </label>
                      <span aria-hidden="true">—</span>
                      <label>{t.to}
                        <CustomSelect
                          aria-label={t.to}
                          value={searchEndFilter}
                          onChange={(val) => updateSearchEnd(val)}
                          options={END_TIME_OPTIONS.map((minutes) => ({ value: minutes, label: formatTime(minutes) }))}
                          triggerClassName={styles.customSelectMiniTrigger}
                        />
                      </label>
                    </div>
                    <div className={styles.timeRangeVisual}>
                      <div className={styles.timeRangeRail}>
                        <span aria-hidden="true" style={{ left: `${((searchStartFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%`, right: `${100 - ((searchEndFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%` }} />
                        <input aria-label={language === "th" ? "เลื่อนเวลาเริ่มต้น" : "Adjust start time"} aria-valuetext={formatTime(searchStartFilter)} max={END_MINUTES} min={START_MINUTES} onChange={(event) => updateSearchStart(Number(event.target.value))} step={60} type="range" value={searchStartFilter} />
                        <input aria-label={language === "th" ? "เลื่อนเวลาสิ้นสุด" : "Adjust end time"} aria-valuetext={formatTime(searchEndFilter)} max={END_MINUTES} min={START_MINUTES} onChange={(event) => updateSearchEnd(Number(event.target.value))} step={60} type="range" value={searchEndFilter} />
                      </div>
                      <div><small>07:00</small>{searchStartFilter !== START_MINUTES && <b style={{ left: `${((searchStartFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%` }}>{formatTime(searchStartFilter)}</b>}{searchEndFilter !== END_MINUTES && <b style={{ left: `${((searchEndFilter - START_MINUTES) / (END_MINUTES - START_MINUTES)) * 100}%` }}>{formatTime(searchEndFilter)}</b>}<small>23:00</small></div>
                    </div>
                  </div>
                </div>
              </div>
              <PlannerSearchButton disabled={searchTerm.trim().length < 2} language={language} searching={isSearching} />
            </form>

            {!hasSearched && <div className={styles.suggestions}><span>{t.suggestions}</span>{["AC201", "TU100", "CS101"].map((code) => <button key={code} onClick={() => runSearch(code)} type="button">{code}<ChevronRight size={14} /></button>)}</div>}

            {hasSearched && <div className={styles.resultsHeader}><h3>{t.results}</h3><span>{filteredResults.length}</span></div>}
            {error && <div className={styles.inlineError}><CircleAlert size={18} /><span>{error}</span></div>}
            {hasSearched && !isSearching && !error && results.length === 0 && <div className={styles.emptyResults}><BookOpen size={27} /><strong>{t.noResults}</strong><span>{t.noResultsHint}</span></div>}
            {hasSearched && !isSearching && !error && results.length > 0 && filteredResults.length === 0 && <div className={styles.emptyResults}><Filter size={27} /><strong>{t.filterEmpty}</strong><span>{t.filterEmptyHint}</span></div>}
            {hasSearched && !isSearching && !error && resultsYear && <div className={styles.previousYearNotice}><CalendarDays size={15} /><span>{t.previousYearResults} <strong>{resultsYear}</strong></span></div>}

            <div className={styles.resultsList}>
              {filteredResults.slice(0, isResultsExpanded ? undefined : 3).map((course, resultIndex) => {
                const isSelected = activeCourses.some((item) => item.id === course.id);
                const hasSelectedCode = activeCourses.some((item) => item.code === course.code);
                const isExempted = exemptedCourses.some((item) => item.code === course.code);
                return <PlannerCourseResult course={course} hasSelectedCode={hasSelectedCode} isExempted={isExempted} isSelected={isSelected} key={course.id} language={language} onAdd={requestAddCourse} onExempt={markCourseExempted} resultIndex={resultIndex} />;
              })}
            </div>

            {hasSearched && filteredResults.length > 3 && (
              <button
                type="button"
                className={styles.expandButton}
                onClick={() => setIsResultsExpanded(!isResultsExpanded)}
              >
                {isResultsExpanded ? (
                  <>
                    <ChevronUp size={14} />
                    {t.showLess}
                  </>
                ) : (
                  <>
                    <ChevronDown size={14} />
                    {t.showMore} (+{filteredResults.length - 3})
                  </>
                )}
              </button>
            )}
          </aside>

          <section className={styles.schedulePanel} data-motion-reveal="" style={{ "--reveal-delay": "180ms" } as React.CSSProperties}>
            <div className={styles.scheduleHeading}>
              <div><span className={styles.step}>2</span><div><h2>{t.schedule}</h2><p>{t.fourYearPlan} · {t.yearShort} {activePlanYear} · {planTermLabel}</p><span className={`${styles.saveState} ${syncState === "error" ? styles.saveError : ""}`}>{syncState === "saving" ? <LoaderCircle className={styles.spinner} size={14} /> : syncState === "error" ? <CircleAlert size={14} /> : <Check size={14} />}{syncState === "saving" ? t.cloudSaving : syncState === "error" ? t.cloudError : user ? t.cloudSaved : t.saved}</span></div></div>
              <div className={styles.scheduleActions}>
                <PlannerExportActions disabled={!activeCourses.length} language={language} onExportCalendar={openCalendarExport} onExportImage={handleExportImage} onExportPdf={handlePrintPDF} showStudyReport={Boolean(user)} />
                <div className={styles.scheduleActionSeeds}>
                  <button aria-label={t.undo} className={styles.historyButton} disabled={!past.length} onClick={undo} title={t.undo} type="button"><Undo2 size={17} /></button>
                  <button aria-label={t.redo} className={styles.historyButton} disabled={!future.length} onClick={redo} title={t.redo} type="button"><Redo2 size={17} /></button>
                  <button disabled={!selected.length && !exemptedCourses.length} onClick={() => { setSeedModalMode("export"); setShowSeedModal(true); }} type="button"><KeyRound size={16} />{t.shareSeed}</button>
                  <button onClick={() => { setSeedModalMode("import"); setShowSeedModal(true); }} type="button"><FileInput size={16} />{t.importSeed}</button>
                  <button aria-label={t.clear} className={styles.iconButton} disabled={!activeCourses.length} onClick={() => setPendingConfirmAction({ kind: "clear" })} title={t.clear} type="button"><Trash2 size={17} /></button>
                </div>
              </div>
            </div>

            <PlannerPlanControls activePlanTerm={activePlanTerm} activePlanYear={activePlanYear} language={language} planYears={selected.map((course) => course.planYear)} selectPlanTerm={selectPlanTerm} setActivePlanYear={setActivePlanYear} />
            <PlannerCredits allCredits={allCredits} language={language} termCredits={termCredits} yearCredits={yearCredits} />

            {quotaCourses.length > 0 && <aside aria-label={t.quotaTitle} className={styles.quotaNotice}>
              <span className={styles.quotaIcon}><BellRing size={19} /></span>
              <div><strong>{t.quotaTitle}</strong><p>{t.quotaHint}</p><div className={styles.quotaCourses}>{quotaCourses.map((course) => <span key={course.id}><b>{course.code}</b>{course.note}</span>)}</div></div>
            </aside>}

            <PlannerStatus conflictCount={conflicts.length} courseCount={activeCourses.length} language={language} />

            {!hasLoaded ? <ScheduleSkeleton /> : activeCourses.length === 0 ? <PlannerEmptySchedule language={language} /> : <>
              <PlannerTimetable conflictingCodes={conflictingCodes} courses={activeCourses} key={`${activePlanYear}-${activePlanTerm}-${timetableStyle}`} language={language} onCourseClick={openCourseDetail} ref={scheduleRef} timetableStyle={timetableStyle} />
            </>}

            {conflicts.length > 0 && <div className={styles.conflictList}>{conflicts.map((item) => <div key={item.id}><AlertTriangle size={18} /><span><strong>{item.kind === "class" ? t.classConflict : t.examConflict}</strong><small>{item.first} × {item.second} · {item.detail}</small></span></div>)}</div>}

            {sectionRecommendations.length > 0 && <section className={styles.recommendationBox}>
              <div className={styles.recommendationHeading}><Lightbulb size={19} /><div><strong>{t.alternativeTitle}</strong><span>{t.alternativeHint}</span></div></div>
              <div className={styles.recommendationList}>{sectionRecommendations.map((recommendation) => <article key={`${recommendation.course.id}-${recommendation.section.id}`}>
                <div><strong>{recommendation.course.code}</strong><span>{t.section} {recommendation.course.section} → {t.section} {recommendation.section.section}</span><small>{recommendation.section.studyTime.replace(/\n/g, " · ")}</small></div>
                <button onClick={() => switchSection(recommendation.course, recommendation.section)} type="button">{t.switchToSection} {recommendation.section.section}</button>
              </article>)}</div>
            </section>}

            {activeCourses.length > 0 && <div className={styles.selectedSection}>
              <div className={styles.sectionTitle}><h3>{t.selectedCourses}</h3><span>{user ? t.cloudPrivacy : t.privacy}</span></div>
              <div className={styles.selectedGrid} ref={selectedGridRef}>{activeCourses.map((course, index) => {
                const sectionKey = courseSectionKey(course);
                const sections = sectionsByCourse[sectionKey] || [];
                const hasMultipleSections = sections.length > 1;
                const isPickerOpen = sectionPickerCourse === sectionKey;

                return <article className={isPickerOpen ? styles.sectionPickerOwner : undefined} data-motion-key={`${course.id}-${course.planYear}-${course.planTerm}`} key={`${course.id}-${course.planYear}-${course.planTerm}`} style={{ "--course-color": COURSE_COLORS[index % COURSE_COLORS.length], "--item-delay": `${Math.min(index, 5) * 35}ms` } as React.CSSProperties}>
                  <span className={styles.colorBar} /><div><strong>{course.code}</strong><h4>{language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh}</h4><p>{t.section} {course.section} · {course.studyTime ? course.studyTime.replace(/\n/g, " · ") : t.noClassTime} · {course.credits} {t.credit}</p>{(course.campus || course.instructor) && <small className={styles.selectedCourseInfo}>{[course.campus, course.instructor].filter(Boolean).join(" · ")}</small>}
                    {hasMultipleSections && <div className={styles.sectionSwitch}>
                      <button aria-expanded={isPickerOpen} aria-controls={`sections-${course.id}`} className={styles.sectionSwitchButton} onClick={() => setSectionPickerCourse(isPickerOpen ? null : sectionKey)} type="button"><Repeat2 size={13} />{t.changeSection}<ChevronDown size={13} /></button>
                      {isPickerOpen && <div className={styles.sectionPicker} id={`sections-${course.id}`} role="group" aria-label={`${t.chooseSection}: ${course.code}`}>
                        {sections.map((section) => <button className={section.id === course.id ? styles.activeSectionOption : ""} disabled={section.id === course.id} key={section.id} onClick={() => switchSection(course, section)} type="button"><strong>{t.section} {section.section}{sectionProgramLabel(section, language) ? ` · ${sectionProgramLabel(section, language)}` : ""}</strong><span>{section.studyTime ? section.studyTime.replace(/\n/g, " · ") : t.noClassTime}</span></button>)}
                      </div>}
                    </div>}
                  </div>
                  <button className={styles.removeCourseButton} type="button" onClick={() => setPendingConfirmAction({ kind: "remove", course })} title={t.remove}><X size={17} /></button>
                </article>;
              })}</div>
            </div>}

            <div className={styles.exemptedSection}>
              <div className={styles.sectionTitle}>
                <h3>{t.exemptedCourses}</h3>
                <span>{exemptedCourses.length} {t.courses} · {exemptedCredits} {t.credit}</span>
              </div>
              {exemptedCourses.length > 0 && <p className={styles.exemptedNote}>{t.includedInAllCredits}</p>}
              {exemptedCourses.length > 0 ? <div className={styles.selectedGrid}>{exemptedCourses.map((course, index) => (
                <article key={`exempted-${course.id}`} style={{ "--course-color": COURSE_COLORS[index % COURSE_COLORS.length] } as React.CSSProperties}>
                  <span className={styles.colorBar} />
                  <div>
                    <strong>{course.code}</strong>
                    <h4>{language === "th" ? course.nameTh || course.nameEn : course.nameEn || course.nameTh}</h4>
                    <p>{course.credits} {t.credit} · {t.alreadyExempted}</p>
                  </div>
                  <button aria-label={`${t.remove} ${course.code}`} className={styles.removeCourseButton} onClick={() => setPendingConfirmAction({ kind: "removeExempted", course })} title={t.remove} type="button"><X size={17} /></button>
                </article>
              ))}</div> : <p className={styles.exemptedEmpty}>{t.exemptedEmpty}</p>}
            </div>

            {activeCourses.length > 0 && <div className={styles.examSection}>
              <div className={styles.sectionTitle}><h3>{t.examPlan}</h3><span>{exams.length}</span></div>
              {exams.length ? <div className={styles.examGroups}>
                {([
                  { type: "MIDTERM", label: t.midterm, items: examsByType.midterm },
                  { type: "FINAL", label: t.final, items: examsByType.final },
                ] as const).map((group) => <section className={styles.examGroup} key={group.type}>
                  <div className={styles.examGroupTitle}><h4>{group.label}</h4><span>{group.items.length}</span></div>
                  {group.items.length ? <div className={styles.examList}>{group.items.map((exam) => <div key={`${exam.courseId}-${exam.type}`}><strong>{exam.courseCode}</strong><span>{exam.date}</span><span>{exam.timeLabel}</span><small>{exam.room}</small></div>)}</div> : <div className={styles.noExam}><CalendarDays size={18} />{t.noExam}</div>}
                </section>)}
              </div> : <div className={styles.noExam}><CalendarDays size={18} />{t.noExam}</div>}
            </div>}
          </section>
        </section>
      </main>

      <div className={styles.supporterHome} data-motion-reveal=""><DonorShoutouts compact language={language} shoutouts={publicNotifications.shoutouts} /></div>

      <footer className={styles.footer} data-motion-reveal="">
        <span className={styles.footerMark}>TU</span>
        <div className={styles.footerContent}>
          <p>{t.footer}</p>
          <div className={styles.footerLinks}>
            <button className={styles.footerLink} onClick={() => setShowFeedbackModal(true)} type="button">
              <AlertTriangle size={12} className={styles.footerLinkIcon} />
              <span>{language === "th" ? "แจ้งปัญหาการใช้งาน / ข้อเสนอแนะ" : "Report Bug / Feedback"}</span>
            </button>
            <div className={styles.footerLegalLinks}>
              <Link className={styles.footerLink} href="/update">
                <span>{language === "th" ? "มีอะไรใหม่" : "What's new"}</span>
              </Link>
              <Link className={styles.footerLink} href="/stats" prefetch={false}>
                <span>{language === "th" ? "สถิติผู้ใช้งาน" : "User stats"}</span>
              </Link>
              <Link className={styles.footerLink} href="/terms">
                <span>{language === "th" ? "ข้อกำหนดการใช้งาน" : "Terms of Service"}</span>
              </Link>
              <Link className={styles.footerLink} href="/privacy">
                <span>{language === "th" ? "นโยบายความเป็นส่วนตัว" : "Privacy Policy"}</span>
              </Link>
            </div>
          </div>
        </div>
      </footer>

      <DeferredMount active={showFeedbackModal}>
        <FeedbackModal isOpen={showFeedbackModal} language={language} onClose={() => setShowFeedbackModal(false)} />
      </DeferredMount>

      <DeferredMount active={showSeedModal}>
      <ScheduleSeedModal
        courses={selected}
        exemptedCourses={exemptedCourses}
        initialMode={seedModalMode}
        isOpen={showSeedModal}
        key={seedModalMode}
        language={language}
        onClose={() => setShowSeedModal(false)}
        onImport={importSeedCourses}
      />
      </DeferredMount>

      <DeferredMount active={showHowToModal}>
      <HowToModal
        dontShowAgain={dontShowHowToAgain}
        isOpen={showHowToModal}
        language={language}
        onClose={() => setShowHowToModal(false)}
        onDontShowAgainChange={(value) => {
          setDontShowHowToAgain(value);
          if (value) {
            window.localStorage.setItem(HOW_TO_STORAGE_KEY, "true");
          } else {
            window.localStorage.removeItem(HOW_TO_STORAGE_KEY);
          }
        }}
      />
      </DeferredMount>

      <DeferredMount active={showAcknowledgementModal}>
      <AcknowledgementModal
        isOpen={showAcknowledgementModal}
        key={user?.$id || "guest"}
        language={language}
        onAccept={() => {
          const owner = user?.$id || "guest";
          window.localStorage.setItem(`${ACKNOWLEDGEMENT_STORAGE_PREFIX}:${owner}`, "true");
          setShowAcknowledgementModal(false);
          if (!dontShowHowToAgain) setShowHowToModal(true);
        }}
      />
      </DeferredMount>

      <MotionPresence>{showCalendarModal && (
        <div className={styles.modalOverlay} onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeCalendarExport();
        }}>
          <div
            aria-describedby="calendar-export-hint"
            aria-labelledby="calendar-export-title"
            aria-modal="true"
            className={styles.calendarDialog}
            role="dialog"
          >
            <div className={styles.calendarDialogHeader}>
              <span className={styles.calendarDialogIcon}><CalendarDays size={23} /></span>
              <div>
                <small>{t.exportCalendar}</small>
                <h2 id="calendar-export-title">{t.calendarTitle}</h2>
              </div>
              <button aria-label={t.calendarClose} className={styles.calendarDialogClose} onClick={closeCalendarExport} type="button"><X size={18} /></button>
            </div>

            <form className={styles.calendarForm} noValidate onSubmit={handleCalendarExport}>
              <p id="calendar-export-hint">{t.calendarHint}</p>
              <div className={styles.calendarTermContext}>
                <span>{t.calendarTerm}</span>
                <strong>{t.studyYear} {activePlanYear} · {planTermLabel} · {activeCourses.length} {t.courses}</strong>
              </div>
              <div className={styles.calendarDateFields}>
                <label>
                  <span>{t.calendarStart}</span>
                  <input autoFocus onChange={(event) => { setCalendarStart(event.target.value); setCalendarExportError(""); }} required type="date" value={calendarStart} />
                </label>
                <label>
                  <span>{t.calendarEnd}</span>
                  <input min={calendarStart || undefined} onChange={(event) => { setCalendarEnd(event.target.value); setCalendarExportError(""); }} required type="date" value={calendarEnd} />
                </label>
              </div>
              <div className={styles.calendarTimezone}><Clock3 size={15} /><span>{t.calendarTimezone}</span></div>
              {calendarExportError && <div className={styles.calendarExportError} role="alert"><CircleAlert size={17} /><span>{calendarExportError}</span></div>}
              <div className={styles.calendarDialogActions}>
                <button onClick={closeCalendarExport} type="button">{t.calendarCancel}</button>
                <button type="submit"><CalendarDays size={17} />{t.calendarDownload}</button>
              </div>
            </form>
          </div>
        </div>
      )}</MotionPresence>

      <MotionPresence>{detailCourse && (() => {
        const sections = sectionsByCourse[courseSectionKey(detailCourse)] || [];
        const meetingList = parseMeetings(detailCourse);
        const examList = parseExams(detailCourse);
        const program = sectionProgramLabel(detailCourse, language);
        // Seats are deliberately absent: capacity/enrolled/available/reserve go
        // stale the moment REG moves, and a stale seat count invites a bad call.
        const facts: Array<[string, string]> = [
          [t.campusLabel, detailCourse.campus],
          [t.level, detailCourse.levelName || ""],
          [t.revision, [detailCourse.revisionCode, detailCourse.versionYear].filter(Boolean).join(" · ")],
          [t.instructorLabel, detailCourse.instructor?.replace(/\n/g, " · ") || ""],
          [t.programLabel, detailCourse.program || ""],
          [t.classSetLabel, detailCourse.classSetDescription || detailCourse.classSet || ""],
        ].filter(([, value]) => Boolean(value)) as Array<[string, string]>;

        return (
          <div className={styles.modalOverlay} onClick={closeCourseDetail}>
            <div aria-labelledby="course-detail-title" aria-modal="true" className={`${styles.modalContent} ${styles.detailModal}`} onClick={(event) => event.stopPropagation()} role="dialog">
              <div className={styles.detailHeader}>
                <div>
                  <span className={styles.detailCode} style={{ "--course-color": COURSE_COLORS[activeCourses.findIndex((item) => item.id === detailCourse.id) % COURSE_COLORS.length] } as React.CSSProperties}>{detailCourse.code}</span>
                  <h3 id="course-detail-title">{courseName(detailCourse, language)}</h3>
                  <p>{t.section} {detailCourse.section}{program ? ` · ${program}` : ""} · {detailCourse.credits} {t.credit}</p>
                </div>
                <button aria-label={t.closeDetail} className={styles.detailClose} onClick={closeCourseDetail} type="button"><X size={18} /></button>
              </div>

              <div className={styles.detailBody}>
                <section>
                  <h4>{t.classTimeLabel}</h4>
                  {meetingList.length ? <ul className={styles.detailTimes}>
                    {meetingList.map((meeting) => <li key={`${meeting.day}-${meeting.start}`}>
                      <strong>{days[meeting.day]}</strong>
                      <span>{meeting.startLabel}–{meeting.endLabel}</span>
                      <small><MapPin size={12} />{meeting.room || "—"}</small>
                    </li>)}
                  </ul> : <p className={styles.detailEmpty}>{t.noClassTime}</p>}
                </section>

                <section>
                  <h4>{t.examPlan}</h4>
                  {examList.length ? <ul className={styles.detailTimes}>
                    {examList.map((exam) => <li key={exam.type}>
                      <strong>{exam.type === "MIDTERM" ? t.midterm : t.final}</strong>
                      <span>{exam.date} · {exam.timeLabel}</span>
                      <small><MapPin size={12} />{exam.room || "—"}</small>
                    </li>)}
                  </ul> : <p className={styles.detailEmpty}>{t.noExam}</p>}
                </section>

                {facts.length > 0 && <section>
                  <dl className={styles.detailFacts}>
                    {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                    {detailCourse.quotaFlag && <div>
                      <dt>{t.quotaLabel}</dt>
                      <dd>{detailCourse.quotaFlag.trim().toUpperCase() === "Y"
                        ? <span className={styles.detailQuotaYes}><Check size={13} strokeWidth={3} />{language === "th" ? "ต้องขอโควตา" : "Quota required"}</span>
                        : <span className={styles.detailQuotaNo}><X size={13} strokeWidth={3} />{language === "th" ? "ไม่ต้องขอโควตา" : "No quota needed"}</span>}</dd>
                    </div>}
                  </dl>
                </section>}

                {detailCourse.courseDetails && <section>
                  <h4>{t.courseDetailsLabel}</h4>
                  <p className={styles.detailProse}>{detailCourse.courseDetails}</p>
                </section>}

                {detailCourse.note && <section>
                  <h4>{t.noteLabel}</h4>
                  <p className={styles.detailProse}>{detailCourse.note}</p>
                </section>}

              </div>

              <div className={`${styles.modalFooter} ${styles.confirmModalFooter}`}>
                <button className={styles.modalCancelButton} onClick={closeCourseDetail} type="button">{t.done}</button>
                <button aria-expanded={isDetailPickerOpen} onClick={() => setIsDetailPickerOpen(!isDetailPickerOpen)} type="button">
                  <Repeat2 size={15} />{t.changeSection}
                </button>
              </div>
            </div>

            {isDetailPickerOpen && <div className={styles.sectionPickerOverlay} onClick={() => setIsDetailPickerOpen(false)}>
              <div aria-labelledby="section-picker-title" aria-modal="true" className={styles.sectionPickerDialog} onClick={(event) => event.stopPropagation()} role="dialog">
                <div className={styles.sectionPickerHeader}>
                  <div>
                    <span>{detailCourse.code}</span>
                    <h3 id="section-picker-title">{t.chooseSection}</h3>
                    <p>{t.section} {detailCourse.section} · {courseName(detailCourse, language)}</p>
                  </div>
                  <button aria-label={t.closeSectionPicker} className={styles.detailClose} onClick={() => setIsDetailPickerOpen(false)} type="button"><X size={18} /></button>
                </div>
                <div className={styles.sectionPickerPopupBody}>
                  {sections.length ? <div className={styles.sectionPickerPopupList} role="group" aria-label={`${t.chooseSection}: ${detailCourse.code}`}>
                    {sections.map((section) => <button className={section.id === detailCourse.id ? styles.activeSectionOption : ""} disabled={section.id === detailCourse.id} key={section.id} onClick={() => { switchSection(detailCourse, section); setIsDetailPickerOpen(false); }} type="button">
                      <strong>{t.section} {section.section}{sectionProgramLabel(section, language) ? ` · ${sectionProgramLabel(section, language)}` : ""}</strong>
                      <span>{section.studyTime ? section.studyTime.replace(/\n/g, " · ") : t.noClassTime}</span>
                    </button>)}
                  </div> : <p className={styles.detailEmpty}>{t.noSections}</p>}
                </div>
                <div className={styles.sectionPickerPopupFooter}>
                  <button onClick={() => setIsDetailPickerOpen(false)} type="button">{t.cancel}</button>
                </div>
              </div>
            </div>}
          </div>
        );
      })()}</MotionPresence>

      <MotionPresence>{showLimitModal && (
        <div className={styles.modalOverlay} onClick={() => setShowLimitModal(false)}>
          <div aria-modal="true" aria-label={language === "th" ? "ไม่สามารถเพิ่มวิชาเรียนได้" : "Cannot Add Course"} className={styles.modalContent} onClick={(e) => e.stopPropagation()} role="dialog">
            <div className={styles.modalHeader}>
              <div className={styles.modalIcon}><AlertTriangle size={28} /></div>
              <h3>{language === "th" ? "ไม่สามารถเพิ่มวิชาเรียนได้" : "Cannot Add Course"}</h3>
            </div>
            <div className={styles.modalBody}>
              <p>
                {language === "th"
                  ? `คุณลงทะเบียนเรียนได้ไม่เกิน ${MAX_TERM_CREDITS} หน่วยกิตต่อภาคเรียน`
                  : `You can register for a maximum of ${MAX_TERM_CREDITS} credits per semester.`}
              </p>
            </div>
            <div className={styles.modalFooter}>
              <button onClick={() => setShowLimitModal(false)} type="button">
                {language === "th" ? "เข้าใจแล้ว" : "Got it"}
              </button>
            </div>
          </div>
        </div>
      )}</MotionPresence>

      <MotionPresence>{pendingConfirmAction && (
        <div className={styles.modalOverlay} onClick={() => setPendingConfirmAction(null)}>
          <div
            aria-describedby="planner-confirm-hint"
            aria-labelledby="planner-confirm-title"
            aria-modal="true"
            className={styles.modalContent}
            onClick={(event) => event.stopPropagation()}
            role="dialog"
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalIcon}><AlertTriangle size={28} /></div>
              <h3 id="planner-confirm-title">
                {pendingConfirmAction.kind === "replace" || pendingConfirmAction.kind === "duplicate"
                  ? t.alreadySelectedTitle
                  : pendingConfirmAction.kind === "restoreExempted"
                    ? t.restoreExemptedTitle
                  : pendingConfirmAction.kind === "remove" || pendingConfirmAction.kind === "removeExempted"
                    ? t.removeTitle
                    : t.clearTitle}
              </h3>
            </div>
            <div className={styles.modalBody}>
              <p id="planner-confirm-hint">
                {pendingConfirmAction.kind === "restoreExempted"
                  ? `${pendingConfirmAction.incoming.code} · ${t.restoreExemptedHint}`
                  : pendingConfirmAction.kind === "replace"
                  ? pendingConfirmAction.existing.id === pendingConfirmAction.incoming.id
                    ? `${pendingConfirmAction.incoming.code} · ${t.alreadySelectedHint}`
                    : `${pendingConfirmAction.incoming.code} · ${t.replaceSectionHint} ${pendingConfirmAction.existing.section} → ${pendingConfirmAction.incoming.section}`
                  : pendingConfirmAction.kind === "duplicate"
                    ? `${pendingConfirmAction.incoming.code} · ${t.alreadySelectedElsewhereHint} (${t.studyYear} ${pendingConfirmAction.existing.planYear} · ${t.termShort} ${pendingConfirmAction.existing.planTerm})`
                    : pendingConfirmAction.kind === "removeExempted"
                      ? `${pendingConfirmAction.course.code} · ${t.removeExemptedHint}`
                      : pendingConfirmAction.kind === "remove"
                        ? `${pendingConfirmAction.course.code} · ${t.section} ${pendingConfirmAction.course.section} · ${t.removeHint}`
                        : t.clearHint}
              </p>
            </div>
            <div className={`${styles.modalFooter} ${styles.confirmModalFooter}`}>
              <button className={styles.modalCancelButton} onClick={() => setPendingConfirmAction(null)} type="button">{t.cancel}</button>
              <button onClick={confirmPendingAction} type="button">
                {pendingConfirmAction.kind === "restoreExempted"
                  ? t.confirmRestoreExempted
                  : pendingConfirmAction.kind === "replace"
                  ? t.confirmReplace
                  : pendingConfirmAction.kind === "duplicate"
                    ? t.confirmDuplicate
                    : pendingConfirmAction.kind === "remove" || pendingConfirmAction.kind === "removeExempted"
                      ? t.confirmRemove
                      : t.confirmClear}
              </button>
            </div>
          </div>
        </div>
      )}</MotionPresence>

      {realtimeNotice && (
        <div aria-live="polite" className={styles.realtimeToast} role="status">
          <Radio size={14} />
          <span>{realtimeNotice}</span>
        </div>
      )}
    </div>
  );
}

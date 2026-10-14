import {
  Account,
  AppwriteException,
  Client,
  ID,
  Models,
  OAuthProvider,
} from "appwrite";
import { parseCampusId, type CampusId } from "./campus";
import { normalizeCourseCode, normalizeCourseGroupAssignmentKey } from "./course-code";
import type { AcademicProfile, CourseGroupAssignments } from "./curriculum";
import { MAX_STUDY_PLAN_YEARS, type AcademicHistoryEntry, type CourseProgressStatus, type ExemptedCourse, type Language, type PlannedCourse } from "./types";

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;

const client = new Client();

export const isAppwriteConfigured = Boolean(endpoint && projectId);
export const MIN_PASSWORD_LENGTH = 8;

if (endpoint && projectId) {
  client.setEndpoint(endpoint).setProject(projectId);
}

export const account = new Account(client);

export type TimetableStyle = "classic" | "period";

// The hourly grid is what students are used to reading, so it stays the
// default; the TU period grid is opt-in.
export const DEFAULT_TIMETABLE_STYLE: TimetableStyle = "classic";

function isStudyYearPreference(value: unknown): value is AcademicProfile["currentPlanYear"] {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_STUDY_PLAN_YEARS;
}

function isStudyTermPreference(value: unknown): value is AcademicProfile["currentPlanTerm"] {
  return value === 1 || value === 2 || value === 3;
}

function isCourseProgressStatusPreference(value: unknown): value is CourseProgressStatus {
  return value === "completed" || value === "in-progress" || value === "planned";
}

export type UserPreferences = Models.Preferences & {
  campusId?: CampusId;
  facultyId?: string;
  majorId?: string;
  pathwayId?: string;
  /** Optional major-specific emphasis, concentration, track, or focus. */
  focusId?: string;
  currentPlanYear?: AcademicProfile["currentPlanYear"];
  currentPlanTerm?: AcademicProfile["currentPlanTerm"];
  courseProgress?: Record<string, CourseProgressStatus>;
  courseGroupAssignments?: CourseGroupAssignments;
  academicHistory?: AcademicHistoryEntry[];
  liquidGlass?: boolean;
  timetableStyle?: TimetableStyle;
  realtimeScheduleSync?: boolean;
};

export type AuthUser = Models.User<UserPreferences>;

export type CloudSchedule = {
  courses: PlannedCourse[];
  exemptedCourses?: ExemptedCourse[];
  activePlanYear: PlannedCourse["planYear"];
  activePlanTerm: PlannedCourse["planTerm"];
  language: Language;
  updatedAt: number;
};

type ScheduleRow = Models.Row & {
  schedule: string;
  active_plan_year: number;
  active_plan_term: number;
  language: string;
};

function requireConfiguration() {
  if (!isAppwriteConfigured) {
    throw new Error("Appwrite client configuration is missing.");
  }
}

export async function getCurrentUser(options: { allowUnverified?: boolean } = {}): Promise<AuthUser | null> {
  if (!isAppwriteConfigured) return null;

  try {
    const user = await account.get<UserPreferences>();
    return options.allowUnverified || user.emailVerification === true ? user : null;
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 401) return null;
    throw error;
  }
}

export type EmailOtpChallenge = {
  kind: "email-verification-required";
  userId: string;
  email: string;
};

export type PasswordAuthResult = AuthUser | EmailOtpChallenge;

function isEmailVerified(user: AuthUser) {
  return user.emailVerification === true;
}

async function sendEmailOtp(userId: string, email: string) {
  await account.createEmailToken({ userId, email, phrase: false });
}

export async function signUp(email: string, password: string): Promise<EmailOtpChallenge> {
  requireConfiguration();
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error("Password does not meet the minimum length requirement.");
  }
  const user = await account.create<UserPreferences>({ userId: ID.unique(), email, password });
  await sendEmailOtp(user.$id, user.email);
  return { kind: "email-verification-required", userId: user.$id, email: user.email };
}

export async function signIn(email: string, password: string): Promise<PasswordAuthResult> {
  requireConfiguration();
  await account.createEmailPasswordSession({ email, password });
  const user = await account.get<UserPreferences>();
  if (isEmailVerified(user)) return user;

  // Appwrite allows password sessions for unverified accounts. Drop that
  // session and require proof of inbox access before the app accepts login.
  await account.deleteSession({ sessionId: "current" });
  await sendEmailOtp(user.$id, user.email);
  return { kind: "email-verification-required", userId: user.$id, email: user.email };
}

export async function resendEmailOtp(challenge: EmailOtpChallenge) {
  requireConfiguration();
  await sendEmailOtp(challenge.userId, challenge.email);
}

export async function verifyEmailOtp(userId: string, secret: string): Promise<AuthUser> {
  requireConfiguration();
  await account.createSession({ userId, secret });
  const user = await account.get<UserPreferences>();
  if (user.$id !== userId || !isEmailVerified(user)) {
    await account.deleteSession({ sessionId: "current" });
    throw new Error("Email OTP did not verify the account email.");
  }
  return user;
}

export async function signInWithGoogleIdToken(idToken: string, nonce: string): Promise<AuthUser> {
  requireConfiguration();
  if (!idToken || !nonce) throw new Error("Google credential is missing.");
  // SDK 26 predates the generated createIdTokenSession helper. Its shared
  // transport still handles cookies and fallback sessions for this API route.
  // Appwrite verifies signature, audience, expiry, and nonce and owns linking.
  await client.call("post", new URL(`${endpoint!.replace(/\/$/, "")}/account/sessions/id-token`), {
    "X-Appwrite-Project": projectId!,
    "content-type": "application/json",
    accept: "application/json",
  }, { provider: OAuthProvider.Google, idToken, nonce });
  const user = await getCurrentUser();
  if (!user) {
    await account.deleteSession({ sessionId: "current" }).catch(() => undefined);
    throw new AppwriteException("Verify your email before signing in.", 403, "user_email_not_verified");
  }
  return user;
}

export type GoogleOAuthIntent = "link" | "login";

export type LinkedGoogleIdentity = {
  id: string;
  email: string;
};

export function resolveOAuthCallbackOrigin(
  browserOrigin: string,
  configuredSiteUrl = process.env.NEXT_PUBLIC_SITE_URL,
) {
  let current: URL;
  try {
    current = new URL(browserOrigin);
  } catch {
    return browserOrigin;
  }

  // Keep local development on the local Appwrite Web platform. Deployed
  // aliases and preview URLs should return through the single registered
  // production hostname so OAuth never depends on which alias opened the app.
  if (["localhost", "127.0.0.1", "::1"].includes(current.hostname)) {
    return current.origin;
  }

  if (!configuredSiteUrl) return current.origin;
  try {
    const configured = new URL(configuredSiteUrl);
    return configured.protocol === "https:" ? configured.origin : current.origin;
  } catch {
    return current.origin;
  }
}

/**
 * Appwrite owns account consolidation for this flow. With an active session it
 * attaches Google to that user; without one it first matches the provider email
 * to an existing Appwrite account and only creates a user when there is no
 * match. Keeping that decision in Appwrite avoids an unsafe client-side merge.
 */
export function startGoogleOAuth(intent: GoogleOAuthIntent, adminLogin = false) {
  requireConfiguration();
  if (typeof window === "undefined") {
    throw new Error("Google OAuth must be started in a browser.");
  }

  const callbackOrigin = resolveOAuthCallbackOrigin(window.location.origin);
  const success = new URL("/auth/oauth/callback", callbackOrigin);
  const failure = new URL("/auth/oauth/callback", callbackOrigin);

  if (adminLogin && intent === "login") {
    success.pathname = "/admin";
    failure.searchParams.set("admin", "login");
  } else {
    success.searchParams.set("oauth", `google-${intent}-success`);
  }
  failure.searchParams.set("oauth", `google-${intent}-failure`);

  return account.createOAuth2Session({
    provider: OAuthProvider.Google,
    success: success.toString(),
    failure: failure.toString(),
  });
}

export async function getLinkedGoogleIdentity(): Promise<LinkedGoogleIdentity | null> {
  requireConfiguration();
  const result = await account.listIdentities({ total: false });
  const identity = result.identities.find(({ provider }) => provider === OAuthProvider.Google);
  return identity ? { id: identity.$id, email: identity.providerEmail } : null;
}

export async function unlinkGoogleIdentity(identityId: string) {
  requireConfiguration();

  try {
    await account.deleteIdentity({ identityId });
  } catch (error) {
    // A second click or another tab may have removed the identity already. In
    // that case the requested end state has been reached, so keep unlinking
    // idempotent without hiding unrelated authorization or service failures.
    if (error instanceof AppwriteException && error.type === "user_identity_not_found") return;
    throw error;
  }
}

export async function signOut() {
  requireConfiguration();
  scheduleToken = null;
  await account.deleteSession({ sessionId: "current" });
}

export type AuthenticationErrorKind =
  | "already-exists"
  | "blocked"
  | "capacity"
  | "configuration"
  | "invalid-credentials"
  | "network"
  | "password-reset-required"
  | "rate-limit"
  | "server"
  | "session-conflict"
  | "validation";

const AUTH_CONFIGURATION_ERROR_TYPES = new Set([
  "general_service_disabled",
  "general_unknown_origin",
  "platform_not_found",
  "project_invalid_failure_url",
  "project_invalid_success_url",
  "project_not_found",
  "project_provider_disabled",
  "project_provider_unsupported",
  "project_unknown",
  "router_host_not_found",
  "user_auth_method_unsupported",
]);

export function getAuthenticationErrorKind(error: unknown): AuthenticationErrorKind {
  if (error instanceof Error && error.message === "Appwrite client configuration is missing.") {
    return "configuration";
  }

  if (error instanceof AppwriteException) {
    if (AUTH_CONFIGURATION_ERROR_TYPES.has(error.type)) return "configuration";
    if (error.type === "general_rate_limit_exceeded" || error.code === 429) return "rate-limit";
    if (error.type === "user_blocked") return "blocked";
    if (error.type === "user_count_exceeded") return "capacity";
    if (error.type === "user_password_reset_required") return "password-reset-required";
    if (error.type === "user_session_already_exists") return "session-conflict";
    if (
      error.type === "user_already_exists"
      || error.type === "user_email_already_exists"
      || error.type === "user_phone_already_exists"
    ) {
      return "already-exists";
    }
    if (
      error.type === "user_invalid_credentials"
      || error.type === "user_not_found"
      || error.type === "user_password_mismatch"
      || error.code === 401
    ) {
      return "invalid-credentials";
    }
    if (error.type === "general_argument_invalid" || error.type.startsWith("password_")) {
      return "validation";
    }
    if (error.code === 0 || error.code === 408 || error.code === 502 || error.code === 503 || error.code === 504) {
      return "network";
    }
    return "server";
  }

  if (error instanceof TypeError) return "network";
  if (error instanceof Error && error.message === "Password does not meet the minimum length requirement.") {
    return "validation";
  }
  return "server";
}

export function readCampusPreference(user: AuthUser | null): CampusId | null {
  return parseCampusId(user?.prefs?.campusId);
}

export function readAcademicProfile(user: AuthUser | null): AcademicProfile {
  const facultyId = typeof user?.prefs?.facultyId === "string" && user.prefs.facultyId.trim()
    ? user.prefs.facultyId
    : null;
  const majorId = typeof user?.prefs?.majorId === "string" && user.prefs.majorId.trim()
    ? user.prefs.majorId
    : null;
  const pathwayId = typeof user?.prefs?.pathwayId === "string" && user.prefs.pathwayId.trim()
    ? user.prefs.pathwayId
    : null;
  const focusId = typeof user?.prefs?.focusId === "string" && user.prefs.focusId.trim()
    ? user.prefs.focusId
    : null;
  return {
    facultyId,
    majorId,
    pathwayId,
    focusId,
    currentPlanYear: isStudyYearPreference(user?.prefs?.currentPlanYear) ? user.prefs.currentPlanYear : 1,
    currentPlanTerm: isStudyTermPreference(user?.prefs?.currentPlanTerm) ? user.prefs.currentPlanTerm : 1,
  };
}

export function readCourseProgress(user: AuthUser | null): Record<string, CourseProgressStatus> {
  const raw = user?.prefs?.courseProgress;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  return Object.entries(raw).reduce<Record<string, CourseProgressStatus>>((result, [code, status]) => {
    const normalizedCode = normalizeCourseCode(code);
    if (normalizedCode && isCourseProgressStatusPreference(status)) result[normalizedCode] = status;
    return result;
  }, {});
}

export function readAcademicHistory(user: AuthUser | null): AcademicHistoryEntry[] {
  const raw = user?.prefs?.academicHistory;
  if (!Array.isArray(raw)) return [];

  return raw.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const record = item as Partial<AcademicHistoryEntry>;
    const name = typeof record.name === "string" ? record.name.trim() : "";
    const credits = Number(record.credits);
    if (!name || !Number.isFinite(credits) || credits <= 0) return [];
    if (record.status !== "completed" && record.status !== "transfer" && record.status !== "unsuccessful") return [];
    const code = typeof record.code === "string" ? normalizeCourseCode(record.code) : "";
    const academicYear = Number(record.academicYear);
    const term = Number(record.term);
    return [{
      id: typeof record.id === "string" && record.id.trim() ? record.id.trim() : `history-${index + 1}`,
      ...(code ? { code } : {}),
      name,
      credits,
      status: record.status,
      origin: record.origin === "planner" ? "planner" : "manual",
      ...(Number.isInteger(academicYear) && academicYear > 0 ? { academicYear } : {}),
      ...(Number.isInteger(record.studyYear) && Number(record.studyYear) > 0 && Number(record.studyYear) <= MAX_STUDY_PLAN_YEARS ? { studyYear: Number(record.studyYear) } : {}),
      ...(term === 1 || term === 2 || term === 3 ? { term } : {}),
    }];
  });
}

function normalizeAcademicHistory(entries: AcademicHistoryEntry[]) {
  return entries.flatMap((entry, index) => {
    const name = entry.name.trim();
    const credits = Number(entry.credits);
    if (!name || !Number.isFinite(credits) || credits <= 0) return [];
    if (entry.status !== "completed" && entry.status !== "transfer" && entry.status !== "unsuccessful") return [];
    const code = entry.code ? normalizeCourseCode(entry.code) : "";
    if (entry.status !== "transfer" && !code) return [];
    return [{
      id: entry.id.trim() || `history-${index + 1}`,
      ...(code ? { code } : {}),
      name,
      credits,
      status: entry.status,
      origin: entry.origin === "planner" ? "planner" as const : "manual" as const,
      ...(Number.isInteger(entry.academicYear) && entry.academicYear! > 0 ? { academicYear: entry.academicYear } : {}),
      ...(Number.isInteger(entry.studyYear) && entry.studyYear! > 0 && entry.studyYear! <= MAX_STUDY_PLAN_YEARS ? { studyYear: entry.studyYear } : {}),
      ...(entry.term === 1 || entry.term === 2 || entry.term === 3 ? { term: entry.term } : {}),
    }];
  });
}

export function readCourseGroupAssignments(user: AuthUser | null): CourseGroupAssignments {
  const raw = user?.prefs?.courseGroupAssignments;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};

  return Object.entries(raw).reduce<CourseGroupAssignments>((result, [code, groupId]) => {
    const assignmentKey = normalizeCourseGroupAssignmentKey(code);
    if (assignmentKey && typeof groupId === "string" && groupId.trim()) {
      result[assignmentKey] = groupId.trim();
    }
    return result;
  }, {});
}

export function readTimetableStyle(user: AuthUser | null): TimetableStyle {
  return user?.prefs?.timetableStyle === "period" ? "period" : DEFAULT_TIMETABLE_STYLE;
}

export function readLiquidGlassPreference(user: AuthUser | null) {
  return user?.prefs?.liquidGlass === true;
}

// Appwrite stores prefs as-is and replaces the whole object, so both savers
// carry the other keys over. That makes `user` load-bearing: it has to be the
// freshest copy the app holds, or saving one setting silently drops another.
// Callers must feed the returned user back into their state.
export async function saveCampusPreference(user: AuthUser, campusId: CampusId | null) {
  requireConfiguration();
  const prefs: UserPreferences = { ...user.prefs };
  if (campusId === null) delete prefs.campusId;
  else prefs.campusId = campusId;

  return account.updatePrefs<UserPreferences>({ prefs });
}

export async function saveAcademicProfilePreference(user: AuthUser, profile: AcademicProfile) {
  requireConfiguration();
  const prefs: UserPreferences = {
    ...user.prefs,
    currentPlanYear: profile.currentPlanYear,
    currentPlanTerm: profile.currentPlanTerm,
  };
  if (profile.facultyId) prefs.facultyId = profile.facultyId;
  else delete prefs.facultyId;
  if (profile.majorId) prefs.majorId = profile.majorId;
  else delete prefs.majorId;
  if (profile.pathwayId) prefs.pathwayId = profile.pathwayId;
  else delete prefs.pathwayId;
  if (profile.focusId) prefs.focusId = profile.focusId;
  else delete prefs.focusId;

  return account.updatePrefs<UserPreferences>({ prefs });
}

export async function saveCourseProgressPreference(
  user: AuthUser,
  statuses: Record<string, CourseProgressStatus>,
  academicHistory?: AcademicHistoryEntry[],
) {
  requireConfiguration();
  const courseProgress = Object.entries(statuses).reduce<Record<string, CourseProgressStatus>>((result, [code, status]) => {
    const normalizedCode = normalizeCourseCode(code);
    if (normalizedCode && isCourseProgressStatusPreference(status)) result[normalizedCode] = status;
    return result;
  }, {});
  return account.updatePrefs<UserPreferences>({
    prefs: {
      ...user.prefs,
      courseProgress,
      ...(academicHistory ? { academicHistory: normalizeAcademicHistory(academicHistory) } : {}),
    },
  });
}

export async function saveAcademicHistoryPreference(user: AuthUser, entries: AcademicHistoryEntry[]) {
  requireConfiguration();
  const academicHistory = normalizeAcademicHistory(entries);
  return account.updatePrefs<UserPreferences>({
    prefs: { ...user.prefs, academicHistory },
  });
}

export async function saveCourseGroupAssignmentsPreference(
  user: AuthUser,
  assignments: CourseGroupAssignments,
) {
  requireConfiguration();
  const courseGroupAssignments = Object.entries(assignments).reduce<CourseGroupAssignments>((result, [code, groupId]) => {
    const assignmentKey = normalizeCourseGroupAssignmentKey(code);
    if (assignmentKey && typeof groupId === "string" && groupId.trim()) {
      result[assignmentKey] = groupId.trim();
    }
    return result;
  }, {});
  return account.updatePrefs<UserPreferences>({
    prefs: { ...user.prefs, courseGroupAssignments },
  });
}

export async function saveTimetableStyle(user: AuthUser, timetableStyle: TimetableStyle) {
  requireConfiguration();
  return account.updatePrefs<UserPreferences>({
    prefs: { ...user.prefs, timetableStyle },
  });
}

export async function saveLiquidGlassPreference(user: AuthUser, liquidGlass: boolean) {
  requireConfiguration();
  return account.updatePrefs<UserPreferences>({
    prefs: { ...user.prefs, liquidGlass },
  });
}

export function readRealtimeSyncPreference(user: AuthUser | null): boolean {
  return user?.prefs?.realtimeScheduleSync === true;
}

export async function saveRealtimeSyncPreference(user: AuthUser, enabled: boolean) {
  requireConfiguration();
  return account.updatePrefs<UserPreferences>({
    prefs: { ...user.prefs, realtimeScheduleSync: enabled },
  });
}

export async function createUserJwt() {
  requireConfiguration();
  return account.createJWT({ duration: 3_600 });
}

export async function createAdminJwt() {
  requireConfiguration();
  return account.createJWT({ duration: 3_600 });
}

export async function sendEmailVerification() {
  requireConfiguration();
  return account.createVerification({ url: `${window.location.origin}/verify-email` });
}

export async function confirmEmailVerification(userId: string, secret: string) {
  requireConfiguration();
  return account.updateVerification({ userId, secret });
}

export async function requestPasswordRecovery(email: string) {
  requireConfiguration();

  return account.createRecovery({
    email,
    url: `${window.location.origin}/reset-password`,
  });
}

export async function confirmPasswordRecovery(
  userId: string,
  secret: string,
  password: string,
) {
  requireConfiguration();
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error("Password does not meet the minimum length requirement.");
  }

  return account.updateRecovery({
    userId,
    secret,
    password,
  });
}

export type PasswordRecoveryErrorKind =
  | "configuration"
  | "invalid-token"
  | "network"
  | "not-found"
  | "server"
  | "validation";

export function getPasswordRecoveryErrorKind(error: unknown): PasswordRecoveryErrorKind {
  if (error instanceof Error && error.message === "Appwrite client configuration is missing.") {
    return "configuration";
  }

  if (error instanceof AppwriteException) {
    if (error.type === "user_not_found") return "not-found";
    if (error.type === "user_invalid_token") return "invalid-token";
    if (
      error.type === "general_argument_invalid"
      || error.type === "user_password_mismatch"
      || error.type.startsWith("password_")
    ) {
      return "validation";
    }
    if (error.code === 0 || error.code === 408 || error.code === 503 || error.code === 504) {
      return "network";
    }
    return "server";
  }

  if (error instanceof TypeError) return "network";
  return "server";
}

let scheduleToken: { userId: string; jwt: string; expiresAt: number } | null = null;

async function scheduleRequest(userId: string, options: { schedule?: Omit<CloudSchedule, "updatedAt">; deviceId?: string; signal?: AbortSignal } = {}) {
  requireConfiguration();
  if (!scheduleToken || scheduleToken.userId !== userId || scheduleToken.expiresAt <= Date.now()) {
    const token = await createUserJwt();
    scheduleToken = { userId, jwt: token.jwt, expiresAt: Date.now() + 50 * 60_000 };
  }
  const response = await fetch(`/api/schedule${options.deviceId ? `?deviceId=${encodeURIComponent(options.deviceId)}` : ""}`, {
    method: options.schedule ? "PUT" : "GET",
    cache: "no-store",
    signal: options.signal ? AbortSignal.any([options.signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
    headers: { Authorization: `Bearer ${scheduleToken.jwt}`, "X-Schedule-Owner": userId, ...(options.schedule ? { "Content-Type": "application/json" } : {}) },
    ...(options.schedule ? { body: JSON.stringify(options.schedule) } : {}),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) scheduleToken = null;
    throw new AppwriteException("Cloud sync is paused. Your local plan is preserved.", response.status, "schedule_sync_unavailable");
  }
  const payload = await response.json() as { userId?: unknown; schedule?: CloudSchedule | null; row?: Pick<ScheduleRow, "$id" | "$updatedAt"> };
  if (payload.userId !== userId) {
    scheduleToken = null;
    throw new AppwriteException("The signed-in account changed. Cloud sync is paused.", 403, "session_changed");
  }
  return payload;
}

export async function loadCloudSchedule(userId: string): Promise<CloudSchedule | null> {
  const payload = await scheduleRequest(userId);
  if (payload.schedule === null) return null;
  if (!payload.schedule || !Array.isArray(payload.schedule.courses) || !Number.isFinite(payload.schedule.updatedAt)) {
    throw new Error("Saved schedule format is not supported by this version. Cloud sync is paused.");
  }
  return payload.schedule;
}

export async function saveCloudSchedule(user: AuthUser, schedule: Omit<CloudSchedule, "updatedAt">) {
  const payload = await scheduleRequest(user.$id, { schedule });
  if (!payload.row || payload.row.$id !== user.$id || typeof payload.row.$updatedAt !== "string") {
    throw new Error("Cloud sync did not confirm the saved schedule.");
  }
  return payload.row;
}

/** Private rows never subscribe directly to Appwrite; every update checks the server lease. */
export function subscribeScheduleRealtime(
  userId: string,
  onUpdate: (schedule: CloudSchedule) => void,
  deviceId: string,
): () => void {
  if (!isAppwriteConfigured || !deviceId) return () => {};
  let stopped = false;
  let inFlight = false;
  let lastUpdatedAt: number | null = null;
  const controller = new AbortController();
  const poll = async () => {
    if (stopped || inFlight) return;
    inFlight = true;
    try {
      const { schedule } = await scheduleRequest(userId, { deviceId, signal: controller.signal });
      if (!stopped && schedule && schedule.updatedAt !== lastUpdatedAt) {
        lastUpdatedAt = schedule.updatedAt;
        onUpdate(schedule);
      }
    } catch (error) {
      if (error instanceof AppwriteException && [401, 403].includes(error.code)) {
        stopped = true;
        window.clearInterval(timer);
      }
    } finally { inFlight = false; }
  };
  const timer = window.setInterval(() => void poll(), 12_000);
  void poll();
  return () => { stopped = true; controller.abort(); window.clearInterval(timer); };
}

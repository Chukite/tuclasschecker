import {
  Account,
  AppwriteException,
  Channel,
  Client,
  ID,
  Models,
  OAuthProvider,
  Permission,
  Role,
  TablesDB,
} from "appwrite";
import { parseCampusId, type CampusId } from "./campus";
import { parseStoredSchedule } from "./schedule-storage";
import type { Language, PlannedCourse } from "./types";

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT;
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID;
const databaseId = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "tu_classes";
const scheduleTableId = process.env.NEXT_PUBLIC_APPWRITE_SCHEDULE_TABLE_ID || "user_schedules";

const client = new Client();

export const isAppwriteConfigured = Boolean(endpoint && projectId);
export const MIN_PASSWORD_LENGTH = 8;

if (endpoint && projectId) {
  client.setEndpoint(endpoint).setProject(projectId);
}

export const account = new Account(client);
const tables = new TablesDB(client);

export type TimetableStyle = "classic" | "period";

// The hourly grid is what students are used to reading, so it stays the
// default; the TU period grid is opt-in.
export const DEFAULT_TIMETABLE_STYLE: TimetableStyle = "classic";

export type UserPreferences = Models.Preferences & {
  campusId?: CampusId;
  liquidGlass?: boolean;
  timetableStyle?: TimetableStyle;
  realtimeScheduleSync?: boolean;
};

export type AuthUser = Models.User<UserPreferences>;

export type CloudSchedule = {
  courses: PlannedCourse[];
  payloadExtras?: Record<string, unknown>;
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

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (!isAppwriteConfigured) return null;

  try {
    return await account.get<UserPreferences>();
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 401) return null;
    throw error;
  }
}

export async function signUp(email: string, password: string) {
  requireConfiguration();
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error("Password does not meet the minimum length requirement.");
  }
  await account.create({ userId: ID.unique(), email, password });
  await account.createEmailPasswordSession({ email, password });
  await account.createVerification({ url: `${window.location.origin}/verify-email` });
  return account.get<UserPreferences>();
}

export async function signIn(email: string, password: string) {
  requireConfiguration();
  await account.createEmailPasswordSession({ email, password });
  return account.get<UserPreferences>();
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
  return account.get<UserPreferences>();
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

export async function loadCloudSchedule(userId: string): Promise<CloudSchedule | null> {
  requireConfiguration();

  try {
    const row = await tables.getRow<ScheduleRow>({
      databaseId,
      tableId: scheduleTableId,
      rowId: userId,
    });

    const parsed = parseStoredSchedule(row.schedule);
    return {
      courses: parsed.courses as PlannedCourse[],
      payloadExtras: parsed.payloadExtras,
      activePlanYear: row.active_plan_year as PlannedCourse["planYear"],
      activePlanTerm: row.active_plan_term as PlannedCourse["planTerm"],
      language: row.language === "en" ? "en" : "th",
      updatedAt: Date.parse(row.$updatedAt),
    };
  } catch (error) {
    if (error instanceof AppwriteException && error.code === 404
      && (error.type === "row_not_found" || error.type === "document_not_found")) return null;
    throw error;
  }
}

export async function saveCloudSchedule(
  user: AuthUser,
  schedule: Omit<CloudSchedule, "updatedAt">,
) {
  requireConfiguration();
  // A failed/unsupported read must never become a blind upsert that destroys
  // a saved schedule. This also protects older production code from a newer
  // preview's storage format.
  const existing = await loadCloudSchedule(user.$id);
  const payloadExtras = { ...existing?.payloadExtras, ...schedule.payloadExtras };
  const owner = Role.user(user.$id);

  return tables.upsertRow<ScheduleRow>({
    databaseId,
    tableId: scheduleTableId,
    rowId: user.$id,
    data: {
      schedule: JSON.stringify(Object.keys(payloadExtras).length
        ? { ...payloadExtras, courses: schedule.courses } : schedule.courses),
      active_plan_year: schedule.activePlanYear,
      active_plan_term: schedule.activePlanTerm,
      language: schedule.language,
    },
    permissions: [
      Permission.read(owner),
      Permission.update(owner),
      Permission.delete(owner),
    ],
  });
}

export function subscribeScheduleRealtime(
  userId: string,
  onUpdate: (schedule: CloudSchedule) => void,
): () => void {
  if (!isAppwriteConfigured) return () => {};

  const tableChannel = Channel.tablesdb(databaseId).table(scheduleTableId).row(userId);

  return client.subscribe(tableChannel, (response) => {
    try {
      const payload = response.payload as Partial<ScheduleRow> | undefined;
      if (!payload || typeof payload.schedule !== "string") return;

      const parsed = parseStoredSchedule(payload.schedule);
      const updatedAt = payload.$updatedAt ? Date.parse(payload.$updatedAt) : Date.now();
      const updatedSchedule: CloudSchedule = {
        courses: parsed.courses as PlannedCourse[],
        payloadExtras: parsed.payloadExtras,
        activePlanYear: (payload.active_plan_year ?? 1) as PlannedCourse["planYear"],
        activePlanTerm: (payload.active_plan_term ?? 1) as PlannedCourse["planTerm"],
        language: payload.language === "en" ? "en" : "th",
        updatedAt: Number.isNaN(updatedAt) ? Date.now() : updatedAt,
      };

      onUpdate(updatedSchedule);
    } catch (parseError) {
      console.warn("Unable to parse realtime schedule update:", parseError);
    }
  });
}

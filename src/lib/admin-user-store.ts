import "server-only";

import { AppwriteServerError, appwriteQuery, appwriteServerFetch, getAppwriteServerConfig, tableRowsPath } from "./appwrite-server";
import { ContentValidationError } from "./content-validation";
import { parsePlanTerm, parsePlanYear, restoreSchedule } from "./schedule-storage";
import { inspectRealtimeUser } from "./realtime-sync-store";
import { CAMPUSES, parseCampusId } from "./campus";
import { CURRICULUM_FACULTIES, findCurriculumFocusOption, findCurriculumPathway, findCurriculumProgram } from "./curriculum";
import type { AdminAcademicSelection, AdminDataRecord, AdminDataSection, AdminDataValue, AdminUserAcademicProfile, AdminUserDirectoryEntry, AdminUserDirectoryPage, AdminUserInspection, AdminUserResource, AdminUserResourcePage } from "./admin-user-types";

const PAGE_SIZE = 25;
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,35}$/;
const REDACTED = "[redacted]";

// Users, sessions and OAuth identities can include reusable credentials when
// read with a server key. Redact them before anything crosses into the browser.
function isCredential(key: string) {
  const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (normalized.endsWith("tokenexpiry") || normalized.endsWith("tokenexpiresat")) return false;
  return normalized === "password" || normalized === "hash" || normalized === "hashoptions"
    || normalized === "authorization" || normalized === "cookie" || normalized === "cookies"
    || normalized === "otp" || normalized === "privatekey" || normalized === "jwt"
    || normalized.includes("secret") || normalized.includes("token")
    || normalized.includes("apikey") || normalized.includes("credential")
    || normalized.includes("recoverycode") || normalized.includes("passwordhash");
}

function sanitize(value: unknown): AdminDataValue {
  if (value === null || typeof value === "boolean" || typeof value === "number") return value;
  if (typeof value === "string") {
    // Callback URLs in audit payloads may carry single-use authentication secrets.
    if (/^https?:\/\//i.test(value)) {
      try {
        const url = new URL(value);
        for (const key of [...url.searchParams.keys()]) if (isCredential(key)) url.searchParams.set(key, REDACTED);
        if (url.hash && /secret|token|password|code=/i.test(url.hash)) url.hash = REDACTED;
        if (url.username || url.password) { url.username = ""; url.password = ""; }
        return url.toString();
      } catch { /* Preserve ordinary text. */ }
    }
    return value;
  }
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key,
      // MFA reports whether recovery codes exist, without returning the codes.
      isCredential(key) && !(key === "recoveryCode" && typeof item === "boolean") ? REDACTED : sanitize(item),
    ]));
  }
  return null;
}

function record(value: unknown): AdminDataRecord {
  return value && typeof value === "object" && !Array.isArray(value) ? sanitize(value) as AdminDataRecord : {};
}

function text(value: unknown) { return typeof value === "string" ? value : ""; }

function savedSelectionId(value: AdminDataValue | undefined) {
  if (typeof value === "string") return value.trim() || null;
  return typeof value === "number" && Number.isFinite(value) ? String(value) : null;
}

function academicSelection(id: string | null, names?: { nameTh: string; nameEn: string } | null): AdminAcademicSelection {
  return { id, nameTh: names?.nameTh || null, nameEn: names?.nameEn || null };
}

function academicProfile(preferences: AdminDataRecord): AdminUserAcademicProfile {
  const campus = CAMPUSES.find((item) => item.id === parseCampusId(preferences.campusId));
  const facultyId = savedSelectionId(preferences.facultyId);
  const majorId = savedSelectionId(preferences.majorId);
  const pathwayId = savedSelectionId(preferences.pathwayId);
  const focusId = savedSelectionId(preferences.focusId);
  const program = findCurriculumProgram(majorId);
  return {
    campus: academicSelection(savedSelectionId(preferences.campusId), campus && { nameTh: campus.th, nameEn: campus.en }),
    faculty: academicSelection(facultyId, CURRICULUM_FACULTIES.find((item) => item.id === facultyId)),
    major: academicSelection(majorId, program),
    pathway: academicSelection(pathwayId, findCurriculumPathway(program, pathwayId)),
    focus: academicSelection(focusId, findCurriculumFocusOption(program, focusId, pathwayId)),
    studyYear: parsePlanYear(preferences.currentPlanYear),
    term: parsePlanTerm(preferences.currentPlanTerm),
  };
}

export function validateAdminUserId(userId: string) {
  if (!ID_PATTERN.test(userId)) throw new ContentValidationError("Invalid user ID.");
  return userId;
}

export function parseAdminUserOffset(value: string | null) {
  if (value === null) return 0;
  if (!/^\d{1,9}$/.test(value)) throw new ContentValidationError("Invalid page offset.");
  return Number(value);
}

function pageQuery(offset: number) {
  const query = new URLSearchParams();
  query.append("queries[]", appwriteQuery("limit", undefined, [PAGE_SIZE]));
  query.append("queries[]", appwriteQuery("offset", undefined, [offset]));
  return query;
}

async function readSection(path: string, missingMessage: string): Promise<AdminDataSection> {
  try { return { status: "ready", data: record(await appwriteServerFetch(path)) }; }
  catch (error) {
    if (error instanceof AppwriteServerError && error.status === 404
      && ["user_not_found", "row_not_found", "document_not_found"].includes(error.type)) {
      return { status: "missing", data: null, message: missingMessage };
    }
    return { status: "unavailable", data: null, message: unavailableMessage(error) };
  }
}

function unavailableMessage(error: unknown) {
  if (error instanceof AppwriteServerError && [401, 403].includes(error.status)) {
    return "This data could not be read. Check the server API key's read permissions.";
  }
  return "This data is unavailable from Appwrite. Retry or check support in the configured Appwrite version.";
}

export async function getAdminUserInspection(userId: string): Promise<AdminUserInspection | null> {
  validateAdminUserId(userId);
  const [account, cloudSchedule] = await Promise.all([
    readSection(`/users/${encodeURIComponent(userId)}`, "No Appwrite Auth account exists for this ID."),
    readSection(tableRowsPath(getAppwriteServerConfig().scheduleTableId, userId), "No cloud schedule has been saved."),
  ]);
  if (account.status === "missing" && cloudSchedule.status === "missing") return null;
  if (account.status === "unavailable" && cloudSchedule.status === "unavailable") throw new AppwriteServerError(503);

  const user = account.data ?? {};
  const row = cloudSchedule.data ?? {};
  let restored: ReturnType<typeof restoreSchedule> = { courses: [], exemptedCourses: [], payloadExtras: {} };
  let scheduleParseError: string | undefined;
  if (cloudSchedule.status === "ready") {
    try {
      const payload = sanitize(JSON.parse(text(row.schedule)));
      restored = restoreSchedule(JSON.stringify(payload));
      row.schedule = payload;
    }
    catch { scheduleParseError = "The saved plan could not be parsed. Its stored payload is available below."; }
  }
  // Decode the saved JSON so all exemptions, extra fields and original plan
  // assignments remain inspectable, including payloads the planner cannot read.
  if (typeof row.schedule === "string") {
    try { row.schedule = sanitize(JSON.parse(row.schedule)); }
    catch { /* Retain malformed text for inspection. */ }
  }
  const preferences = record(user.prefs);
  const { prefs: _prefs, ...accountData } = user;
  void _prefs;
  return {
    schedule: {
      userId, name: text(user.name) || undefined, email: text(user.email) || undefined,
      courses: restored.courses,
      activePlanYear: parsePlanYear(row.active_plan_year) ?? 1,
      activePlanTerm: parsePlanTerm(row.active_plan_term) ?? 1,
      language: row.language === "en" ? "en" : "th",
      createdAt: text(row.$createdAt) || text(user.$createdAt),
      updatedAt: text(row.$updatedAt) || text(user.$updatedAt),
      hasCloudSchedule: cloudSchedule.status === "ready",
    },
    account: { ...account, data: account.data ? accountData : null }, preferences, cloudSchedule,
    academicProfile: account.status === "ready" ? academicProfile(preferences) : null,
    scheduleParseError, fetchedAt: new Date().toISOString(),
  };
}

function directoryEntry(user: Record<string, unknown>): AdminUserDirectoryEntry {
  return {
    userId: text(user.$id), name: text(user.name), email: text(user.email), phone: text(user.phone),
    status: typeof user.status === "boolean" ? user.status : null,
    emailVerification: typeof user.emailVerification === "boolean" ? user.emailVerification : null,
    createdAt: text(user.$createdAt), accessedAt: text(user.accessedAt),
    labels: Array.isArray(user.labels) ? user.labels.filter((label): label is string => typeof label === "string") : [],
  };
}

export async function listAdminUsers(search = "", offset = 0): Promise<AdminUserDirectoryPage> {
  const term = search.trim();
  if (term.length > 256) throw new ContentValidationError("Search is too long.");
  const query = pageQuery(offset);
  query.append("queries[]", appwriteQuery("orderDesc", "$createdAt"));
  if (term) query.set("search", term);
  const result = await appwriteServerFetch<{ users: Record<string, unknown>[]; total: number }>(`/users?${query}`);
  let users = result.users.map(directoryEntry);
  let total = result.total;
  if (term && offset === 0 && users.length === 0 && ID_PATTERN.test(term)) {
    const direct = await readSection(`/users/${encodeURIComponent(term)}`, "User not found.");
    if (direct.status === "unavailable") throw new AppwriteServerError(503);
    if (direct.data) { users = [directoryEntry(direct.data)]; total = 1; }
  }
  return { users, total, offset, hasMore: users.length > 0 && offset + users.length < total };
}

export async function getAdminUserResource(userId: string, resource: AdminUserResource, offset = 0): Promise<AdminUserResourcePage> {
  validateAdminUserId(userId);
  try {
    if (resource === "sync") {
      const status = await inspectRealtimeUser(userId);
      return { status: "ready", records: [record(status)], total: 1, offset: 0, hasMore: false };
    }
    const query = pageQuery(offset);
    let path = `/users/${encodeURIComponent(userId)}/${resource}`;
    if (resource === "identities") {
      path = "/users/identities";
      query.append("queries[]", appwriteQuery("equal", "userId", [userId]));
    }
    if (resource === "mfa") path = `/users/${encodeURIComponent(userId)}/mfa/factors`;
    // Sessions returns the complete session list and does not accept queries.
    const result = await appwriteServerFetch<Record<string, unknown>>(`${path}${resource === "mfa" || resource === "sessions" ? "" : `?${query}`}`);
    if (resource === "mfa") return { status: "ready", records: [record(result)], total: 1, offset: 0, hasMore: false };
    let records = Array.isArray(result[resource]) ? result[resource].map(record) : [];
    if (!Array.isArray(result[resource])) throw new AppwriteServerError(503);
    const total = typeof result.total === "number" ? result.total : records.length;
    if (resource === "sessions") records = records.slice(offset, offset + PAGE_SIZE);
    return { status: "ready", records, total, offset, hasMore: records.length > 0 && offset + records.length < total };
  } catch (error) {
    return { status: "unavailable", records: [], total: 0, offset, hasMore: false, message: unavailableMessage(error) };
  }
}
